// Acceptance check from the demo spec. Run: node tools/verify.js
// Compares what the web object displays with the workbook, in $ millions to 2 decimals,
// and with the workbook's own 'Summary of Results' cells to the dollar.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const stats = require('../js/stats.js');

const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../data/workbook_values.js'), 'utf8'), ctx);
const W = ctx.window.SOA_WORKBOOK;
const s = stats.summarize(W.pv);

const spec = { level: 26.99, highest: 40.81, p90: 30.93, median: 24.75, p10: 9.27, lowest: -37.42, cte90: -10.89 };
const shown = { level: W.level, highest: s.highest, p90: s.p90, median: s.median, p10: s.p10, lowest: s.lowest, cte90: s.cte90 };

let fail = 0;
for (const k of Object.keys(spec)) {
  const m = Math.round(shown[k] / 1e4) / 100;            // $ millions, 2 dp
  const wbDiff = Math.abs(shown[k] / 1e6 - W.summary[k]) * 1e6; // dollars vs Summary of Results
  const ok = m === spec[k] && wbDiff < 1;
  if (!ok) fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${k.padEnd(8)} shown ${m.toFixed(2).padStart(7)}  spec ${spec[k].toFixed(2).padStart(7)}  diff vs workbook $${wbDiff.toFixed(4)}`);
}
console.log(`Scenarios: ${W.pv.length}, rate paths: ${W.rates.length} x ${W.rates[0].length}`);
console.log('Worst 5 / 10 / 20 average ($M):', [5, 10, 20].map(n => (stats.tailAverage(s.ranked, n) / 1e6).toFixed(2)).join(' / '));
process.exit(fail ? 1 : 0);
