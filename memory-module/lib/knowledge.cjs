'use strict';
// No attendance inference. Missing scope in old rooms means general.
const MARK_NAMES = 3;
const limited = f => f?.scope === 'limited';

const unique = (list) => [...new Set((Array.isArray(list) ? list : []).filter((n) => typeof n === 'string' && n.trim()).map((n) => n.trim()))];

/** What a fact says about who knows it: `{ knownBy, unknownTo }`. unknownTo is the fact's `unaware` list. */
function knowledgeOf(fact) {
  return { knownBy: unique(fact?.knownBy), unknownTo: unique(fact?.unaware) };
}

function deriveKnownBy({ listed = [], unaware = [], guess = [], guessed = false }) {
  return guessed ? [] : unique(listed).filter(n => !unaware.includes(n) && !guess.includes(n));
}

function syncKnownBy(fact, who, learned) {
  const names = new Set(fact.knownBy || []);
  if (learned && !fact.unaware?.includes(who) && !fact.guess?.includes(who)) names.add(who);
  else names.delete(who);
  if (names.size) fact.knownBy = [...names];
  else delete fact.knownBy;
}

function reconcile(fact) {
  fact.guess = unique(fact.guess);
  fact.unaware = limited(fact) ? [] : unique(fact.unaware).filter(n => !fact.guess.includes(n));
  const names = deriveKnownBy({ ...fact, listed: fact.knownBy });
  if (names.length) fact.knownBy = names;
  else delete fact.knownBy;
}

function marks(f) {
  const parts = [
    limited(f) ? '한정' : '',
    f.knownBy?.length ? '앎: ' + f.knownBy.join('·') : '',
    !limited(f) && f.unaware?.length ? '모름: ' + f.unaware.join('·') : '',
    f.guess?.length ? '짐작만: ' + f.guess.join('·') : '',
  ].filter(Boolean);
  return parts.length ? ' [' + parts.join(' / ') + ']' : '';
}

/** A merged fact is known by those who know all its parts; unspecified when any part does not say. */
function mergeKnownBy(sources) {
  if (!sources.length || !sources.every((f) => f.knownBy?.length)) return [];
  const first = sources[0].knownBy;
  return unique(first).filter((n) => sources.every((f) => f.knownBy.includes(n)));
}

// For consumers requesting explicit unknown names instead of the compact scope.
function unknownMarker(fact, present, { personas = [], covered = [], max = MARK_NAMES } = {}) {
  if (!fact || !Array.isArray(present) || !present.length) return '';
  const known = unique(fact.knownBy);
  const names = [];
  for (const n of unique(present)) {
    if (fact.guess?.includes(n) || covered.includes(n) || names.includes(n)) continue;
    if (fact.unaware?.includes(n) || (limited(fact) && !known.includes(n))) names.push(n);
  }
  if (!names.length) return '';
  const shown = names.slice(0, max).join('·');
  return names.length > max ? ` (${shown} 외 ${names.length - max}명은 모름)` : ` (${shown}는 모름)`;
}

module.exports = { limited, marks, MARK_NAMES, knowledgeOf, deriveKnownBy, syncKnownBy, reconcile, mergeKnownBy, unknownMarker };
