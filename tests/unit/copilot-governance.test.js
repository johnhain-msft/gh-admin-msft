/**
 * Regression tests for the Copilot governance and onboarding documents.
 * These assert the published workshop content, not just example fixtures.
 */

const test = require('node:test');
const assert = require('node:assert/strict');

const { readFile } = require('../utils');

const governance = readFile('docs/12-github-copilot-governance.md');
const onboarding = readFile('docs/13-github-onboarding-implementation-plan.md');

const plain = (value) => value.replace(/\*\*/g, '');

function section(document, heading, nextHeading) {
  const start = document.indexOf(heading);
  const end = document.indexOf(nextHeading, start + heading.length);
  assert.notEqual(start, -1, `Missing section: ${heading}`);
  assert.notEqual(end, -1, `Missing next section: ${nextHeading}`);
  return document.slice(start, end);
}

function tableRow(document, category, column = 0) {
  const label = plain(category).toLowerCase();
  const rows = document.split('\n')
    .filter(line => line.startsWith('|'))
    .map(line => line.split('|').slice(1, -1).map(cell => plain(cell.trim())))
    .filter(cells => cells[column].toLowerCase().startsWith(label));
  assert.equal(rows.length, 1, `Expected one table row for ${category}`);
  return rows[0];
}

function bullet(document, label) {
  const lines = document.split('\n').filter(line => line.trim().startsWith(`- **${label}**`));
  assert.equal(lines.length, 1, `Expected one bullet for ${label}`);
  return plain(lines[0]);
}

function mobileSetting(document) {
  const row = tableRow(document, 'Copilot in GitHub Mobile');
  assert.match(row[1], /starts enabled \(inherits Copilot in the cloud\)/i);
  assert.match(row[1], /Let organizations decide/i);
  assert.doesNotMatch(row[1], /Enabled everywhere\s*(?:\(the default\)|by default)/i);
  assert.match(row[2], /blocks only the mobile app/i);
  return row;
}

test('the governance mobile child policy starts enabled and inherits, rather than being enforced everywhere by default', () => {
  mobileSetting(governance);
  const feature = bullet(governance, 'Copilot in GitHub Mobile');
  assert.match(feature, /starts enabled \(inherits Copilot in the cloud\)/i);
  assert.match(feature, /allows access only when the parent policy also does/i);
});

test('the onboarding mobile child policy leaves the organization decision available', () => {
  mobileSetting(onboarding);
  const parent = tableRow(onboarding, 'Copilot in the cloud');
  assert.match(parent[1], /Enabled for selected organizations/i);
});

test('the Quick Reference ranks Copilot in the cloud Critical and retains agent write-access safeguards', () => {
  const matrix = section(governance, '## Quick Reference: Copilot Security Priority Matrix', '## Summary');
  const row = tableRow(matrix, 'Copilot in the cloud', 1);
  assert.equal(row[0], 'Critical');
  assert.match(row[2], /disable, or enable for selected organizations/i);
  assert.match(row[2], /enable the agent firewall/i);
  assert.match(row[2], /lock runners/i);
  assert.match(row[2], /require rulesets and human approval for agent PRs/i);
  assert.doesNotMatch(matrix, /\|\s*\*\*Critical\*\*\s*\|\s*Copilot Cloud Agent\s*\|/i);
});

test('cloud sandbox guidance never offers a standalone off switch', () => {
  const feature = governance.split('\n').find(line => line.startsWith('- Cloud sandboxes'));
  assert.ok(feature, 'Missing cloud sandbox feature bullet');
  assert.match(plain(feature), /no separate access policy; Copilot in the cloud controls access/i);
  const note = governance.split('\n').find(line => line.startsWith('> **Cloud sandbox governance:**'));
  assert.ok(note, 'Missing cloud sandbox governance note');
  assert.match(plain(note), /no separate access policy\. Copilot in the cloud controls access/i);
  const matrix = section(governance, '## Quick Reference: Copilot Security Priority Matrix', '## Summary');
  const row = tableRow(matrix, 'Sessions and Memory', 1);
  assert.match(row[2], /cloud sandboxes follow Copilot in the cloud/i);
  assert.doesNotMatch(row[2], /cloud sandboxes (?:off|disabled)|(?:disable|turn off) cloud sandboxes/i);
});

test('the enterprise Agents page does not claim to hold the organization firewall or runner', () => {
  const access = section(governance, '### Accessing AI Controls', '### Security-by-Default Enterprise Policy Configuration');
  const agents = bullet(access, 'Agents');
  assert.match(agents, /policies for third-party agents/i);
  assert.match(agents, /enterprise managed settings/i);
  assert.doesNotMatch(agents, /\b(?:firewall|runner)\b/i);
  assert.match(plain(access), /organization owners configure.*firewall and runner.*Settings.*Copilot/i);
  const organization = section(governance, '### Organization Policy Management', '### Feature and Model Configuration');
  assert.match(plain(organization), /Internet access.*firewall/i);
  assert.match(plain(organization), /Runner type/i);
});

