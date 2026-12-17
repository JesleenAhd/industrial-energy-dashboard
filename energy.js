// Each row describes one meter's consumption over the following UTC hour.
(function (root) {
  'use strict';
  const HOUR = 3600000, DAY = HOUR * 24;
  const header = 'timestamp,meter,kwh';
  const date = t => new Date(t).toISOString().slice(0, 10);

  function parse(text) {
    const lines = text.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
    if (lines.shift() !== header) throw Error('Expected the header timestamp,meter,kwh');
    if (!lines.length || lines.length > 100000) throw Error('Use 1 to 100,000 data rows.');
    const seen = new Set(), names = new Set();
    const rows = lines.map((line, i) => {
      const fields = line.split(',');
      const [iso, meter, number] = fields;
      const t = Date.parse(iso);
      const fail = message => { throw Error('Line ' + (i + 2) + ' · ' + message); };
      if (fields.length !== 3) fail('Expected three fields without quotes.');
      if (!/^\d{4}-\d\d-\d\dT\d\d:00:00Z$/.test(iso) || !Number.isFinite(t) ||
          new Date(t).toISOString().replace('.000', '') !== iso) fail('Use an exact UTC hour such as 2026-04-01T13:00:00Z.');
      if (!/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,39}$/.test(meter) || meter !== meter.trim())
        fail('Invalid meter name. Use up to 40 letters, numbers, spaces, dots, underscores or dashes.');
      if (!/^\d{1,9}(\.\d{1,6})?$/.test(number)) fail('Expected nonnegative kWh with up to six decimals.');
      names.add(meter);
      if (names.size > 24) fail('Use at most 24 different meters.');
      const key = t + '/' + meter;
      if (seen.has(key)) fail('This meter already has a reading for this hour.');
      seen.add(key);
      return { t, meter, kwh: Number(number) };
    });
    return rows.sort((a, b) => a.t - b.t);
  }

  function csv(rows) {
    return [header, ...rows.map(r => [new Date(r.t).toISOString().replace('.000', ''),
      r.meter, r.kwh.toFixed(6).replace(/\.?0+$/, '')].join(','))].join('\r\n') + '\r\n';
  }

  function demo() {
    const rows = [];
    const meters = ['Assembly', 'Air compressors', 'Cooling', 'Lighting'];
    let seed = 42;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let d = 0; d < 30; d++) {
      const day = Date.UTC(2026, 3, d + 1);
      const weekday = new Date(day).getUTCDay();
      const load = (weekday === 0 || weekday === 6 ? 0.43 : 1) * (0.85 + random() * 0.32);
      for (let h = 0; h < 24; h++) {
        const shift = h >= 6 && h < 21 ? load : 0.06;
        const cooling = Math.max(0, Math.sin((h - 7) * Math.PI / 14));
        [18 + shift * 142, 11 + shift * 69, 19 + cooling * 52, 8 + shift * 14]
          .forEach((v, i) => rows.push({ t: day + h * HOUR, meter: meters[i],
            kwh: +(v * (0.88 + random() * 0.24)).toFixed(2) }));
      }
    }
    return rows;
  }

  function summarize(data, days = 30, meter = '', rate = 0.12) {
    if (![1, 7, 30].includes(days) || !Number.isFinite(rate) || rate < 0)
      throw Error('Invalid period or rate.');
    const end = Math.floor(data[data.length-1].t / DAY) * DAY + DAY;
    const start = end - days * DAY;
    const names = Array.from(new Set(data.map(r => r.meter))).filter(name => !meter || name === meter);
    if (!names.length) throw Error('Unknown meter.');
    const hours = Array.from({ length: days * 24 }, (_, i) =>
      ({ t: start + i * HOUR, kwh: 0, count: 0 }));
    const totals = new Map(names.map(name => [name, { name, kwh: 0, count: 0 }]));
    const rows = data.filter(r => r.t >= start && r.t < end && totals.has(r.meter));
    let total = 0;
    for (const r of rows) {
      total += r.kwh;
      for (const item of [hours[(r.t-start)/HOUR], totals.get(r.meter)]) {
        item.kwh += r.kwh;
        item.count++;
      }
    }
    const complete = hours.filter(h => h.count === names.length);
    const peak = complete.reduce((best, h) => !best || h.kwh > best.kwh ? h : best, null);
    const buckets = days === 1 ? hours : Array.from({ length: days }, (_, d) =>
      hours.slice(24*d, 24*(d+1)).reduce((acc, h) => ({
        t: acc.t, kwh: acc.kwh + h.kwh, count: acc.count + h.count
      }), { t: start + d*DAY, kwh: 0, count: 0 }));
    return { rows, start, end, total, cost: total * rate, peak,
      expected: names.length * hours.length, buckets,
      perBucket: names.length * (days === 1 ? 1 : 24),
      meters: [...totals.values()].sort((a,b) => b.kwh - a.kwh) };
  }

  const api = { demo, parse, csv, summarize, date };
  if (typeof module === 'object') module.exports = api;
  else root.Energy = api;
})(globalThis);
