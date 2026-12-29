'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const src = require('node:fs').readFileSync(require('node:path').join(__dirname,'../extension/runtime.js'),'utf8').replace(/\r\n/g,'\n');
const section = (a,b) => src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));

test('the chapter and arc scrollers keep distinct offsets on a scene rerender, scoped to the room',()=>{
  const ctx = { room:'r1' };
  vm.runInNewContext(section('  function shelfPositions(', '  function render()'),ctx);
  const bar = (arc, left) => ({
    classList:{contains:()=>arc}, dataset:{room:'r1'}, scrollLeft:left,
    querySelector:()=>({ getAttribute:()=>arc?'A2':'C5',getBoundingClientRect:()=>({left:15,right:35}) }),
    getBoundingClientRect:()=>({left:0,right:300})
  });
  const mock = (...bars)=>({querySelectorAll:()=>bars});
  const pos = ctx.shelfPositions(mock(bar(true,196),bar(false,722)));
  const chapter = bar(false,0), arc = bar(true,0);
  ctx.restoreShelves(mock(chapter,arc),pos);
  assert.deepEqual([chapter.scrollLeft,arc.scrollLeft],[722,196]);
  ctx.room='r2';
  assert.equal(ctx.shelfPositions(mock(chapter,arc)).size,0);
});

test('automatic, explicit and detached origins agree on both screens without losing later evidence',()=>{
  const a={id:'S1',start:1,end:3}, b={id:'S2',start:4,end:6}, manual={id:'S9',start:0,end:0};
  const t={id:'T1',openedAt:{number:1},evidence:[{number:1},{number:2},{number:4}],latest:{number:5}};
  const ctx={ThreadScenes:require('../memory-module/lib/thread-scenes.cjs'),store:{scenes:[a,b,manual]},threadList:()=>[t]};
  vm.runInNewContext(section('  function sceneOf(', '  /** A small button') + section('  const originNumber =','  const notebookJobKey'),ctx);
  const verify=(ids)=>{
    assert.deepEqual(Array.from(ctx.threadLinks(t),x=>x.sc.id),ids);
    for(const sc of ctx.store.scenes) assert.equal(ctx.threadsIn(sc).length,ids.includes(sc.id)?1:0);
  };
  verify(['S1','S2']);
  t.sceneId='S9';verify(['S9','S2']);
  t.sceneId=null;verify(['S2']);
  delete t.sceneId;verify(['S1','S2']);
});
