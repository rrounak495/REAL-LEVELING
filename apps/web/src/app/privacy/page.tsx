import { supabase } from '@/lib/supabase';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy | REAL LEVELING',
  description: 'Privacy Policy for REAL LEVELING.',
};

// Next.js static rendering configuration
export const revalidate = 3600; // Revalidate at most every hour

export default async function PrivacyPolicyPage() {
  const { data: document, error } = await supabase
    .from('legal_documents')
    .select('*')
    .eq('document_type', 'privacy_policy')
    .eq('is_active', true)
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !document) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <h2 className="text-3xl font-bold text-white mb-4">Privacy Policy</h2>
        <p className="text-gray-400">
          The Privacy Policy is currently being drafted. Please check back later.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-gray-800 pb-8 mb-8">
        <h1 className="text-4xl font-bold text-white mb-2">Privacy Policy</h1>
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
