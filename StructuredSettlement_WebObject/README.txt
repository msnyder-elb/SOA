SOA proof of concept: "How bad can it get?" Storyline web object
===============================================================

Illustrative prototype built from SOA's sample case; not yet reviewed by subject matter experts.

What it is
----------
One HTML5 web object built from the SOA FAP Structured Settlement case study workbook
(structured_settlement_task5.xlsm). The learner:
  1. Picks any of the 100 interest-rate scenarios (faint lines). The chosen one is highlighted
     and its present value (PV) of profits is shown.
  2. Sees all 100 PVs ranked, the worst 10 highlighted, with markers for the level scenario
     and the median.
  3. Predicts "how bad can it get?" by dragging the dashed line (or typing a value), then
     submits. CTE(90) is revealed and compared with the estimate.
  4. After submitting, switches the tail between the worst 5, 10 or 20 scenarios. The tail
     average is recalculated live from the loaded values.
On Submit it sets Storyline variables (below).

Every figure is the workbook's stored value. Nothing is re-projected: the page only ranks the
stored results and takes averages and percentiles, using the workbook's own definitions
(js/stats.js, for example the median is the average of the 50th and 51st ranked values).

Folder
------
  index.html                 the web object (point Storyline at this folder)
  js/app.js                  charts and interaction
  js/stats.js                ranking, percentiles and tail averages (workbook definitions)
  js/storyline_relay.js      sends results to Storyline (see "How it reports")
  data/workbook_values.js    values read from the workbook by tools/extract_values.py
  data/environment.json      Storyline variable names and the tolerance
  fonts/                     Figtree (SIL Open Font License, see fonts/OFL.txt), bundled so
                             the web object doesn't depend on Google Fonts inside an LMS
  tools/extract_values.py    regenerates data/workbook_values.js from the .xlsm
  tools/verify.js            acceptance check against the spec (node tools/verify.js)
  test/storyline_harness.html  fake Storyline player for testing without Storyline

Acceptance check ($ millions; every value also matches 'Summary of Results' to the dollar)
------------------------------------------------------------------------------------------
  Level scenario PV  26.99   ('Profit Projection'!H66)
  Highest            40.81
  90th percentile    30.93
  Median             24.75
  10th percentile     9.27
  Lowest            -37.42
  CTE(90)           -10.89
  Run:  node tools/verify.js   (prints PASS/FAIL for each)
  Tail averages: worst 5 = -22.33, worst 10 = -10.89, worst 20 = 2.65

Storyline setup (2-slide shell)
-------------------------------
1. Create these project variables (names are case-sensitive; change them in
   data/environment.json > "storylineVariables" if you prefer others):

     SOA_Estimate          Number      Learner's estimate, $ millions (e.g. -8.5)
     SOA_Answer            Number      CTE(90) from the workbook, $ millions (-10.89)
     SOA_Difference        Number      Estimate minus answer, $ millions
     SOA_WithinTolerance   True/False  True if |difference| <= toleranceMillions (default 5)
     SOA_Complete          True/False  True once the learner submits

   The spec requires the estimate, the tolerance result and completion. The answer and
   difference are extra, for slide 2. Variables you don't create are skipped.

2. Slide 1: Insert > Web Object > choose this folder. Display: "Display in slide".
   Size it to the full 16:9 slide (1280x720 is ideal; it works down to about 960x540).
   Set the Next button's initial state to Disabled, and add a trigger:
     Change state of Next to Normal when SOA_Complete changes, if SOA_Complete = True.

3. Slide 2: show the result with variable references, for example:
     Your estimate: %SOA_Estimate%M   Answer: %SOA_Answer%M   Off by: %SOA_Difference%M
   Add a "Within tolerance" layer and an "Outside tolerance" layer, shown on timeline
   start based on SOA_WithinTolerance. For LMS completion, add on slide 2:
     Complete course when the timeline starts, if SOA_Complete = True.
   (Tracking: Publish > LMS > Reporting and tracking > "Using triggers".)

4. Publish > LMS > SCORM 1.2 (or 2004), then upload the zip to a test LMS such as
   SCORM Cloud. Check that the variables appear on slide 2 and that the registration
   shows Completed.

How it reports (the method used in ELB's Rehearsal web object)
--------------------------------------------------------------
js/storyline_relay.js follows the same contract as the Call Center Performance Coaching
web object relay:
  - It walks up the frames to Storyline's GetPlayer() and calls SetVar() for each value.
    This works when the web object is published inside the course (same domain), which is
    the normal case for a Storyline web object and a SCORM package.
  - It always also posts { type: "webobject:result", variables: {...} } to the parent.
    If the web object is hosted on another domain (a URL web object), pick that up with an
    "Execute JavaScript" trigger on slide 1, timeline start:

      window.addEventListener('message', function (e) {
        var d = e.data;
        if (!d || d.type !== 'webobject:result') return;
        var p = GetPlayer();
        Object.keys(d.variables).forEach(function (k) { p.SetVar(k, d.variables[k]); });
      });

  - Set "debug": true in data/environment.json to log each SetVar to the console.

Testing without Storyline
-------------------------
  cd <this folder>
  python -m http.server 8765
  open http://127.0.0.1:8765/test/storyline_harness.html
The harness pretends to be the Storyline player and lists each variable it receives.
(Opened from file:// the browser treats the frames as different origins, so only the
postMessage path is exercised.)

Look
----
Styled after soa.org (December 2026): Figtree type; ink #0d1c27; primary blue #00538e
(hover #196499); red #c71d28; greys #566068, #cfd2d4, #e7e8e9, #f8f8f9; tint #f2f6f9;
yellow accent #ffd84e; pill buttons. Blue and red in the charts pass a colour-blind
separation check on white. No SOA logo is included: use the logo SOA supplies in the
Storyline course itself.

Accessibility
-------------
Keyboard: scenario number field and arrow buttons; estimate number field and slider;
Submit (Enter also submits from the number field); worst 5/10/20 as radio buttons.
Both charts have text descriptions for screen readers, updated as the learner works, and
results are announced. Text meets WCAG AA contrast on its white and light-grey backgrounds.

Updating the data
-----------------
  pip install openpyxl
  python tools/extract_values.py "..\structured_settlement_case_study_excel_files\structured_settlement_task5.xlsm"
  node tools/verify.js
