const test = require('node:test');
const assert = require('node:assert/strict');
const { runEditorAction } = require('../app/editor-action.cjs');

test('Windows starts the action worker while the panel is focused and visible', async () => {
  const events = [], target = { hwnd:'123',pid:456 };
  const window = { isFocused:()=>true, hide:()=>{throw new Error('Panel was hidden before handoff');} };
  const result = await runEditorAction({ platform:'win32', window, target, action:'paste', helper:{request:()=>{throw new Error('Background worker must not paste');}}, createForegroundHelper:()=>{
    assert.equal(window.isFocused(),true); events.push('start');
    return {request:async(action, destination)=>{assert.equal(action,'paste');assert.equal(destination,target);events.push('paste');return true;}, stop:()=>events.push('stop')};
  } });
  assert.equal(result,true); assert.deepEqual(events,['start','paste','stop']);
});
test('Windows waits for the panel to gain focus before spawning', async () => {
  let focused=false, requests=0;
  const result = await runEditorAction({ platform:'win32', window:{isFocused:()=>focused,show:()=>{},focus:()=>{}}, wait:async()=>{focused=true;}, action:'selection', target:{}, createForegroundHelper:()=>({request:async()=>{requests++;return 'x';},stop:()=>{}}) });
  assert.equal(result,'x'); assert.equal(requests,1);
});
test('Windows does not start a worker if another application keeps focus', async () => {
  await assert.rejects(runEditorAction({platform:'win32',window:{isFocused:()=>false,show:()=>{},focus:()=>{}},wait:async()=>{},createForegroundHelper:()=>{throw new Error('Must not start');}}),/Click the math panel/);
});
test('Windows cleans up a failed worker', async () => {
  let stopped=false;
  await assert.rejects(runEditorAction({platform:'win32',window:{isFocused:()=>true},createForegroundHelper:()=>({request:async()=>{throw new Error('Target closed');},stop:()=>{stopped=true;}})}),/Target closed/);
  assert.equal(stopped,true);
});
test('macOS retains its existing helper path', async () => {
  const target={pid:123};
  assert.equal(await runEditorAction({platform:'darwin',target,action:'paste',helper:{request:async(action,destination)=>{assert.equal(action,'paste');assert.equal(destination,target);return true;}},createForegroundHelper:()=>{throw new Error('Unexpected worker');}}),true);
});
