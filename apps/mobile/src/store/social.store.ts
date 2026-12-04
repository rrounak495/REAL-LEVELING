import { create } from 'zustand';
import { repositories } from '@/db/repositories';
import { type FriendshipRow, type FollowRow, type NotificationRow } from '@/types/social.types';

export interface SocialState {
  followers: FollowRow[];
  following: FollowRow[];
  friends: FriendshipRow[];
  friendRequests: FriendshipRow[];
  notifications: NotificationRow[];
  blockedUsers: string[];
  isLoading: boolean;
  error: string | null;

  fetchSocialData: (userId: string) => Promise<void>;
  followUser: (followerId: string, followingId: string) => Promise<void>;
  unfollowUser: (followerId: string, followingId: string) => Promise<void>;
  sendFriendRequest: (userId: string, friendId: string) => Promise<boolean>;
  acceptFriendRequest: (requestId: string) => Promise<void>;
  rejectFriendRequest: (requestId: string) => Promise<void>;
  blockUser: (blockerId: string, blockedId: string) => Promise<void>;
  unblockUser: (blockerId: string, blockedId: string) => Promise<void>;
  reportUser: (
    reporterId: string,
    reportedUserId: string,
    reason: any,
    details?: string,
  ) => Promise<void>;
  reportPost: (
    reporterId: string,
    reportedPostId: string,
    reason: any,
    details?: string,
  ) => Promise<void>;
  reportComment: (
    reporterId: string,
    commentId: string,
    reportedUserId: string,
    postId: string,
    reason: any,
    commentContent?: string,
  ) => Promise<void>;
  reset: () => void;
}

export const useSocialStore = create<SocialState>((set, get) => ({
  followers: [],
  following: [],
  friends: [],
  friendRequests: [],
  notifications: [],
  blockedUsers: [],
  isLoading: false,
  error: null,

  reset: () =>
    set({
      followers: [],
      following: [],
      friends: [],
      friendRequests: [],
      notifications: [],
      blockedUsers: [],
      isLoading: false,
      error: null,
    }),

  fetchSocialData: async (userId: string) => {
    set({ isLoading: true, error: null });

    const [followersRes, followingRes, friendsRes, requestsRes, notificationsRes, blockedRes] =
      await Promise.all([
        repositories.social.getFollowers(userId),
        repositories.social.getFollowing(userId),
        repositories.social.getFriends(userId),
        repositories.social.getFriendRequests(userId),
        repositories.social.getNotifications(userId),
        repositories.social.getBlockedUsers(userId),
      ]);

    set({
      followers: followersRes.success ? followersRes.data : [],
      following: followingRes.success ? followingRes.data : [],
      friends: friendsRes.success ? friendsRes.data : [],
      friendRequests: requestsRes.success ? requestsRes.data : [],
      notifications: notificationsRes.success ? notificationsRes.data : [],
      blockedUsers: blockedRes.success ? blockedRes.data : [],
      isLoading: false,
    });
  },

  followUser: async (followerId, followingId) => {
    const res = await repositories.social.followUser(followerId, followingId);
    if (!res.success) {
      throw res.error ?? new Error('Unable to follow user.');
    }
    // Refresh to get updated following count
    await get().fetchSocialData(followerId);
  },

  unfollowUser: async (followerId, followingId) => {
    const res = await repositories.social.unfollowUser(followerId, followingId);
    if (!res.success) {
      throw res.error ?? new Error('Unable to unfollow user.');
    }
    await get().fetchSocialData(followerId);
  },

  sendFriendRequest: async (userId, friendId) => {
    const res = await repositories.social.sendFriendRequest(userId, friendId);
    return res.success;
  },

  acceptFriendRequest: async (requestId) => {
    await repositories.social.acceptFriendRequest(requestId);
    // Assume we have the user's ID somewhere to refresh, but for now we might need to filter manually
    set((state) => ({
      friendRequests: state.friendRequests.filter((req) => req.id !== requestId),
      // Note: we should probably fetch to put them in the friends list securely
    }));
  },

  rejectFriendRequest: async (requestId) => {
    await repositories.social.rejectFriendRequest(requestId);
    set((state) => ({
      friendRequests: state.friendRequests.filter((req) => req.id !== requestId),
    }));
  },

  blockUser: async (blockerId, blockedId) => {
    await repositories.social.blockUser(blockerId, blockedId);
    await get().fetchSocialData(blockerId);
  },

  unblockUser: async (blockerId, blockedId) => {
    await repositories.social.unblockUser(blockerId, blockedId);
    await get().fetchSocialData(blockerId);
  },

  reportUser: async (reporterId, reportedUserId, reason, details) => {
    await repositories.social.reportUser(reporterId, reportedUserId, reason, details);
  },

  reportPost: async (reporterId, reportedPostId, reason, details) => {
    await repositories.social.reportPost(reporterId, reportedPostId, reason, details);
  },

  reportComment: async (reporterId, commentId, reportedUserId, postId, reason, commentContent) => {
    await repositories.social.reportComment(
      reporterId,
      commentId,
      reportedUserId,
      postId,
      reason,
      commentContent,
    );
  },
}));
