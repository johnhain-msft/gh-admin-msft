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
