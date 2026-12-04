import { supabase } from '@/lib/supabase';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Terms & Conditions | REAL LEVELING',
  description: 'Terms & Conditions for REAL LEVELING.',
};

export const revalidate = 3600;

export default async function TermsPage() {
  const { data: document, error } = await supabase
    .from('legal_documents')
    .select('*')
    .eq('document_type', 'terms_of_service')
    .eq('is_active', true)
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !document) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <h2 className="text-3xl font-bold text-white mb-4">Terms & Conditions</h2>
        <p className="text-gray-400">
          The Terms & Conditions are currently being drafted. Please check back later.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-gray-800 pb-8 mb-8">
        <h1 className="text-4xl font-bold text-white mb-2">Terms & Conditions</h1>
        <div className="flex flex-col text-sm text-gray-400 space-y-1">
          <span>Version: {document.version}</span>
          <span>Effective Date: {new Date(document.effective_at).toLocaleDateString()}</span>
        </div>
      </div>

      <div className="prose prose-invert max-w-none text-gray-300 leading-relaxed space-y-6 whitespace-pre-wrap">
        {document.content || "No content provided."}
      </div>
    </div>
  );
}
