'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const src = readFileSync(join(__dirname,'../extension/runtime.js'),'utf8');
const dock = src.slice(src.indexOf('  const editorActions ='),src.indexOf('  function render() {'));

test('the save proxy covers explicit saves and leaves confirmations at the original controls', () => {
  const { editorActions, archiveActions } = vm.runInNewContext(dock + '\n({editorActions,archiveActions})');
  const archive = readFileSync(join(__dirname,'../extension/vendor/world-panel.js'),'utf8');
  for (const [html, actions] of [[src,editorActions],[archive,archiveActions]]) {
    for (const match of html.matchAll(/<button[^>]*data-act="([\w-]+)"[^>]*>[^<]*저장[^<]*<\/button>/g)) {
      if (match[1] !== 'back-save') assert.ok(actions[match[1]],match[1]);
    }
    for (const key of Object.keys(actions)) {
      assert.ok(html.includes('data-act="' + key + '"'),key);
      assert.doesNotMatch(key,/delete|restore|back-save|merge|^nameApply|^groupApply|^aliasApply/i);
    }
  }
  for (const key of ['saveScene','saveChapter','saveArc','saveFact','editThread','noteSave','editLine','trackerSave','addressSave','speechSave']) assert.ok(editorActions[key]);
  assert.ok(archiveActions.save);
});

test('keyboard and mouse select one row, redraw rebinds by id, folded and stale targets cannot submit', () => {
  const calls = [], events = {}, children = {span:{},b:{}};
  const button = {ownerDocument:{},querySelector:s=>children[s],setAttribute(){}};
  let rows = [];
  const content = {
    addEventListener(name,fn){events[name]=fn;},
    querySelectorAll(s){return s==='details[open]' ? rows.map(b=>b.row).filter(r=>r.open) : rows;},
    querySelector(){return null;},
    contains:b=>rows.includes(b),
  };
  function row(id, revision) {
    const row = {dataset:{tid:id},open:true,tagName:'DETAILS',classList:{add(){},remove(){}},
      closest(){return null;},contains:b=>b.row===row,querySelectorAll:()=>[]};
    return {row,dataset:{act:'editThread',id},textContent:'고친 내용 저장',
      closest:s=>s==='details[data-tid]' ? row : s.includes('details:not') && !row.open ? row : null,
      click:()=>calls.push([id,revision])};
  }
  const ctx = {room:'a',tab:'ledger',busy:false,root:{
    querySelector:s=>({'#floatingSave':button,'#content':content,'#worldMount':{hidden:true}})[s],
    addEventListener(){}
  }};
  const ui = vm.runInNewContext(dock+'\nsetupSaveDock()',ctx);
  const press = () => button.onclick({stopPropagation(){}});
  rows = [row('T1',1),row('T2',1)];
  ui.refresh();
  assert.ok(button.hidden);
  events.focusin({target:rows[1].row});
  events.click({target:rows[0].row});
  events.input({target:rows[1].row});
  assert.equal(button.title,'할 일 T2 저장 (Ctrl+S)');
  press();
  rows = [row('T2',2),row('T1',2)];
  ui.refresh();
  rows.forEach(b=>events.toggle({target:b.row}));
  ctx.busy=true; press();
  assert.equal(button.disabled,true);
  ctx.busy=false; press();
  rows[0].row.open=false;
  events.toggle({target:rows[0].row});
  assert.ok(button.hidden);
  press();
  events.click({target:rows[1].row});
  ctx.room='b'; ui.refresh();
  assert.ok(button.hidden);
  events.focusin({target:rows[1].row});
  rows=[]; press();
  assert.ok(button.hidden);
  assert.deepEqual(calls,[['T2',1],['T2',2]]);
});

test('Ctrl+S is exact, ignores IME commits and consumes repeats without submitting twice', () => {
  const isSaveKey = vm.runInNewContext(dock+'\nisSaveKey');
  function key(opts = {}) {
    const event = {
      key:'s', ctrlKey:true, preventDefault(){ this.defaultPrevented=true; },
      stopPropagation(){this.stopped=true;}, ...opts,
    };
    return [isSaveKey(event),!!event.stopped,!!event.defaultPrevented];
  }
  assert.deepEqual(key(),[true,true,true]);
  assert.deepEqual(key({key:'ㄴ',code:'KeyS'}),[true,true,true]);
  assert.deepEqual(key({repeat:true}),[false,true,true]);
  for (const opts of [{ctrlKey:false},{key:'Enter'},{shiftKey:true},{altKey:true},{metaKey:true},{isComposing:true},{keyCode:229}]) {
    assert.deepEqual(key(opts),[false,false,false]);
  }
  assert.deepEqual(key({defaultPrevented:true}),[false,false,true]);
});

test('a modal takes priority over the editor and unrelated, read-only and disabled controls cannot save', () => {
  let handler, dialog, saves=0;
  const submit = {click(){saves++;}};
  const field = {matches:()=>true};
  const ctx = {
    open:true,busy:false,
    root:{
      addEventListener(name,fn){if(name==='keydown') handler=fn;},
      querySelector(s){
        if(s==='#floatingSave') return {ownerDocument:{},querySelector(){}};
        if(s==='#content') return {addEventListener(){}};
        if(s==='.mm-dialog[open]') return dialog;
      }
    }
  };
  vm.runInNewContext(dock+'\nsetupSaveDock()',ctx);
  const press = target => handler({key:'s',ctrlKey:true,composedPath:()=>[target],preventDefault(){},stopPropagation(){}});
  press(field);
  dialog={contains:x=>x===field,querySelector:()=>submit};
  press({matches:()=>true});
  field.readOnly=true;press(field);
  field.readOnly=false;submit.disabled=true;press(field);
  submit.disabled=false;ctx.busy=true;press(field);
  ctx.busy=false;ctx.open=false;press(field);
  assert.equal(saves,0);
  ctx.open=true;press(field);
  assert.equal(saves,1);
});

test('a shelf selection focuses the newly rendered scene without scrolling and Ctrl+S saves that scene',()=>{
  const events={}, listeners={};
  const controls={span:{},b:{}};
  const button={ownerDocument:{},querySelector:s=>controls[s],setAttribute(){},click(){this.onclick({stopPropagation(){}});}};
  let focused, saved;
  const scene={dataset:{id:'S3'},classList:{add(){},remove(){}},focus(opts){assert.ok(opts.preventScroll);focused=this;},closest(){return null;},matches(){return false;}};
  const source={dataset:{act:'saveScene'},closest:s=>s==='#sceneEditor'?scene:null,click(){saved=scene.dataset.id;}};
  const content={addEventListener(name,fn){listeners[name]=fn;},contains:x=>x===source,
    querySelectorAll:s=>s==='details[open]'?[]:[source],querySelector(){return null;}};
  const root={addEventListener(name,fn){events[name]=fn;},querySelector:s=>({'#content':content,'#floatingSave':button,'#worldMount':{hidden:true}})[s]};
  const ui=vm.runInNewContext(dock+'\nsetupSaveDock()', {root,room:'chat',tab:'scenes',open:true,busy:false});
  events.click({target:{closest:()=>({dataset:{scene:'S3'}})}});
  ui.refresh();
  assert.equal(focused,scene);
  const press=target=>events.keydown({key:'s',ctrlKey:true,composedPath:()=>[target],preventDefault(){},stopPropagation(){}});
  press({matches:()=>true});
  assert.equal(saved,undefined);
  press(focused);
  assert.equal(saved,'S3');
  focused=null;
  listeners.click({type:'click',target:{parentElement:scene,closest:()=>null}});
  assert.equal(focused,scene);
});
