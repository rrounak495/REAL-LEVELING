import { createClient } from '@supabase/supabase-js';

const LOCAL_SUPABASE_URL = 'http://127.0.0.1:54321';
const LOCAL_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0';

const TEST_EMAIL = 'hunter_local_test@realleveling.test';
const TEST_PASSWORD = 'HunterLevel99!TestPass';

async function testThreeQuestions() {
  console.log('🧪 Testing 3 distinct questions through AI Coach Edge Function...\n');

  const supabase = createClient(LOCAL_SUPABASE_URL, LOCAL_ANON_KEY);

  const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
    email: TEST_EMAIL,
    password: TEST_PASSWORD,
  });

  if (signInError || !signInData.session) {
    console.error('❌ Failed to sign in test user:', signInError?.message);
    process.exit(1);
  }

  const sessionToken = signInData.session.access_token;
  const functionUrl = 'http://127.0.0.1:54321/functions/v1/ai-coach';

  const questions = [
    'What should I eat after an intense workout for optimal recovery?',
    'How can I improve my squat form and avoid knee pain?',
    'Explain how XP and rank progression work in this system.',
  ];

  const responses: string[] = [];

  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    console.log(`\n========================================`);
    console.log(`▶ Question ${i + 1}: "${q}"`);
    console.log(`========================================`);

    const start = Date.now();
    const res = await fetch(functionUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${sessionToken}`,
      },
      body: JSON.stringify({
        message: q,
        history: [],
      }),
    });

    const elapsed = Date.now() - start;
    console.log(`HTTP Status: ${res.status} [${elapsed}ms]`);

    if (!res.ok) {
      const errText = await res.text();
      console.error(`Error: ${errText}`);
      continue;
    }

    const data = await res.json();
    console.log(`Success: ${data.success}`);
    console.log(`Reply snippet (first 250 chars):\n${data.reply?.slice(0, 250)}...\n`);
    responses.push(data.reply);
  }

  console.log('\n========================================');
  console.log('📊 COMPARISON ANALYSIS');
  console.log('========================================');
  if (responses.length === 3) {
    const r1 = responses[0];
    const r2 = responses[1];
    const r3 = responses[2];

    const identical12 = r1 === r2;
    const identical23 = r2 === r3;
    const identical13 = r1 === r3;

    console.log(`Response 1 vs 2 identical: ${identical12}`);
    console.log(`Response 2 vs 3 identical: ${identical23}`);
    console.log(`Response 1 vs 3 identical: ${identical13}`);

    if (identical12 || identical23 || identical13) {
      console.error('❌ BUG CONFIRMED: AI Coach returned identical responses to different questions!');
    } else {
      console.log('✅ The Edge Function generated 3 distinctly different responses for 3 different questions.');
    }
  }
}

testThreeQuestions().catch((err) => {
  console.error('Unhandled error:', err);
  process.exit(1);
});
