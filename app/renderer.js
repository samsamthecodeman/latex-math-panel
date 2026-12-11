const api = window.mathPanel;
const search = document.querySelector('#search');
const grid = document.querySelector('#symbols');
const status = document.querySelector('#status');
const paste = document.querySelector('#auto-paste');
let symbols = [], busy = false;
const updates = document.querySelector('#check-updates');
const accessDialog = document.querySelector('#access-dialog');
const tokenInput = document.querySelector('#github-token');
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
  for (const symbol of symbols.filter(item => `${item.name} ${item.preview} ${item.latex}`.toLowerCase().includes(query))) {
    const button = document.createElement('button');
    button.className = 'symbol'; button.type = 'button'; button.disabled = busy;
    button.setAttribute('aria-label', `${symbol.name}: ${symbol.latex}`);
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
paste.addEventListener('change', async () => { try { await api.setPaste(paste.checked); } catch (error) { message(error.message, true); } });
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !accessDialog.open) api.hide();
  if (event.key === 'Enter' && document.activeElement === search) grid.querySelector('button')?.click();
});
api.onOpen(text => { search.value = ''; render(); search.focus(); message(text || 'Choose a symbol. Empty braces are ready for your expression.'); });
api.onReload(items => { symbols = items; render(); });
api.state().then(state => {
  symbols = state.symbols; paste.checked = state.autoPaste;
  updates.checked = state.checkUpdates; displayUpdates(state.updateState);
  document.querySelector('#shortcut').textContent = state.hotkey;
  render(); search.focus();
  message(state.shortcutReady ? 'Choose a symbol. Commands paste as plain LaTeX.' : 'Shortcut in use. Quit the old panel, then restart this app.', !state.shortcutReady);
}).catch(error => message(error.message, true));
