import { type Result, ValidationError, mapError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { type FriendshipRow, type FollowRow, type NotificationRow } from '@/types/social.types';
import { RankEngine } from '@/features/progression/engines/RankEngine';
import type { LeaderboardUser } from './ProgressionRepository';

export type ReportReason = 'spam' | 'inappropriate' | 'harassment' | 'other';

export interface IncomingFriendRequestItem {
  requestId: string;
  createdAt: string;
  user: LeaderboardUser;
}

export class SocialRepository {
  async getFollowers(userId: string): Promise<Result<FollowRow[]>> {
    const { data, error } = await (supabase as any)
      .from('follows')
      .select('*')
      .eq('following_id', userId);

    if (error) return { success: false, error };
    return { success: true, data };
  }

  async getFollowing(userId: string): Promise<Result<FollowRow[]>> {
    const { data, error } = await (supabase as any)
      .from('follows')
      .select('*')
      .eq('follower_id', userId);

    if (error) return { success: false, error };
    return { success: true, data };
  }

  async followUser(followerId: string, followingId: string): Promise<Result<void>> {
    const { error } = await (supabase as any)
      .from('follows')
      .insert({ follower_id: followerId, following_id: followingId });

    if (error) return { success: false, error };
    return { success: true, data: undefined };
  }

  async unfollowUser(followerId: string, followingId: string): Promise<Result<void>> {
    const { error } = await (supabase as any)
      .from('follows')
      .delete()
      .eq('follower_id', followerId)
      .eq('following_id', followingId);

    if (error) return { success: false, error };
    return { success: true, data: undefined };
  }

  async getFriends(userId: string): Promise<Result<FriendshipRow[]>> {
    const { data, error } = await (supabase as any)
      .from('friendships')
      .select('*')
      .or(`user_id.eq.${userId},friend_id.eq.${userId}`)
      .eq('status', 'accepted');

    if (error) return { success: false, error };
    return { success: true, data };
  }

  async getUserFriendships(userId: string): Promise<Result<FriendshipRow[]>> {
    const { data, error } = await (supabase as any)
      .from('friendships')
      .select('*')
      .or(`user_id.eq.${userId},friend_id.eq.${userId}`);

    if (error) return { success: false, error };
    return { success: true, data: (data || []) as FriendshipRow[] };
  }

  async getFriendRequests(userId: string): Promise<Result<FriendshipRow[]>> {
    const { data, error } = await (supabase as any)
      .from('friendships')
      .select('*')
      .eq('friend_id', userId)
      .eq('status', 'pending');

    if (error) return { success: false, error };
    return { success: true, data };
  }

  /**
   * Fetches incoming friend requests for the user, joining requester details
   * from the authoritative global_leaderboard view (or profiles fallback).
   */
  async getIncomingFriendRequests(userId: string): Promise<Result<IncomingFriendRequestItem[]>> {
    if (!userId) return { success: true, data: [] };

    try {
      // 1. Fetch pending requests where current user is the recipient (friend_id)
      const { data: requests, error: reqErr } = await (supabase as any)
        .from('friendships')
        .select('id, user_id, created_at')
        .eq('friend_id', userId)
        .eq('status', 'pending')
        .order('created_at', { ascending: false });

      if (reqErr) return { success: false, error: mapError(reqErr) };
      if (!requests || requests.length === 0) return { success: true, data: [] };

      // 2. Fetch the requester users' profile & leaderboard stats from global_leaderboard
      const requesterIds: string[] = requests.map((r: { user_id: string }) => r.user_id);
      const { data: leaderboardData, error: lbErr } = await (supabase as any)
        .from('global_leaderboard')
        .select('user_id, username, avatar_url, total_xp, current_level, position')
        .in('user_id', requesterIds);

      if (lbErr) return { success: false, error: mapError(lbErr) };

      // Map users by ID
      const userMap = new Map<string, LeaderboardUser>();
      (leaderboardData || []).forEach((row: any) => {
        const lvl = row.current_level ?? 1;
        userMap.set(row.user_id, {
          userId: row.user_id,
          rank: Number(row.position) || 0,
          username: row.username || 'Leveler',
          avatarUrl: row.avatar_url || null,
          level: lvl,
          totalXp: row.total_xp ?? 0,
          rankInfo: RankEngine.getRankByLevel(lvl),
        });
      });

      // 3. For any requesters missing in global_leaderboard, fallback to profiles
      const missingIds = requesterIds.filter((id) => !userMap.has(id));
      if (missingIds.length > 0) {
        const { data: profilesData } = await (supabase as any)
          .from('profiles')
          .select('id, username, avatar_url')
          .in('id', missingIds);

        (profilesData || []).forEach((prof: any) => {
          userMap.set(prof.id, {
            userId: prof.id,
            rank: 999,
            username: prof.username || 'Leveler',
            avatarUrl: prof.avatar_url || null,
            level: 1,
            totalXp: 0,
            rankInfo: RankEngine.getRankByLevel(1),
          });
        });
      }

      // 4. Assemble incoming request items preserving created_at order
      const items: IncomingFriendRequestItem[] = [];
      for (const req of requests) {
        const user = userMap.get(req.user_id);
        if (user) {
          items.push({
            requestId: req.id,
            createdAt: req.created_at,
            user,
          });
        }
      }

      return { success: true, data: items };
    } catch (e: unknown) {
      return { success: false, error: mapError(e) };
    }
  }

  async sendFriendRequest(userId: string, friendId: string): Promise<Result<void>> {
    if (!userId || !friendId) {
      return { success: false, error: new ValidationError('User ID and Friend ID are required') };
    }
    if (userId === friendId) {
      return {
        success: false,
        error: new ValidationError('Cannot send friend request to yourself'),
      };
    }

    // Check if relationship already exists
    const { data: existing, error: checkError } = await (supabase as any)
      .from('friendships')
      .select('id, user_id, friend_id, status')
      .or(
        `and(user_id.eq.${userId},friend_id.eq.${friendId}),and(user_id.eq.${friendId},friend_id.eq.${userId})`,
      )
      .maybeSingle();

    if (checkError) {
      return { success: false, error: mapError(checkError) };
    }

    if (existing) {
      if (existing.status === 'accepted') {
        return {
          success: false,
          error: new ValidationError('You are already friends with this leveler'),
        };
      }
      if (existing.status === 'pending') {
        if (existing.user_id === userId) {
          return { success: false, error: new ValidationError('Friend request already sent') };
        } else {
          return {
            success: false,
            error: new ValidationError(
              'This leveler has already sent you a friend request. Tap Accept to connect!',
            ),
          };
        }
      }
      if (existing.status === 'blocked') {
        return { success: false, error: new ValidationError('Unable to send friend request') };
      }
    }

    const { data: inserted, error } = await (supabase as any)
      .from('friendships')
      .insert({ user_id: userId, friend_id: friendId, status: 'pending' })
      .select('id')
      .maybeSingle();

    if (error) return { success: false, error: mapError(error) };

    // Send real friend_request notification to recipient
    if (inserted?.id) {
      try {
        const { error: notifErr } = await (supabase as any).from('notifications').insert({
          user_id: friendId,
          actor_id: userId,
          type: 'friend_request',
          reference_id: inserted.id,
        });
        if (notifErr) {
          // eslint-disable-next-line no-console
          console.warn(
            '[SocialRepository] friend_request notification insert warning:',
            notifErr.message,
          );
        }
      } catch (err) {
        // eslint-disable-next-line no-console
        console.warn('[SocialRepository] friend_request notification exception:', err);
      }
    }

    return { success: true, data: undefined };
  }

  async acceptFriendRequest(requestId: string, currentUserId?: string): Promise<Result<void>> {
    // 1. Fetch friendship to identify the original requester
    const { data: friendship, error: fetchErr } = await (supabase as any)
      .from('friendships')
      .select('id, user_id, friend_id')
      .eq('id', requestId)
      .maybeSingle();

    if (fetchErr) return { success: false, error: mapError(fetchErr) };
    if (!friendship)
      return { success: false, error: new ValidationError('Friend request not found') };

    // 2. Accept the request atomically (only if still pending)
    const { data: updatedRow, error } = await (supabase as any)
      .from('friendships')
      .update({ status: 'accepted', updated_at: new Date().toISOString() })
      .eq('id', requestId)
      .eq('status', 'pending')
      .select('id')
      .maybeSingle();

    if (error) return { success: false, error: mapError(error) };
    if (!updatedRow) {
      return { success: true, data: undefined };
    }

    // 3. Send real friend_accepted notification to original requester & mark incoming request read in parallel
    try {
      const requesterId = friendship.user_id;
      const receiverId = currentUserId || friendship.friend_id;
      const [notifRes] = await Promise.all([
        (supabase as any).from('notifications').insert({
          user_id: requesterId,
          actor_id: receiverId,
          type: 'friend_accepted',
          reference_id: requestId,
        }),
        (supabase as any)
          .from('notifications')
          .update({ is_read: true })
          .eq('reference_id', requestId)
          .eq('type', 'friend_request'),
      ]);
      if (notifRes?.error) {
        // eslint-disable-next-line no-console
        console.warn(
          '[SocialRepository] friend_accepted notification insert warning:',
          notifRes.error.message,
        );
      }
    } catch (err) {
      // eslint-disable-next-line no-console
      console.warn('[SocialRepository] friend_accepted notification exception:', err);
    }

    return { success: true, data: undefined };
  }

  async removeFriend(userId: string, friendId: string): Promise<Result<void>> {
    if (!userId || !friendId) {
      return { success: false, error: new ValidationError('User ID and Friend ID are required') };
    }
    const { error } = await (supabase as any)
      .from('friendships')
      .delete()
      .or(
        `and(user_id.eq.${userId},friend_id.eq.${friendId}),and(user_id.eq.${friendId},friend_id.eq.${userId})`,
      );

    if (error) return { success: false, error: mapError(error) };
    return { success: true, data: undefined };
  }

  async declineFriendRequest(requestId: string): Promise<Result<void>> {
    const { error } = await (supabase as any).from('friendships').delete().eq('id', requestId);

    if (error) return { success: false, error: mapError(error) };

    // Mark corresponding incoming friend_request notification as read
    try {
      await (supabase as any)
        .from('notifications')
        .update({ is_read: true })
        .eq('reference_id', requestId)
        .eq('type', 'friend_request');
    } catch {
      // non-fatal
    }

    return { success: true, data: undefined };
  }

  async rejectFriendRequest(requestId: string): Promise<Result<void>> {
    return this.declineFriendRequest(requestId);
  }

  async getNotifications(userId: string): Promise<Result<NotificationRow[]>> {
    const { data, error } = await (supabase as any)
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) return { success: false, error };
    return { success: true, data };
  }

  async blockUser(blockerId: string, blockedId: string): Promise<Result<void>> {
    if (!blockerId || !blockedId) {
      return {
        success: false,
        error: new ValidationError('Blocker ID and Blocked ID are required'),
      };
    }
    if (blockerId === blockedId) {
      return { success: false, error: new ValidationError('Cannot block yourself') };
    }

    const { error } = await (supabase as any)
      .from('user_blocks')
      .upsert(
        { blocker_id: blockerId, blocked_id: blockedId },
        { onConflict: 'blocker_id,blocked_id' },
      );

    if (error) return { success: false, error: mapError(error) };
    return { success: true, data: undefined };
  }

  async unblockUser(blockerId: string, blockedId: string): Promise<Result<void>> {
    const { error } = await (supabase as any)
      .from('user_blocks')
      .delete()
      .eq('blocker_id', blockerId)
      .eq('blocked_id', blockedId);

    if (error) return { success: false, error: mapError(error) };
    return { success: true, data: undefined };
  }

  async getBlockedUsers(userId: string): Promise<Result<string[]>> {
    const { data, error } = await (supabase as any).rpc('get_blocked_users', {
      p_user_id: userId,
    });

    if (error) return { success: false, error: mapError(error) };
    // The RPC returns a set of UUIDs
    return {
      success: true,
      data: (data || []).map((d: any) => d.get_blocked_users || d.blocked_id || d),
    };
  }

  async reportUser(
    reporterId: string,
    reportedUserId: string,
    reason: ReportReason,
    details?: string,
  ): Promise<Result<void>> {
    if (!reporterId || !reportedUserId) {
      return {
        success: false,
        error: new ValidationError('Reporter and reported user IDs are required'),
      };
    }
    if (reporterId === reportedUserId) {
      return { success: false, error: new ValidationError('Cannot report yourself') };
    }

    const { error } = await (supabase as any)
      .from('user_reports')
      .insert({ reporter_id: reporterId, reported_user_id: reportedUserId, reason, details });

    if (error) return { success: false, error: mapError(error) };
    return { success: true, data: undefined };
  }

  async reportPost(
    reporterId: string,
    reportedPostId: string,
    reason: ReportReason,
    details?: string,
  ): Promise<Result<void>> {
    if (!reporterId || !reportedPostId) {
      return {
        success: false,
        error: new ValidationError('Reporter and reported post IDs are required'),
      };
    }

    const { error } = await (supabase as any)
      .from('user_reports')
      .insert({ reporter_id: reporterId, reported_post_id: reportedPostId, reason, details });

    if (error) return { success: false, error: mapError(error) };
    return { success: true, data: undefined };
  }

  async reportComment(
    reporterId: string,
    commentId: string,
    reportedUserId: string,
    postId: string,
    reason: ReportReason,
    commentContent?: string,
  ): Promise<Result<void>> {
    if (!reporterId || !commentId || !reportedUserId || !postId) {
      return {
        success: false,
        error: new ValidationError('Reporter, comment, post, and reported user IDs are required'),
      };
    }
    if (reporterId === reportedUserId) {
      return {
        success: false,
        error: new ValidationError('Cannot report your own comment'),
      };
    }

    const details = commentContent
      ? `[Comment: ${commentId}] ${commentContent}`
      : `[Comment: ${commentId}]`;

    // Prevent duplicate reports for the same comment by the same reporter
    const { data: existingReport } = await (supabase as any)
      .from('user_reports')
      .select('id')
      .eq('reporter_id', reporterId)
      .like('details', `[Comment: ${commentId}]%`)
      .maybeSingle();

    if (existingReport) {
      return { success: true, data: undefined };
    }

    const { error } = await (supabase as any).from('user_reports').insert({
      reporter_id: reporterId,
      reported_user_id: reportedUserId,
      reported_post_id: postId,
      reason,
      details,
    });

    if (error) return { success: false, error: mapError(error) };
    return { success: true, data: undefined };
  }
}
