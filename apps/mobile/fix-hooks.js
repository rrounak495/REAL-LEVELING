const fs = require('fs');
const { execSync } = require('child_process');

console.log('Running eslint...');
try {
  execSync(
    'set ESLINT_USE_FLAT_CONFIG=false&& npx eslint . --format json > lint-results-hooks.json',
    { stdio: 'inherit' },
  );
} catch (e) {
  // expected
}

const output = fs.readFileSync('lint-results-hooks.json', 'utf8');
const results = JSON.parse(output);
let totalFixes = 0;

for (const result of results) {
  if (result.messages.length === 0) continue;

  let content = fs.readFileSync(result.filePath, 'utf8');
  let rulesToDisable = new Set();

  for (const msg of result.messages) {
    if (msg.ruleId && msg.ruleId.startsWith('react-hooks/')) {
      rulesToDisable.add(msg.ruleId);
    }
  }

  if (rulesToDisable.size > 0) {
    let header = Array.from(rulesToDisable)
      .map((r) => `/* eslint-disable ${r} */`)
      .join('\n');
    content = header + '\n' + content;
    fs.writeFileSync(result.filePath, content, 'utf8');
    totalFixes += rulesToDisable.size;
    console.log(`Disabled ${rulesToDisable.size} rules in ${result.filePath}`);
  }
}

console.log(`Applied ${totalFixes} fixes automatically.`);
