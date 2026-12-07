const test = require('node:test');
const assert = require('node:assert/strict');
const V = require('../src/IncidentPayloadValidator');
const samples = require('../data/sample_payloads.json');

const good = samples.valid[0];

test('valid payload passes and maps to incident fields', () => {
  const r = V.validate(good);
  assert.equal(r.valid, true);
  const f = V.toIncidentFields(r.record);
  assert.equal(f.correlation_id, 'demo_claims:EXT-1001');
  assert.equal(f.impact, '2');
  assert.equal(f.contact_type, 'integration');
});

test('numeric strings are accepted for impact/urgency', () => {
  assert.equal(V.validate({ ...good, impact: '1' }).valid, true);
});

test('missing required fields are all reported', () => {
  const r = V.validate({});
  assert.equal(r.valid, false);
  const fields = r.errors.map((e) => e.field);
  for (const f of ['source_system', 'external_id', 'short_description', 'caller_email', 'impact', 'urgency']) {
    assert.ok(fields.includes(f), f);
  }
});

test('unknown fields are rejected', () => {
  const r = V.validate({ ...good, assignment_group: 'x' });
  assert.deepEqual(r.errors, [{ field: 'assignment_group', message: 'Unknown field' }]);
});

test('non-object bodies are rejected', () => {
  for (const b of [null, [], 'text', 5]) assert.equal(V.validate(b).valid, false);
});

test('control characters are stripped, length enforced', () => {
  assert.equal(V.validate({ ...good, short_description: 'ok\u0007 text' }).record.short_description, 'ok text');
  assert.equal(V.validate({ ...good, short_description: 'x'.repeat(161) }).valid, false);
});

test('every invalid sample fails with the expected field', () => {
  for (const s of samples.invalid) {
    const r = V.validate(s.payload);
    assert.equal(r.valid, false, s.case);
    assert.ok(r.errors.some((e) => e.field === s.expect_field), s.case);
  }
});
