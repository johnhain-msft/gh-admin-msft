const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '../..');
const harness = '.github/sdlc/AGENTS.md';
const verifier = '.github/sdlc/agents/ghec-source-verifier.agent.md';

const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

for (const file of [harness, verifier]) {
  test(`${file} requires opening every successful factory snapshot before the audit`, () => {
    const text = read(file);
    assert.ok(/open(?:s)? and read(?:s)? (?:each|every) (?:successfully fetched )?snapshot/i.test(text), 'must explicitly open and read each snapshot');
    assert.ok(/before (?:the )?audit/i.test(text), 'must read snapshots before the audit');
    for (const field of ['watchUrls', 'olderPages', 'citedPages.pages', 'snapshot']) {
      assert.ok(text.includes(field), `missing factory field ${field}`);
    }
    assert.ok(/\/tmp\/gh-aw\/agent\/(?:\s|`)/.test(text), 'snapshot paths must be resolved from the agent output root');
    assert.ok(text.includes('sources/cited/'), 'cited snapshot path missing');
    assert.ok(text.includes('sources/manifests/'), 'package manifest snapshot path missing');
    assert.ok(text.includes('packageManifests'), 'package manifest field missing');
  });

  test(`${file} treats each manifest limitation as a gap, not only HTTP failures`, () => {
    const text = read(file);
    assert.ok(text.includes('limitations'), 'top-level limitations missing');
    assert.ok(/(?:each|every)[^\n]*limitation[^\n]*gap/i.test(text), 'every limitation must be a gap');
    assert.ok(text.includes('failed'), 'failed state missing');
    assert.ok(text.includes('skipped'), 'skipped state missing');
  });
}
