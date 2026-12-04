import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/store/auth.store';
import { legalKeys } from '../api/legalKeys';
import { type Database } from '@/types/database.types';

type LegalDocument = Database['public']['Tables']['legal_documents']['Row'];

export function useLegalDocument(documentType: 'privacy_policy' | 'terms_of_service') {
  return useQuery({
    queryKey: legalKeys.document(documentType),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('legal_documents')
        .select('*')
        .eq('document_type', documentType)
        .eq('is_active', true)
        .order('version', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw error;
      return data as LegalDocument | null;
    },
    // Cache active legal documents aggressively since they change rarely
    staleTime: 1000 * 60 * 60 * 24, // 24 hours
  });
}

export function useLegalAcceptance(documentId: string | undefined) {
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: [...legalKeys.acceptances(user?.id || null), documentId],
    queryFn: async () => {
      if (!user?.id || !documentId) return null;

      const { data, error } = await supabase
        .from('legal_acceptances')
        .select('*')
        .eq('user_id', user.id)
        .eq('legal_document_id', documentId)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
    enabled: !!user?.id && !!documentId,
  });
}

export function useAcceptLegalDocument() {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);

  return useMutation({
    mutationFn: async ({ documentId, version }: { documentId: string; version: string }) => {
      if (!user?.id) throw new Error('Not authenticated');

      const { data, error } = await supabase
        .from('legal_acceptances')
        .insert({
          user_id: user.id,
          legal_document_id: documentId,
          document_version: version,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: legalKeys.acceptances(user?.id || null) });
    },
  });
}
