const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const tables = [
  'user_missions',
  'user_mission_completions',
  'rewards_history',
  'profiles',
  'user_progression'
];

const backupDir = path.resolve(__dirname, '..', 'incident-backup');
if (!fs.existsSync(backupDir)) {
  fs.mkdirSync(backupDir, { recursive: true });
}

console.log('Starting Incident Backup of Affected Tables...');

for (const table of tables) {
  console.log(`Dumping ${table}...`);
  const query = `SELECT json_agg(t) as rows_json FROM (SELECT * FROM public.${table}) t;`;
  const tmpSql = path.resolve(backupDir, `dump_${table}.sql`);
  fs.writeFileSync(tmpSql, query);
  
  try {
    const rawOutput = execSync(`npx supabase db query --remote --yes -f "${tmpSql}"`, {
      encoding: 'utf8',
      maxBuffer: 50 * 1024 * 1024
    });
    
    // Parse the Supabase CLI wrapper JSON
    const parsed = JSON.parse(rawOutput);
    const rowsJson = parsed.rows?.[0]?.rows_json || [];
    const destFile = path.resolve(backupDir, `${table}.json`);
    fs.writeFileSync(destFile, JSON.stringify(rowsJson, null, 2));
    console.log(`  -> Saved ${rowsJson.length} rows to ${table}.json`);
  } catch (err) {
    console.error(`Error dumping ${table}:`, err.message);
  } finally {
    if (fs.existsSync(tmpSql)) fs.unlinkSync(tmpSql);
  }
}

console.log('Incident Backup Complete!');