test('onboarding, governance and the lab use one cloud rollout while keeping Mobile separate', () => {
  const policyTables = [
    section(onboarding, '### 7.1 Enterprise-Level Copilot Policies', '### 7.2 Content Exclusions'),
    section(governance, '### Security-by-Default Enterprise Policy Configuration', '### Configuring Policies Step-by-Step')
  ];
  for (const guide of policyTables) {
    const cloud = tableRow(guide, 'Copilot in the cloud');
    assert.match(cloud[1], /Enabled for selected organizations.*pilot.*Enabled everywhere.*after review/i);
    assert.match(cloud[2], /Repository access/i);
    const retiredRows = plain(guide).match(/^\|\s*(?:Copilot in GitHub\.com|Copilot cloud agent|Cloud Sandbox access)\s*\|/gim) || [];
    assert.deepEqual(retiredRows, [],
      'the guide must not tell admins to configure a retired standalone policy');
    mobileSetting(guide);
  }
  const lab = section(readFile('labs/lab15.md'), '## 15.1 ', '## 15.2 ');
  const instructions = plain(lab);
  assert.match(instructions, /Review the Copilot in the cloud policy on this Policies page/i);
  assert.match(instructions, /Copilot → Cloud → Repository access/i);
  assert.match(instructions, /Copilot in GitHub Mobile child policy.*must also allow access/i);
  assert.match(instructions, /Internet access: the agent firewall/i);
  assert.match(instructions, /Runner type/i);
  assert.doesNotMatch(instructions, /Review the Copilot cloud agent policy|Cloud Sandbox access/i);
});

test('repository owners and administrators keep an opt-out after organization rollout', () => {
  const repository = tableRow(governance, 'Repository access');
  assert.match(repository[1], /organization owners choose the repositories/i);
  assert.match(repository[1], /repository owners and administrators can also disable Copilot/i);
  assert.match(repository[2], /excluding a repository blocks chat about it and delegated work in it/i);
  assert.match(repository[2], /organization and enterprise policies still apply/i);
});

test('ai-controls shows a completed October 28 launch and speaker notes distinguish retention', () => {
  const slides = readFile('presentation/content/slides/04-enterprise-admin.md');
  const source = slides.split(/^---$/m).find(block => /^@id: ai-controls$/m.test(block)) || '';
  const script = section(readFile('presentation/content/script/04-enterprise-admin.md'),
    '## [ai-controls]', '## [copilot-policies]');
  const built = readFile('presentation/dist/index.html');
  const payload = built.match(/<script type="application\/json" id="deck-data">([\s\S]*?)<\/script>/);
  assert.ok(payload, 'the generated deck embeds its data');
  const controls = JSON.parse(payload[1]).slides.find(slide => slide.id === 'ai-controls');
  assert.ok(controls, 'the generated deck has ai-controls');
  assert.match(source, /^2026-10-28 \| \*\*Copilot in the cloud\*\* launched: .+ \| done$/m);
  assert.doesNotMatch(source, /2026-09-28\+/);
  assert.match(controls.html, /class="tl-row tl-done"><span class="tl-date">2026-10-28<\/span><span class="tl-text"><strong>Copilot in the cloud<\/strong> launched/);
  assert.match(controls.html, /class="tl-row tl-done"><span class="tl-date">2026-12-18<\/span><span class="tl-text"><strong>Copilot in GitHub Mobile<\/strong> child policy/);
  const launched = /October 28: Copilot in the cloud launched/;
  const retention = /cloud sandbox sessions is kept for the life of the account; data from GitHub Actions-based sessions is kept for 28 days/i;
  for (const notes of [script, controls.notes, readFile('presenter/PRESENTER-SCRIPT.md')]) {
    assert.match(notes, launched);
    assert.match(notes, retention);
  }
});

test('the released-model slide limits defaults to eligible models and its notes preserve overrides', () => {
  const deck = readFile('presentation/dist/index.html');
  const payload = deck.match(/<script type="application\/json" id="deck-data">([\s\S]*?)<\/script>/);
  assert.ok(payload);
  const policy = JSON.parse(payload[1]).slides.find(slide => slide.id === 'copilot-policies');
  assert.ok(policy);
  assert.match(policy.html, /eligible unconfigured GA models/i);
  assert.match(policy.html, /excludes open-weight models and models outside GitHub(?:'|&#39;)s retention agreement/i);
  assert.match(policy.notes, /explicit per-model settings take precedence/i);
});
