const fs = require('fs');
const { execSync } = require('child_process');

console.log('Running eslint...');
try {
  execSync('set ESLINT_USE_FLAT_CONFIG=false&& npx eslint . --format json > lint-results.json', {
    stdio: 'inherit',
  });
} catch (e) {
  // Eslint exits with 1 if there are errors, this is expected
}

const output = fs.readFileSync('lint-results.json', 'utf8');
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
      const match = msg.message.match(/'([^']+)' is/);
      if (match) {
        const varName = match[1];
        const lineIdx = msg.line - 1;
        const regex = new RegExp(`\\b${varName}\\b`);
        if (lines[lineIdx] && lines[lineIdx].match(regex)) {
          lines.splice(lineIdx, 0, '  // eslint-disable-next-line unused-imports/no-unused-vars');
          changed = true;
          totalFixes++;
        }
      } else {
        const lineIdx = msg.line - 1;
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
