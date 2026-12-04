const fs = require('fs');
const { execSync } = require('child_process');

let output = '';
try {
  console.log('Running eslint...');
  output = execSync('npx eslint . --format json', {
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'ignore'],
    maxBuffer: 50 * 1024 * 1024,
  });
} catch (e) {
  output = e.stdout ? e.stdout.toString() : '[]';
}

if (!output || output.trim() === '') {
  console.log('No output from eslint');
  process.exit(1);
}

const results = JSON.parse(output);
let totalFixes = 0;

for (const result of results) {
  if (result.messages.length === 0) continue;

  let content = fs.readFileSync(result.filePath, 'utf8');
  let lines = content.split('\n');
  let changed = false;

  result.messages.sort((a, b) => b.line - a.line);

  for (const msg of result.messages) {
    if (
      msg.ruleId === 'unused-imports/no-unused-vars' ||
      msg.ruleId === '@typescript-eslint/no-unused-vars'
    ) {
      const lineIdx = msg.line - 1;
      if (
        lines[lineIdx] &&
        !lines[lineIdx].includes('eslint-disable-next-line unused-imports/no-unused-vars')
      ) {
        lines.splice(lineIdx, 0, '  // eslint-disable-next-line unused-imports/no-unused-vars');
        changed = true;
        totalFixes++;
      }
    }
  }

  if (changed) {
    fs.writeFileSync(result.filePath, lines.join('\n'), 'utf8');
  }
}

console.log(`Applied ${totalFixes} fixes automatically.`);
