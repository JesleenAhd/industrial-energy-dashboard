'use strict';

const $ = id => document.getElementById(id);
const pretty = (n, decimals = 1) => n.toLocaleString('en-US', { maximumFractionDigits: decimals });
const money = n => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const percent = (n, total) => n === total ? '100' : pretty(Math.min(99.9, 100 * n / total));
const formatDate = (t, year = false) => new Date(t).toLocaleDateString('en-GB', {
  day: 'numeric', month: 'short', year: year ? 'numeric' : undefined, timeZone: 'UTC'
});
const time = t => new Date(t).toISOString().slice(11, 16);
const palette = ['#148971', '#437ed2', '#f5b551', '#9d84d3', '#dd6c5e', '#72b9c5'];
let data, days = 30, report;
const colors = new Map();

function load(rows, filename) {
  data = rows;
  $('source').textContent = filename || 'Demo dataset';
  $('reset').hidden = !filename;
  $('error').hidden = true;
  colors.clear();
  $('meter').replaceChildren(new Option('All meters', ''));
  [...new Set(rows.map(r => r.meter))].forEach((name, i) => {
    colors.set(name, palette[i] || 'hsl(' + (i * 137.5 % 360) + ' 48% 46%)');
    $('meter').add(new Option(name, name));
  });
  days = 30;
  render();
}

function element(tag, text, className) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  return el;
}

function meterName(name) {
  const label = element('span', undefined, 'name');
  const marker = element('i');
  marker.style.background = colors.get(name);
  label.append(marker, name);
  return label;
}

function render() {
  const rate = $('rate').validity.valid ? $('rate').valueAsNumber : null;
  report = Energy.summarize(data, days, $('meter').value, rate ?? 0);
  const { start, end, total, cost, peak, rows, expected, meters } = report;
  const hasReadings = rows.length > 0;
  document.querySelectorAll('[data-days]').forEach(btn =>
    btn.setAttribute('aria-pressed', String(+btn.dataset.days === days)));
  $('range').textContent = (days > 1 ? formatDate(start, true) + ' – ' : '') + formatDate(end-1, true) + ' · UTC';
  $('total').textContent = hasReadings ? pretty(total) : '—';
  $('recorded').textContent = pretty(rows.length) + ' hourly readings';
  $('cost').textContent = rate !== null && hasReadings ? money(cost) : '—';
  $('peak').textContent = peak ? pretty(peak.kwh, 2) : '—';
  $('when').textContent = peak ? formatDate(peak.t) + ' · ' + time(peak.t) + ' UTC' : 'No complete hour';
  $('coverage').textContent = percent(rows.length, expected);
  $('coverageDetail').textContent = rows.length === expected ? 'All readings present' :
    pretty(expected-rows.length) + ' missing readings';
  $('bucket').textContent = days === 1 ? 'Hourly energy · kWh' : 'Daily energy · kWh';
  $('partial').hidden = rows.length === expected;
  $('export').disabled = !hasReadings;
  $('legend').replaceChildren();
  $('rows').replaceChildren();
  $('count').textContent = meters.length;
  $('meterLabel').textContent = meters.length === 1 ? 'meter' : 'meters';
  const stops = [];
  let offset = 0;
  for (const m of meters) {
    const share = total ? m.kwh / total * 100 : 0;
    const label = total && m.count ? pretty(share) + '%' : '—';
    if (share) {
      stops.push(colors.get(m.name) + ' ' + offset + '% ' + (offset + share) + '%');
      offset += share;
    }
    const line = element('div', undefined, 'line');
    line.append(meterName(m.name), element('b', label));
    $('legend').append(line);
    const tr = element('tr');
    tr.insertCell().append(meterName(m.name));
    for (const v of [m.count ? pretty(m.kwh, 2) : '—', rate !== null && m.count ?
      money(m.kwh * rate) : '—', percent(m.count, 24 * days) + '%', label]) {
      tr.insertCell().textContent = v;
    }
    $('rows').append(tr);
  }
  document.querySelector('.donut').style.background = stops.length ?
    'conic-gradient(' + stops.join(',') + ')' : '#e3ecea';
  drawChart();
}

function svg(parent, tag, attributes, label) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k,v] of Object.entries(attributes)) node.setAttribute(k, v);
  if (label) node.textContent = label;
  parent.append(node);
  return node;
}

