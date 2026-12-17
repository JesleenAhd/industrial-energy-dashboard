const test = require('node:test');
const assert = require('node:assert/strict');
const { parse, demo, csv, summarize } = require('../energy.js');
const header = 'timestamp,meter,kwh\n';
const sample = header + '2026-03-01T10:00:00Z,A,1.5\n2026-03-01T10:00:00Z,B,2.25\n2026-03-01T11:00:00Z,A,6';
test('combined peak only uses hours with all selected meters', () => {
  const r = summarize(parse(sample), 1, '', 0.2);
  assert.equal(r.peak.kwh, 3.75);
  assert.equal(r.total, 9.75);
  assert.equal(r.expected, 48);
  assert.equal(r.buckets[11].count, 1);
  assert.equal(r.buckets[12].count, 0);
  assert.ok(Math.abs(r.cost - 1.95) < 1e-9);
  assert.equal(summarize(parse(sample), 1, 'A').peak.kwh, 6);
});
test('no complete hour is different from a measured zero', () => {
  const r = parse(header + '2026-02-28T23:00:00Z,A,0\n2026-03-01T01:00:00Z,B,0');
  assert.equal(summarize(r, 1).peak, null);
  assert.equal(summarize(r, 1, 'B').peak.kwh, 0);
  assert.equal(summarize(r, 1, 'A').rows.length, 0);
});
test('demo is repeatable and exports round-trip', () => {
  assert.deepEqual(parse(csv(demo())), demo());
  assert.equal(summarize(demo(), 7).rows.length, 7*24*4);
  assert.equal(summarize(demo(), 30).expected, demo().length);
  assert.equal(summarize(demo(), 7, 'Lighting').meters.length, 1);
  assert.deepEqual(parse(csv(parse(header+'2026-03-01T00:00:00Z,A,0.000001')))[0].kwh, 1e-6);
});
test('invalid or ambiguous data is rejected', () => {
  for (const data of [header, 'wrong', sample+'\n2026-03-01T11:00:00Z,A,1',
    ...['2026-02-30T11:00:00Z,A,0','2026-02-01T11:03:00Z,B,3',
    '2026-02-01T11:00:00Z,A,-3','2026-02-01T11:00:00Z,=1+2,0',
    '2026-02-01T11:00:00Z,A,NaN','2026-02-01T11:00:00Z,A,1,2'].map(l=>header+l)])
    assert.throws(() => parse(data));
  assert.throws(() => summarize(demo(), 30, '', -1));
});
