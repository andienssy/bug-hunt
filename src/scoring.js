/* Bug Hunt: game rules and scoring. Pure logic, no DOM, so it can be unit tested in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BugHunt = factory();
})(this, function () {
  'use strict';

  const CATEGORIES = ['Functional', 'Calculation', 'Validation', 'UI / Visual', 'Content'];
  const SEVERITIES = ['Major', 'Medium', 'Minor'];
  const BASE = { major: 20, medium: 12, minor: 6 };
  const BONUS = { category: 4, severity: 4, note: 2 };
  const FALSE_REPORT = 3;
  const HINT_COST = 3;

  // The eight bugs hidden in the mock booking page (src/app.js switches them on).
  const BUGS = [
    { id: 'voucher', title: 'A voucher bigger than the ticket makes the total negative', severity: 'major', category: 'Calculation',
      targets: ['voucher', 'total'], hint: 'Try the most generous voucher on a single ticket and read the total.',
      what: 'Applying GIFT80 (Rp 80.000) to one Rp 50.000 ticket shows a total of minus Rp 30.000.',
      how: 'Select one seat, go to checkout and apply the larger voucher.',
      why: 'Money rules need a floor. A negative total breaks payment, receipts and end-of-day reports.' },
    { id: 'seat-total', title: 'The seat total does not drop when you unselect a seat', severity: 'major', category: 'Calculation',
      targets: ['seat-total'], hint: 'Select a few seats, then take one away. Watch the total, not the list.',
      what: 'The seat list updates but the price stays at the old amount.',
      how: 'Select three seats, unselect one and compare the price with the seats listed.',
      why: 'The customer sees one price here and another at checkout, which erodes trust.' },
    { id: 'confirm-total', title: 'The confirmation total is higher than the checkout total', severity: 'major', category: 'Calculation',
      targets: ['confirm-total'], hint: 'Compare the amount you agreed to pay with the amount on the final screen.',
      what: 'An undisclosed 5% fee is added on the confirmation page.',
      how: 'Complete a purchase and compare the checkout total with the confirmation total.',
      why: 'Two screens that disagree about the same sale are a classic source of complaints and reconciliation work.' },
    { id: 'seat-limit', title: 'You can select 7 seats although the limit is 6', severity: 'medium', category: 'Functional',
      targets: ['seat-limit', 'seatmap'], hint: 'Read the rule above the seat map, then test its boundary.',
      what: 'The page says the maximum is 6 seats, but a 7th seat is accepted.',
      how: 'Keep selecting seats until something stops you, then count.',
      why: 'Boundaries are where bugs live. Test the limit, one below it and one above it.' },
    { id: 'sold-out', title: 'A sold-out show can still be selected', severity: 'medium', category: 'Functional',
      targets: ['showtime-1730'], hint: 'Look closely at the showtimes. Is every badge respected?',
      what: 'The 17:30 show is marked Sold out, yet its Select button works.',
      how: 'Try to pick the sold-out show.',
      why: 'A customer could pay for seats that do not exist.' },
    { id: 'email', title: 'The email field accepts text that is not an email address', severity: 'medium', category: 'Validation',
      targets: ['email'], hint: 'Type something silly in a field that should be strict.',
      what: 'Entering "abc" as the email lets the payment go through.',
      how: 'Fill the form with an invalid email and pay.',
      why: 'Without validation the booking confirmation never reaches the customer.' },
    { id: 'contrast', title: 'The terms text is too light to read', severity: 'minor', category: 'UI / Visual',
      targets: ['terms'], hint: 'Not every bug is about logic. Squint at the small print.',
      what: 'The small print at checkout is pale grey on white and fails contrast guidelines.',
      how: 'Look at the text under the Pay button.',
      why: 'Low contrast makes content unreadable for many people and can hide important conditions.' },
    { id: 'typo', title: 'A typo in the seat legend', severity: 'minor', category: 'Content',
      targets: ['legend'], hint: 'Read every label on the seat map slowly.',
      what: '"Available" is spelled "Avaliable".',
      how: 'Read the legend under the seat map.',
      why: 'Typos are cheap to fix and quietly damage trust in the product.' },
  ];

  function maxScore() {
    return BUGS.reduce((sum, b) => sum + BASE[b.severity] + BONUS.category + BONUS.severity + BONUS.note, 0);
  }

  function newState() {
    return { found: [], reports: [], hints: [], hintsUsed: 0, score: 0, startedAt: null, finishedAt: null };
  }

  function bugForTarget(target) {
    return BUGS.find((b) => b.targets.includes(target)) || null;
  }

  /** report = { target, label, category, severity, note } */
  function submitReport(state, report) {
    const bug = bugForTarget(report.target);
    const entry = { target: report.target, label: report.label || report.target, points: 0, result: 'not-a-bug', bugId: null, parts: [] };
    if (!bug) {
      entry.points = -FALSE_REPORT;
    } else if (state.found.includes(bug.id)) {
      entry.result = 'duplicate';
      entry.bugId = bug.id;
    } else {
      entry.result = 'confirmed';
      entry.bugId = bug.id;
      entry.parts.push(['Bug found', BASE[bug.severity]]);
      if (report.category === bug.category) entry.parts.push(['Right category', BONUS.category]);
      if (String(report.severity || '').toLowerCase() === bug.severity) entry.parts.push(['Right severity', BONUS.severity]);
      if (String(report.note || '').trim().length >= 20) entry.parts.push(['Clear description', BONUS.note]);
      entry.points = entry.parts.reduce((a, p) => a + p[1], 0);
      state.found.push(bug.id);
    }
    state.score += entry.points;
    state.reports.push(entry);
    return entry;
  }

  /** Returns a hint for the most serious bug not found yet, or null. Costs points. */
  function useHint(state) {
    const order = { major: 0, medium: 1, minor: 2 };
    const left = BUGS.filter((b) => !state.found.includes(b.id)).sort((a, b) => order[a.severity] - order[b.severity]);
    if (!left.length) return null;
    state.hintsUsed += 1;
    state.score -= HINT_COST;
    state.hints.push(left[0].id);
    return left[0].hint;
  }

  function isComplete(state) { return state.found.length === BUGS.length; }

  function rank(percent) {
    if (percent >= 85) return 'Bug Whisperer';
    if (percent >= 60) return 'Lead QA';
    if (percent >= 35) return 'Detective';
    return 'Apprentice';
  }

  function summary(state, now) {
    const end = state.finishedAt || now || Date.now();
    const confirmed = state.reports.filter((r) => r.result === 'confirmed');
    const wrong = state.reports.filter((r) => r.result === 'not-a-bug').length;
    const score = Math.max(0, state.score);
    const percent = Math.round((score * 100) / maxScore());
    const reportBonusMax = confirmed.length * (BONUS.category + BONUS.severity + BONUS.note);
    const bonusEarned = confirmed.reduce((a, r) => a + r.parts.filter((p) => p[0] !== 'Bug found').reduce((x, p) => x + p[1], 0), 0);
    const traits = {
      thoroughness: Math.round((100 * state.found.length) / BUGS.length),
      precision: confirmed.length + wrong ? Math.round((100 * confirmed.length) / (confirmed.length + wrong)) : 0,
      reporting: reportBonusMax ? Math.round((100 * bonusEarned) / reportBonusMax) : 0,
    };
    const labels = { thoroughness: 'Thorough finder', precision: 'Sharp shooter', reporting: 'Clear communicator' };
    const strongest = Object.keys(traits).sort((a, b) => traits[b] - traits[a])[0];
    return {
      score, percent, rank: rank(percent), found: state.found.length, total: BUGS.length, wrong,
      seconds: state.startedAt ? Math.max(0, Math.round((end - state.startedAt) / 1000)) : 0,
      hintsUsed: state.hintsUsed, traits, profile: labels[strongest],
    };
  }

  return { BUGS, CATEGORIES, SEVERITIES, BASE, BONUS, FALSE_REPORT, HINT_COST, maxScore, newState, submitReport, useHint, isComplete, summary, rank, bugForTarget };
});
