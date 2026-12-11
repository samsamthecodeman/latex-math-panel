const api = window.mathPanel;
const search = document.querySelector('#search');
const grid = document.querySelector('#symbols');
const status = document.querySelector('#status');
const paste = document.querySelector('#auto-paste');
const applySelection = document.querySelector('#apply-selection');
const settingsView = document.querySelector('#settings-view');
const pickerView = document.querySelector('#picker-view');
const settingsButton = document.querySelector('#open-settings');
function showSettings(open) {
  settingsView.hidden = !open; pickerView.hidden = open;
  settingsButton.setAttribute('aria-expanded', String(open));
  document.querySelector('#escape-hint').textContent = open ? 'Esc to return' : 'Esc to hide';
  if (open) document.querySelector('#back-to-symbols').focus(); else search.focus();
}
settingsButton.addEventListener('click', () => showSettings(settingsView.hidden));
document.querySelector('#back-to-symbols').addEventListener('click', () => showSettings(false));
function modeHint() { document.querySelector('#mode-hint').textContent = paste.checked ? 'Choose a symbol to paste' : 'Choose a symbol to copy'; }
function shortcutHealth(ready) {
  const health = document.querySelector('#shortcut-health');
  health.textContent = ready ? 'Your shortcut is active.' : 'Shortcut unavailable. Choose another combination, or quit the other app using it and restart this panel.';
  health.classList.toggle('error', !ready);
  document.querySelector('#settings-attention').hidden = ready;
}
function selectionPreview(text) { const preview = document.querySelector('#selection-preview'); preview.hidden = !text; preview.textContent = `Highlighted: ${text.slice(0,100).replace(/\s+/g,' ')}`; }
applySelection.addEventListener('change', async () => {
  try { await api.setSelectionMode(applySelection.checked); selectionPreview(''); message(applySelection.checked ? 'Highlight text in your editor, then reopen the panel with your shortcut.' : 'Buttons insert their usual commands.'); }
  catch (error) { message(error.message, true); }
});
let symbols = [], busy = false, currentTheme = 'modern';
const calculatorOrder = ['^{}','^{2}','_{}','\\sqrt{}','\\sqrt[n]{}','\\sin','\\cos','\\tan','\\theta','\\pi','\\arcsin','\\arccos','\\arctan','\\Theta','\\frac{}{}','\\cot','\\sec','\\csc','\\int','\\sum','\\cot^{-1}','\\sec^{-1}','\\csc^{-1}','\\int_{a}^{b}','\\sum_{i=1}^{n}','\\iint'];
function applyTheme(theme) {
  currentTheme = theme === 'ti84' ? 'ti84' : 'modern';
  document.documentElement.dataset.theme = currentTheme;
  document.querySelectorAll('input[name=theme]').forEach(input => { input.checked = input.value === currentTheme; });
  render();
}
document.querySelectorAll('input[name=theme]').forEach(input => input.addEventListener('change', async () => {
  if (!input.checked) return;
  try { const theme = await api.setTheme(input.value); applyTheme(theme); document.querySelector('#theme-status').textContent = theme === 'ti84' ? 'TI-84-inspired theme saved. Return to Symbols to try the keypad.' : 'Modern theme saved.'; }
  catch { applyTheme(currentTheme); document.querySelector('#theme-status').textContent = 'Could not save the theme. Please try again.'; }
}));
const updates = document.querySelector('#check-updates');
const accessDialog = document.querySelector('#access-dialog');
const tokenInput = document.querySelector('#github-token');
const shortcutDialog = document.querySelector('#shortcut-dialog');
const shortcutInput = document.querySelector('#shortcut-input');
const shortcutStatus = document.querySelector('#shortcut-status');
let currentShortcut = '', defaultShortcut = '', candidateShortcut = '', isMac = false, recording = false;
function describeShortcut(value) { return value.split('+').map(part => ({ Control:'Ctrl', Command:'⌘', Alt:isMac ? 'Option' : 'Alt' }[part] || part)).join(' + '); }
document.querySelector('#change-shortcut').addEventListener('click', () => {
  recording = false; candidateShortcut = currentShortcut; shortcutInput.value = describeShortcut(currentShortcut);
  shortcutStatus.textContent = 'Use the same combination in your Actions Ring bubble.'; shortcutDialog.showModal();
});
document.querySelector('#record-shortcut').addEventListener('click', () => { recording = true; shortcutInput.value = 'Press your combination…'; shortcutInput.focus(); });
shortcutInput.addEventListener('keydown', event => {
  if (!recording || event.key === 'Escape' || event.key === 'Tab') return;
  event.preventDefault(); event.stopPropagation();
  if (['Control','Alt','Shift','Meta'].includes(event.key)) return;
  const modifiers = [];
  if (event.ctrlKey) modifiers.push('Control');
  if (event.metaKey && isMac) modifiers.push('Command');
  if (event.altKey) modifiers.push('Alt');
  if (event.shiftKey) modifiers.push('Shift');
  let key = /^Key[A-Z]$/.test(event.code) ? event.code.slice(3) : /^Digit[0-9]$/.test(event.code) ? event.code.slice(5) : /^(F\d+|Space)$/.test(event.code) ? event.code : '';
  if (!key || !modifiers.some(modifier => modifier !== 'Shift')) { shortcutStatus.textContent = 'Include Ctrl, Alt/Option, or Command with a letter, number, function key, or Space.'; return; }
  candidateShortcut = [...modifiers, key].join('+'); shortcutInput.value = describeShortcut(candidateShortcut); recording = false;
  shortcutStatus.textContent = 'Ready to save. If it is already in use, your current shortcut stays active.';
});
document.querySelector('#reset-shortcut').addEventListener('click', () => { candidateShortcut = defaultShortcut; shortcutInput.value = describeShortcut(candidateShortcut); recording = false; });
document.querySelector('#cancel-shortcut').addEventListener('click', () => shortcutDialog.close());
document.querySelector('#save-shortcut').addEventListener('click', async () => {
  if (recording) { shortcutStatus.textContent = 'Press a complete combination first.'; return; }
  try {
    const result = await api.setShortcut(candidateShortcut); currentShortcut = result.accelerator;
    document.querySelector('#shortcut').textContent = result.label; shortcutDialog.close();
    shortcutHealth(true);
    message(`Shortcut saved: ${result.label}. Update your Actions Ring bubble to match.`);
  } catch (error) { shortcutStatus.textContent = error.message; }
});
function displayUpdates(state) {
  document.querySelector('#update-status').textContent = state.message;
  document.querySelector('#update-actions').hidden = !updates.checked;
  document.querySelector('#check-now').disabled = state.status === 'checking';
}
api.onUpdate(displayUpdates);
updates.addEventListener('change', async () => {
  try {
    const result = await api.setUpdateChecks(updates.checked); displayUpdates(result.state);
    if (updates.checked && !result.hasToken) { accessDialog.showModal(); tokenInput.focus(); }
  } catch (error) { message(error.message, true); }
});
document.querySelector('#update-access').addEventListener('click', () => { accessDialog.showModal(); tokenInput.focus(); });
document.querySelector('#check-now').addEventListener('click', async () => { try { displayUpdates(await api.checkUpdates()); } catch (error) { message(error.message, true); } });
document.querySelector('#open-release').addEventListener('click', () => api.openReleases());
document.querySelector('#cancel-token').addEventListener('click', () => { tokenInput.value = ''; accessDialog.close(); });
accessDialog.addEventListener('close', () => { tokenInput.value = ''; document.querySelector('#access-status').textContent = ''; });
document.querySelector('#save-token').addEventListener('click', async () => {
  if (!tokenInput.value.trim()) { document.querySelector('#access-status').textContent = 'Paste a token first.'; return; }
  const token = tokenInput.value; tokenInput.value = '';
  try { await api.saveUpdateToken(token); accessDialog.close(); }
  catch (error) { document.querySelector('#access-status').textContent = error.message; }
});
document.querySelector('#clear-token').addEventListener('click', async () => { try { await api.saveUpdateToken(''); tokenInput.value = ''; document.querySelector('#access-status').textContent = 'Saved token removed.'; } catch (error) { document.querySelector('#access-status').textContent = error.message; } });

