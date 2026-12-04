const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://xshqlmiavazspsxmjsvk.supabase.co';
const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhzaHFsbWlhdmF6c3BzeG1qc3ZrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODU1MTU0NTcsImV4cCI6MjEwMTA5MTQ1N30.xQ12DM26wJhm-pK0-N_044W862w4jtF_cSjnETNS0Cs';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function testFetch() {
  console.log('Fetching active documents using ANON key (testing RLS)...');

  const { data, error } = await supabase
    .from('legal_documents')
    .select('document_type, version, title, is_active')
    .eq('is_active', true);

  if (error) {
    console.error('Failed to fetch:', error.message);
  } else {
    console.log('Successfully fetched:', data);
  }
}

testFetch().then(() => console.log('Done!'));
