import { createClient } from '@supabase/supabase-js';

const LOCAL_SUPABASE_URL = 'http://127.0.0.1:54321';
const LOCAL_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0';
const supabase = createClient(LOCAL_SUPABASE_URL, LOCAL_ANON_KEY);

async function testHistory() {
  console.log('--- Signing in ---');
  const { data: signInData, error: signInErr } = await supabase.auth.signInWithPassword({
    email: 'hunter_local_test@realleveling.test',
    password: 'HunterLevel99!TestPass',
  });
  if (signInErr || !signInData.session) {
    console.error('Sign in failed:', signInErr);
    process.exit(1);
  }
  const token = signInData.session.access_token;
  const functionUrl = 'http://127.0.0.1:54321/functions/v1/ai-coach';

  // Turn 1
  console.log('\n--- Turn 1: Suggest a 15-minute workout ---');
  const res1 = await fetch(functionUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify({ message: 'Suggest a 15-minute workout', history: [] }),
  });
  const data1 = await res1.json();
  console.log('Turn 1 Status:', res1.status);
  console.log('Turn 1 Reply:\n', data1.reply?.slice(0, 300), '\n');

  // Turn 2 with Turn 1 in history
  console.log('\n--- Turn 2: What should I eat after this workout? (with history) ---');
  const res2 = await fetch(functionUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify({
      message: 'What should I eat after this workout?',
      history: [
        { role: 'user', content: 'Suggest a 15-minute workout' },
        { role: 'assistant', content: data1.reply },
      ],
    }),
  });
  const data2 = await res2.json();
  console.log('Turn 2 Status:', res2.status);
  console.log('Turn 2 Reply:\n', data2.reply?.slice(0, 300), '\n');

  // Turn 3
  console.log('\n--- Turn 3: How can I rank up faster? (with history) ---');
  const res3 = await fetch(functionUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify({
      message: 'How can I rank up faster?',
      history: [
        { role: 'user', content: 'Suggest a 15-minute workout' },
        { role: 'assistant', content: data1.reply },
        { role: 'user', content: 'What should I eat after this workout?' },
        { role: 'assistant', content: data2.reply },
      ],
    }),
  });
  const data3 = await res3.json();
  console.log('Turn 3 Status:', res3.status);
  console.log('Turn 3 Reply:\n', data3.reply?.slice(0, 300), '\n');

  const diff12 = data1.reply !== data2.reply;
  const diff23 = data2.reply !== data3.reply;
  console.log('\n--- Result ---');
  console.log('Turn 1 vs Turn 2 different:', diff12);
  console.log('Turn 2 vs Turn 3 different:', diff23);
}

testHistory().catch(console.error);
