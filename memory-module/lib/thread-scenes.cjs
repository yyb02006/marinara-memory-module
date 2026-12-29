'use strict';
// Pure code shared by the server and the personal extension (see extension/build.py).
const ThreadScenes = (() => {
  const labels = { start:'시작', change:'바뀜', end:'끝남' };
  // A hand-created item has an explicitly empty opening pointer. Its first later
  // citation is a change, even if that is the only message in the evidence list.
  const origin = t => t.openedAt?.number === null ? null : t.openedAt?.number ?? t.evidence?.[0]?.number;
  function index(scenes) {
    const byId = new Map(scenes.map(s => [s.id,s]));
    const order = new Map(scenes.map((s,i) => [s.id,i]));
    const numbers = new Map();
    const at = n => {
      if (!Number.isFinite(n) || n <= 0) return null;
      if (!numbers.has(n)) numbers.set(n,scenes.find(s => s.start <= n && n <= s.end)?.id || null);
      return numbers.get(n);
    };
    return {byId,order,at};
  }
  // Collapse repeated citations of one scene, including overlaps among evidence,
  // clues and the last update. Story order need not be the numeric order of IDs.
  function automatic(t, idx, raw = false) {
    const source = idx.at(origin(t));
    const start = raw || t.sceneId === undefined ? source : t.sceneId;
    const changes = new Set();
    const add = id => { if (id && id !== start && idx.byId.has(id)) changes.add(id); };
    for (const e of [...(t.evidence || []), ...(t.clues || [])]) {
      const id = idx.at(e.number);
      if (id !== source) add(id);
    }
    add(idx.byId.has(t.latest?.scene) ? t.latest.scene : idx.at(t.latest?.number));
    const closed = (t.closed?.evidence || []).map(e => idx.at(e.number)).filter(Boolean);
    const end = idx.at(t.closed?.at?.number) || closed.at(-1);
    for (const id of closed) add(id);
    changes.delete(end);
    const rows = [...changes].sort((a,b)=>idx.order.get(a)-idx.order.get(b)).map(sceneId=>({sceneId,role:'change'}));
    if (idx.byId.has(start)) rows.unshift({sceneId:start,role:'start'});
    if (end && end !== start) rows.push({sceneId:end,role:'end'});
    return rows;
  }
  function resolve(t, idx) {
    if (!Array.isArray(t.sceneLinks)) return automatic(t,idx);
    const rows = t.sceneLinks.filter(row => idx.byId.has(row.sceneId));
    const seen = new Set([...(t.hiddenSceneIds || []),...rows.map(row=>row.sceneId)]);
    const ending = rows.at(-1)?.role === 'end' ? rows.pop() : null;
    // New citations can extend a hand-edited history. Removed citations stay hidden.
    for (const row of automatic(t,idx,true)) {
      if (seen.has(row.sceneId) || row.role === 'start') continue;
      rows.push(ending && row.role === 'end' ? {...row,role:'change'} : row);
    }
    if (ending) rows.push(ending);
    return rows;
  }
  return {labels,origin,index,automatic,resolve};
})();
module.exports = ThreadScenes;
