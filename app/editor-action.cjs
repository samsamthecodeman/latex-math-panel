// A Windows worker must be started while its parent owns the foreground window.
// Keeping the picker visible until the handoff also preserves that eligibility.
async function runEditorAction({ platform, window, helper, createForegroundHelper, action, target, wait = ms => new Promise(resolve => setTimeout(resolve, ms)) }) {
  if (platform !== 'win32') return helper.request(action, target);
  if (!window.isFocused()) {
    window.show(); window.focus();
    for (let i = 0; i < 25 && !window.isFocused(); i++) await wait(20);
  }
  if (!window.isFocused()) throw new Error('Click the math panel and choose the symbol again.');
  const worker = createForegroundHelper();
  try { return await worker.request(action, target); }
  finally { worker.stop(); }
}
module.exports = { runEditorAction };
