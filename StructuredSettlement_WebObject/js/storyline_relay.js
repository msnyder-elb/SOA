// Storyline relay for a web object (plain HTML5, no LMS API).
// Same contract as the ELB Rehearsal relay (Call Center Performance Coaching - HTML5):
//  1. Walk up the frame chain to Storyline's GetPlayer() and call SetVar() for each value.
//  2. Always also post { type: 'webobject:result', variables: {...} } to the parent, so a
//     course that hosts the web object on another domain can pick the values up with a
//     JavaScript trigger (see README.txt).
// Variable names come from data/environment.json > "storylineVariables". Storyline ignores
// any variable it doesn't have, so unused ones are harmless.
(function (root) {
  'use strict';

  var MESSAGE_TYPE = 'webobject:result';
  var DEFAULTS = {
    title: 'Structured settlement: how bad can it get?',
    debug: false,
    toleranceMillions: 5,
    storylineVariables: {
      estimate: 'SOA_Estimate',               // Number: learner's estimate, $ millions
      answer: 'SOA_Answer',                   // Number: the workbook's CTE(90), $ millions
      difference: 'SOA_Difference',           // Number: estimate minus answer, $ millions
      withinTolerance: 'SOA_WithinTolerance', // True/False: |difference| <= toleranceMillions
      complete: 'SOA_Complete',               // True/False: true once the learner submits
    },
  };

  var env = DEFAULTS;
  var player = null;

  function log() {
    if (env.debug) console.log.apply(console, ['[Storyline-Relay]'].concat([].slice.call(arguments)));
  }

  // Stops at the first frame we can't read (cross-origin).
  function findPlayer() {
    var win = window;
    for (var i = 0; i < 10; i++) {
      try {
        if (win !== window && typeof win.GetPlayer === 'function') {
          var p = win.GetPlayer();
          if (p && typeof p.SetVar === 'function') return p;
        }
      } catch (e) {
        log('Cannot reach frame above (cross-origin?)', e);
        return null;
      }
      if (win === win.parent) break;
      win = win.parent;
    }
    return null;
  }

  // Loads data/environment.json. Falls back to the defaults (e.g. when opened from file://).
  function init() {
    var done = function (cfg) {
      env = Object.assign({}, DEFAULTS, cfg || {});
      env.storylineVariables = Object.assign({}, DEFAULTS.storylineVariables, (cfg && cfg.storylineVariables) || {});
      player = findPlayer();
      log('Storyline player ' + (player ? 'found' : 'not found'), env);
      return env;
    };
    if (typeof fetch !== 'function') return Promise.resolve(done(null));
    return fetch('data/environment.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; })
      .then(done);
  }

  // values: { estimate: -8.5, withinTolerance: true, ... } keyed by the names in storylineVariables.
  // Returns 'player' if SetVar reached Storyline, otherwise 'message' (posted to parent) or 'none'.
  function report(values) {
    var named = {};
    Object.keys(values).forEach(function (k) {
      var name = env.storylineVariables[k];
      if (name && values[k] !== undefined && values[k] !== null) named[name] = values[k];
    });

    var via = 'none';
    if (!player) player = findPlayer();
    if (player) {
      Object.keys(named).forEach(function (name) {
        try { player.SetVar(name, named[name]); log('SetVar', name, named[name]); via = 'player'; }
        catch (e) { console.error('[Storyline-Relay] SetVar failed for ' + name, e); }
      });
    }
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: MESSAGE_TYPE, variables: named }, '*');
      if (via === 'none') via = 'message';
    }
    return via;
  }

  root.StorylineRelay = { init: init, report: report, get env() { return env; } };
})(window);
