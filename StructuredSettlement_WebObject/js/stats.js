// Summary statistics over the stored scenario results, using the workbook's own
// definitions from sheet 'Summary of Results'. Nothing here re-projects profits.
(function (root) {
  'use strict';

  // ranked[0] is the highest value, ranked[99] the lowest ('Results for Scenarios' G14:G113)
  function rank(pv) {
    return pv.map(function (v, i) { return { id: i + 1, pv: v }; })
      .sort(function (a, b) { return b.pv - a.pv; });
  }

  // Average of the n lowest values. n = 10 is CTE(90): AVERAGE(G104:G113).
  function tailAverage(ranked, n) {
    var s = 0;
    for (var i = ranked.length - n; i < ranked.length; i++) s += ranked[i].pv;
    return s / n;
  }

  function summarize(pv) {
    var r = rank(pv);
    var at = function (k) { return r[k - 1].pv; }; // k = 1-based rank
    return {
      ranked: r,
      highest: at(1),                     // G14
      p90: (at(10) + at(11)) / 2,         // average of 10th and 11th ranked
      median: (at(50) + at(51)) / 2,      // average of 50th and 51st ranked
      p10: (at(90) + at(91)) / 2,         // average of 90th and 91st ranked
      lowest: at(100),                    // G113
      cte90: tailAverage(r, 10),          // average of 10 lowest
    };
  }

  var api = { rank: rank, tailAverage: tailAverage, summarize: summarize };
  if (typeof module !== 'undefined') module.exports = api; else root.SOAStats = api;
})(this);
