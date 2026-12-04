// src/db/repositories/supabase/InventoryRepository.ts

import { type SupabaseClient } from '@supabase/supabase-js';
import { type Database } from '@/types/database.types';
import { type Result, DatabaseError } from '@/lib/errors';

// eslint-disable-next-line unused-imports/no-unused-vars
type InventoryItemRow = Database['public']['Tables']['inventory_items']['Row'];
// eslint-disable-next-line unused-imports/no-unused-vars
type UserInventoryRow = Database['public']['Tables']['user_inventory']['Row'];

export class InventoryRepository {
  constructor(private supabase: SupabaseClient<Database>) {}

  // Helper to map snake_case to camelCase
  private mapItem(item: any) {
    if (!item) return item;
    return {
      ...item,
      coinPrice: item.coin_price,
      gemPrice: item.gem_price,
      imagePath: item.image_path,
    };
  }

  // ------------------------------------------------------------
  // User inventory (owned items)
  // ------------------------------------------------------------
  async getUserInventory(userId: string): Promise<Result<any[]>> {
    try {
      const { data, error } = await (this.supabase as any)
        .from('user_inventory')
        .select('*, item:inventory_items(*)')
        .eq('user_id', userId);

      if (error) return { success: false, error: new DatabaseError(error.message, error) };

      const mapped = data
        ? data.map((row: any) => ({
            ...row,
            item: this.mapItem(row.item),
          }))
        : null;

      return { success: true, data: mapped };
    } catch (e) {
      return { success: false, error: new DatabaseError('Failed to fetch user inventory', e) };
    }
  }

  async getAllItems(): Promise<Result<any[]>> {
    try {
      const { data, error } = await (this.supabase as any).from('inventory_items').select('*');

      if (error) return { success: false, error: new DatabaseError(error.message, error) };

      const mapped = data ? data.map((d: any) => this.mapItem(d)) : null;
      return { success: true, data: mapped };
    } catch (e) {
      return { success: false, error: new DatabaseError('Failed to fetch items', e) };
    }
  }

  // ------------------------------------------------------------
  // Equip item securely via RPC
  // ------------------------------------------------------------
  async equipItem(userId: string, slot: string, itemId: string): Promise<Result<void>> {
    try {
      const { error } = await this.supabase.rpc('equip_item' as any, {
        p_user_id: userId,
        p_item_id: itemId,
        p_slot: slot,
      });
      if (error) return { success: false, error: new DatabaseError(error.message, error) };
      return { success: true, data: undefined };
    } catch (e) {
      return { success: false, error: new DatabaseError('Failed to equip item', e) };
    }
  }

  // ------------------------------------------------------------
  // Unequip item securely via RPC
  // ------------------------------------------------------------
  async unequipItem(userId: string, slot: string): Promise<Result<void>> {
    try {
      const { error } = await this.supabase.rpc('unequip_item' as any, {
        p_user_id: userId,
        p_slot: slot,
      });
      if (error) return { success: false, error: new DatabaseError(error.message, error) };
      return { success: true, data: undefined };
    } catch (e) {
      return { success: false, error: new DatabaseError('Failed to unequip item', e) };
    }
  }
  // ------------------------------------------------------------
  // Purchase item securely via RPC
  // ------------------------------------------------------------
  async purchaseShopItem(userId: string, itemId: string): Promise<Result<void>> {
    try {
      const { error } = await this.supabase.rpc('purchase_shop_item' as any, {
        p_user_id: userId,
        p_item_id: itemId,
      });
      if (error) return { success: false, error: new DatabaseError(error.message, error) };
      return { success: true, data: undefined };
    } catch (e) {
      return { success: false, error: new DatabaseError('Failed to purchase item', e) };
    }
  }

  // ------------------------------------------------------------
  // Milestone Reward Pool items (e.g. Level 20 collection)
  // ------------------------------------------------------------
  async getRewardPoolItems(milestoneLevel: number = 20): Promise<Result<any[]>> {
    try {
      const { data, error } = await (this.supabase as any)
        .from('inventory_items')
        .select('*')
        .eq('required_level', milestoneLevel)
        .order('id', { ascending: true });

      if (error) return { success: false, error: new DatabaseError(error.message, error) };

      const mapped = data ? data.map((d: any) => this.mapItem(d)) : [];
      return { success: true, data: mapped };
    } catch (e) {
      return { success: false, error: new DatabaseError('Failed to fetch reward pool items', e) };
    }
  }

  // ------------------------------------------------------------
  // Authoritative Milestone Rewards evaluation via RPC
  // ------------------------------------------------------------
  async evaluateMilestoneRewards(userId: string): Promise<Result<any[]>> {
    try {
      const { data, error } = await this.supabase.rpc('evaluate_level_milestones' as any, {
        p_user_id: userId,
      });
      if (error) return { success: false, error: new DatabaseError(error.message, error) };
      return { success: true, data: data || [] };
    } catch (e) {
      return {
        success: false,
        error: new DatabaseError('Failed to evaluate milestone rewards', e),
      };
    }
  }

  // ------------------------------------------------------------
  // Claim Milestone Reward via authoritative RPC
  // ------------------------------------------------------------
  async claimMilestoneReward(milestoneLevel: number = 20): Promise<Result<any>> {
    try {
      const { data, error } = await this.supabase.rpc('claim_milestone_reward' as any, {
        p_milestone_level: milestoneLevel,
      });
      if (error) return { success: false, error: new DatabaseError(error.message, error) };
      return { success: true, data };
    } catch (e) {
      return { success: false, error: new DatabaseError('Failed to claim milestone reward', e) };
    }
  }
}
