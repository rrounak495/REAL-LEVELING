import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { repositories } from '@/db/repositories';
import { useAuthStore } from '@/store/auth.store';
import { useAvatarStore } from '@/store/avatar.store';

export const inventoryKeys = {
  all: ['inventory'] as const,
  items: () => [...inventoryKeys.all, 'items'] as const,
  userInventory: (userId: string) => [...inventoryKeys.all, 'user', userId] as const,
};

export function useInventoryQueries() {
  const queryClient = useQueryClient();
  const userId = useAuthStore((state) => state.user?.id);
  const avatarEquipment = useAvatarStore((state) => state.equipment);

  const itemsQuery = useQuery({
    queryKey: inventoryKeys.items(),
    queryFn: async () => {
      const res = await repositories.inventory.getAllItems();
      if (!res.success) throw new Error(res.error?.message);
      return res.data;
    },
    staleTime: 1000 * 60 * 30, // 30 minutes - static catalog
  });

  const userInventoryQuery = useQuery({
    queryKey: inventoryKeys.userInventory(userId!),
    queryFn: async () => {
      if (!userId) return [];
      const res = await repositories.inventory.getUserInventory(userId);
      if (!res.success) throw new Error(res.error?.message);
      return res.data;
    },
    enabled: !!userId,
  });

  const equipMutation = useMutation({
    mutationFn: async ({ slot, itemId }: { slot: string; itemId: string }) => {
      if (!userId) throw new Error('Not authenticated');

      // Update avatar store immediately for fast UI feedback
      useAvatarStore.getState().equipItem(slot, itemId);

      const res = await repositories.inventory.equipItem(userId, slot, itemId);
      if (!res.success) throw new Error(res.error?.message);
      return res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: inventoryKeys.userInventory(userId!) });
    },
  });

  const unequipMutation = useMutation({
    mutationFn: async ({ slot }: { slot: string }) => {
      if (!userId) throw new Error('Not authenticated');

      useAvatarStore.getState().unequipItem(slot);

      const res = await repositories.inventory.unequipItem(userId, slot);
      if (!res.success) throw new Error(res.error?.message);
      return res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: inventoryKeys.userInventory(userId!) });
    },
  });

  // Derived state mapping user inventory rows to item details with equipped status
  const inventory = (userInventoryQuery.data || []).map((row: any) => {
    // Determine if this exact item is currently equipped in avatar.store
    const isEquipped = Object.values(avatarEquipment).includes(row.item_id);

    return {
      ...row.item,
      id: row.item_id, // Ensure id matches the item ID
      owned: true,
      equipped: isEquipped,
      acquiredAt: row.acquired_at,
    };
  });

  return {
    items: itemsQuery.data || [],
    inventory,
    isLoading: itemsQuery.isLoading || userInventoryQuery.isLoading,
    error: itemsQuery.error || userInventoryQuery.error,
    equip: equipMutation.mutate,
    unequip: unequipMutation.mutate,
    isEquipping: equipMutation.isPending || unequipMutation.isPending,
  };
}