function message(text, error = false) { status.textContent = text; status.classList.toggle('error', error); }
function render() {
  const query = search.value.trim().toLowerCase();
  grid.replaceChildren();
  const ordered = currentTheme === 'ti84' ? [...symbols].sort((a,b) => {
    const ai = calculatorOrder.indexOf(a.latex), bi = calculatorOrder.indexOf(b.latex);
    return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi);
  }) : symbols;
  for (const symbol of ordered.filter(item => `${item.name} ${item.preview} ${item.latex}`.toLowerCase().includes(query))) {
    const button = document.createElement('button');
    button.className = 'symbol'; button.type = 'button'; button.disabled = busy;
    button.setAttribute('aria-label', `${symbol.name}: ${symbol.latex}`);
    button.dataset.kind = /arcsin|arccos|arctan|\^\{-1\}/.test(symbol.latex) ? 'inverse' : /^\\(?:int|iint|sum)/.test(symbol.latex) ? 'operator' : symbol.latex.includes('{}') || symbol.latex === '^{2}' ? 'template' : 'symbol';
    for (const [name, text] of [['preview',symbol.preview], ['name',symbol.name], ['latex',symbol.latex]]) {
      const span = document.createElement('span'); span.className = name; span.textContent = text; button.append(span);
    }
    button.addEventListener('click', async () => {
      if (busy) return;
      busy = true; grid.querySelectorAll('button').forEach(button => { button.disabled = true; });
      try { const result = await api.choose(symbol.id); message(result.error || result.message, Boolean(result.error)); }
      catch (error) { message(error.message, true); }
      finally { busy = false; grid.querySelectorAll('button').forEach(button => { button.disabled = false; }); }
    });
    grid.append(button);
  }
  document.querySelector('#empty').hidden = grid.childElementCount > 0;
}
search.addEventListener('input', render);
paste.addEventListener('change', async () => { try { await api.setPaste(paste.checked); modeHint(); } catch (error) { message(error.message, true); } });
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !accessDialog.open && !shortcutDialog.open) { if (!settingsView.hidden) showSettings(false); else api.hide(); }
  if (event.key === 'Enter' && document.activeElement === search) grid.querySelector('button')?.click();
});
api.onOpen(state => { if (!accessDialog.open && !shortcutDialog.open) showSettings(false); search.value = ''; render(); if (settingsView.hidden) search.focus(); selectionPreview(state.selection); message(state.message || (state.selection ? 'Choose a function to replace the highlighted text.' : 'Choose a symbol. Empty braces are ready for your expression.')); });
api.onReload(items => { symbols = items; render(); });
api.state().then(state => {
  symbols = state.symbols; paste.checked = state.autoPaste;
  applyTheme(state.theme); modeHint(); shortcutHealth(state.shortcutReady);
  document.querySelector('#app-version').textContent = state.version ? `v${state.version}` : '';
  applySelection.checked = state.applySelection; selectionPreview(state.selection);
  currentShortcut = state.accelerator; defaultShortcut = state.defaultAccelerator; isMac = state.isMac;
  updates.checked = state.checkUpdates; displayUpdates(state.updateState);
  document.querySelector('#shortcut').textContent = state.hotkey;
  render(); search.focus();
  message('Choose a symbol. Commands paste as plain LaTeX.');
}).catch(error => message(error.message, true));