function drawChart() {
  const plot = $('plot');
  const width = plot.clientWidth, height = plot.clientHeight;
  if (!report || !width) return;
  const { buckets, perBucket } = report;
  const max = Math.max(0.001, ...buckets.map(b => b.kwh));
  const unit = 10 ** Math.floor(Math.log10(max / 4));
  const tick = Math.ceil(max / 4 / unit) * unit;
  const axis = new Intl.NumberFormat('en-US', { notation: 'compact', maximumSignificantDigits: 3 });
  const left = Math.max(43, axis.format(tick * 4).length * 7 + 9);
  const h = height - 38, step = (width - left - 6) / buckets.length;
  plot.replaceChildren();
  const chart = svg(plot, 'svg', {width, height});
  const stripes = svg(svg(chart, 'defs', {}), 'pattern', {
    id:'hatch', patternUnits:'userSpaceOnUse', width:6, height:6, patternTransform:'rotate(40)'
  });
  svg(stripes, 'rect', {width:6, height:6, fill:'#c2e5db'});
  svg(stripes, 'rect', {width:3, height:6, fill:'#148971'});
  const tip = element('div', undefined, 'tip');
  tip.hidden = true;
  plot.append(tip);
  for (let i = 0; i <= 4; i++) {
    const y = 10 + h * (1 - i/4);
    svg(chart, 'line', { x1:left, y1:y, x2:width-6, y2:y, stroke:'#dae5e2', 'stroke-dasharray':i?'4 4':'none' });
    svg(chart, 'text', { x:left-9, y:y+4, 'text-anchor':'end' }, axis.format(tick*i));
  }
  const every = Math.max(1, Math.ceil(50 / step));
  const groups = [];
  buckets.forEach((b, i) => {
    const x = left + step * (i + 0.5);
    const bar = h * b.kwh / (4 * tick);
    const label = days === 1 ? time(b.t) : formatDate(b.t);
    const result = b.count ? pretty(b.kwh, 6) + ' kWh' : 'No readings';
    const details = label + ' · ' + result + ' (' + b.count + '/' + perBucket + ')';
    const group = svg(chart, 'g', {tabindex: i ? -1 : 0, role:'img', 'aria-label':details});
    groups.push(group);
    if (b.count) {
      const w = Math.min(58, step*0.7);
      svg(group, 'rect', { x:x-w/2, y:10+h-Math.max(1,bar), width:w, height:Math.max(1,bar),
        rx:Math.min(3,w*0.2), fill:b.count === perBucket ? '#148971' : 'url(#hatch)', class:'bar' });
    } else {
      svg(group, 'circle', {cx:x, cy:10+h, r:2.2, fill:'#98aaaa'});
    }
    if (i % every === 0)
      svg(group, 'text', { x:Math.min(width-21,x), y:height-6, 'text-anchor':'middle' }, label);
    svg(group, 'rect', {x:x-step/2, y:5, width:step, height:h+9, fill:'transparent', class:'target'});
    const show = () => {
      tip.textContent = details;
      tip.style.left = Math.min(width-80, Math.max(80,x)) + 'px';
      tip.style.top = Math.max(0, h-bar-52) + 'px';
      tip.hidden = false;
    };
    group.onpointerenter = group.onfocus = show;
    group.onpointerleave = group.onblur = () => { tip.hidden = true; };
    group.onkeydown = e => {
      if (e.key === 'Escape') tip.hidden = true;
      if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      const next = groups[i + (e.key === 'ArrowRight' ? 1 : -1)];
      if (next) {
        group.setAttribute('tabindex', -1);
        next.setAttribute('tabindex', 0);
        next.focus();
      }
    };
  });
}

$('meter').onchange = render;
$('rate').oninput = render;
document.querySelectorAll('[data-days]').forEach(button => {
  button.onclick = () => { days = +button.dataset.days; render(); };
});
$('reset').onclick = () => load(Energy.demo());
$('import').onclick = () => $('file').click();
$('file').onchange = async () => {
  const file = $('file').files[0];
  if (!file) return;
  try {
    if (file.size > 8 * 1024 * 1024) throw Error('Choose a file smaller than 8 MiB.');
    load(Energy.parse(await file.text()), file.name);
  } catch (err) {
    $('error').textContent = 'CSV import failed. ' + err.message;
    $('error').hidden = false;
  } finally {
    $('file').value = '';
  }
};
$('export').onclick = () => {
  const blob = new Blob([Energy.csv(report.rows)], { type:'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = element('a');
  a.href = url;
  a.download = 'energy-' + Energy.date(report.start) + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
};
load(Energy.demo());
new ResizeObserver(drawChart).observe($('plot'));
