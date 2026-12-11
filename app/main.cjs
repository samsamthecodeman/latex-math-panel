const { app, BrowserWindow, clipboard, globalShortcut, ipcMain, Menu, nativeImage, screen, shell, Tray, systemPreferences, safeStorage } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { loadSymbols } = require('./symbols.cjs');
const { NativeBridge } = require('./native.cjs');
const { checkForUpdates, releasePage } = require('./updates.cjs');
const { normalizeShortcut, shortcutLabel } = require('./shortcuts.cjs');
const { applyFunction } = require('./transform.cjs');
const { runEditorAction } = require('./editor-action.cjs');

const isMac = process.platform === 'darwin';
const defaultHotkey = isMac ? 'Command+Alt+M' : 'Control+Alt+M';
let hotkey = defaultHotkey;
let win, tray, helper, helperPath, symbolFile, settingsFile, symbols = [], target = null;
let quitting = false, opening = false, busy = false, tracking = false, pollTimer;
let settings = { autoPaste: true, launchAtLogin: false, checkUpdates: false, githubTokenEncrypted: '', hotkey:defaultHotkey, applySelection:false, theme:'modern' };
let selectedText = '';
let shortcutReady = false;
let updateState = { status:'off', message:'Online update checks are off.' }, updateTimer, updateAbort, updateSequence = 0;
const single = app.requestSingleInstanceLock();
if (!single) app.quit();
else {
  app.on('second-instance', () => { if (win) showPanel(); });
  app.on('activate', () => { if (win) showPanel(); });
  app.whenReady().then(start).catch(error => {
    require('electron').dialog.showErrorBox('LaTeX Math Panel', error.message);
    app.quit();
  });
}

function saveSettings() { fs.writeFileSync(settingsFile, JSON.stringify(settings, null, 2)); }
function readToken() {
  if (!settings.githubTokenEncrypted || !safeStorage.isEncryptionAvailable()) return '';
  try { return safeStorage.decryptString(Buffer.from(settings.githubTokenEncrypted, 'base64')); } catch { return ''; }
}
function updateMessage(value) { updateState = value; if (win && !win.isDestroyed()) win.webContents.send('update-state', value); }
async function checkUpdates() {
  const sequence = ++updateSequence;
  updateAbort?.abort(); const controller = new AbortController(); updateAbort = controller;
  if (!settings.checkUpdates) { updateMessage({ status:'off', message:'Online update checks are off.' }); return updateState; }
  updateMessage({ status:'checking', message:'Checking GitHub for updates…' });
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const result = await checkForUpdates({ enabled:settings.checkUpdates, token:readToken(), version:app.getVersion(), signal:controller.signal });
    if (sequence === updateSequence) updateMessage(result);
  } finally { clearTimeout(timeout); }
  return updateState;
}
function trusted(event) { return win && event.sender === win.webContents && event.senderFrame === win.webContents.mainFrame; }
function guard(event) { if (!trusted(event)) throw new Error('Untrusted panel request.'); }
async function captureTarget() {
  if (!helper || tracking || busy) return;
  tracking = true;
  try { const candidate = await helper.request('capture'); if (candidate) target = candidate; }
  catch { /* Copy mode remains available. */ }
  finally { tracking = false; }
}
function editorAction(action, destination) {
  return runEditorAction({ platform:process.platform, window:win, helper, action, target:destination,
    createForegroundHelper:() => new NativeBridge(helperPath, process.pid) });
}

async function showPanel(message = '') {
  if (!win || opening || busy) return;
  opening = true;
  try {
    if (!win.isVisible()) {
      // Wait for any pending capture before showing, so the helper sees the editor.
      if (tracking) await new Promise(resolve => setTimeout(resolve, 60));
      await captureTarget();
      selectedText = '';
      if (settings.applySelection && target) {
        try { selectedText = await editorAction('selection', target); }
        catch (error) { message = error.message; }
      }
      const point = screen.getCursorScreenPoint();
      const area = screen.getDisplayNearestPoint(point).workArea;
      const [width, height] = win.getSize();
      win.setPosition(Math.max(area.x, Math.min(point.x - width / 2, area.x + area.width - width)) | 0,
        Math.max(area.y, Math.min(point.y - 60, area.y + area.height - height)) | 0);
    }
    win.show(); win.focus();
    win.webContents.send('panel-open', { message, selection:selectedText });
  } finally { opening = false; }
}

function makeTray() {
  const data = fs.readFileSync(path.join(__dirname, isMac ? 'tray.png' : 'icon.png'));
  const icon = nativeImage.createFromBuffer(data).resize({ width: 20, height: 20 });
  if (isMac) icon.setTemplateImage(true);
  tray = new Tray(icon);
  tray.setToolTip('LaTeX Math Panel');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Open panel', click: () => showPanel() },
    { label: 'Edit symbols', click: async () => { const error = await shell.openPath(symbolFile); if (error) showPanel(error); } },
    { label: 'Reload symbols', click: () => { try { symbols = loadSymbols(symbolFile); win.webContents.send('symbols-reloaded', symbols); showPanel('Symbols reloaded.'); } catch (e) { showPanel(e.message); } } },
    { type: 'separator' },
    { label: 'Start at login', type: 'checkbox', checked: settings.launchAtLogin, click: item => {
      settings.launchAtLogin = item.checked;
      app.setLoginItemSettings({ openAtLogin: item.checked, args: ['--hidden'] }); saveSettings();
    } },
    ...(isMac ? [{ label: 'Enable automatic paste…', click: () => {
      if (!systemPreferences.isTrustedAccessibilityClient(true)) showPanel('Allow LaTeX Math Panel in System Settings → Privacy & Security → Accessibility, then restart the app.');
    } }] : []),
    { type: 'separator' }, { label: 'Quit', click: () => app.quit() }
  ]));
  tray.on('click', () => showPanel());
}

async function start() {
  app.setAppUserModelId('com.samsamthecodeman.latexmathpanel');
  symbolFile = path.join(app.getPath('userData'), 'symbols.tsv');
  settingsFile = path.join(app.getPath('userData'), 'settings.json');
  fs.mkdirSync(app.getPath('userData'), { recursive: true });
  if (!fs.existsSync(symbolFile)) fs.copyFileSync(path.join(app.getAppPath(), 'symbols.tsv'), symbolFile);
  try { settings = { ...settings, ...JSON.parse(fs.readFileSync(settingsFile, 'utf8')) }; } catch { /* First run. */ }
  if (!['modern','ti84'].includes(settings.theme)) settings.theme = 'modern';
  try { hotkey = normalizeShortcut(settings.hotkey); } catch { hotkey = defaultHotkey; }
  let dataWarning = '';
  try { symbols = loadSymbols(symbolFile); }
  catch (e) { symbols = loadSymbols(path.join(app.getAppPath(), 'symbols.tsv')); dataWarning = `Your symbols file needs fixing: ${e.message} Showing defaults.`; }
  helperPath = path.join(app.isPackaged ? process.resourcesPath : app.getAppPath(), app.isPackaged ? 'native' : 'native-bin', isMac ? 'paste-helper' : 'paste-helper.exe');
  helper = new NativeBridge(helperPath, process.pid);
  await captureTarget();
  win = new BrowserWindow({
    width: 620, height: 660, minWidth: 470, minHeight: 440, show: false,
    title: 'LaTeX Math Panel', backgroundColor: '#f5f6fa', alwaysOnTop: true,
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  win.on('close', event => { if (!quitting) { event.preventDefault(); win.hide(); } });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', event => event.preventDefault());
  Menu.setApplicationMenu(isMac ? Menu.buildFromTemplate([
    { label: app.name, submenu: [{ role: 'about' }, { role: 'hide' }, { role: 'quit' }] },
    { label: 'Edit', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] }
  ]) : null);
  ipcMain.handle('get-state', event => { guard(event); return { version:app.getVersion(), theme:settings.theme, symbols, autoPaste: settings.autoPaste, shortcutReady, hotkey:shortcutLabel(hotkey), accelerator:hotkey, defaultAccelerator:defaultHotkey, isMac, checkUpdates:settings.checkUpdates, hasUpdateToken:Boolean(settings.githubTokenEncrypted), updateState, applySelection:settings.applySelection, selection:selectedText }; });
  ipcMain.handle('set-theme', (event, theme) => { guard(event); if (!['modern','ti84'].includes(theme)) throw new Error('Choose an available theme.'); settings.theme = theme; saveSettings(); return theme; });
  ipcMain.handle('set-selection-mode', (event, value) => { guard(event); settings.applySelection = value === true; selectedText = ''; saveSettings(); });
  ipcMain.handle('set-shortcut', (event, value) => {
    guard(event);
    const candidate = normalizeShortcut(value);
    if (candidate === hotkey && shortcutReady) return { accelerator:hotkey, label:shortcutLabel(hotkey) };
    let registered = false;
    try { registered = globalShortcut.register(candidate, () => showPanel()); } catch { /* Unsupported OS combination. */ }
    if (!registered) throw new Error('That shortcut is unavailable or already in use. Your previous shortcut is unchanged.');
    if (shortcutReady) globalShortcut.unregister(hotkey);
    hotkey = candidate; shortcutReady = true; settings.hotkey = hotkey; saveSettings();
    return { accelerator:hotkey, label:shortcutLabel(hotkey) };
  });
  ipcMain.handle('set-paste', (event, value) => { guard(event); settings.autoPaste = value === true; saveSettings(); });
  ipcMain.handle('set-update-checks', async (event, value) => { guard(event); settings.checkUpdates = value === true; saveSettings(); await checkUpdates(); return { hasToken:Boolean(readToken()), state:updateState }; });
  ipcMain.handle('check-updates', async event => { guard(event); return checkUpdates(); });
  ipcMain.handle('save-update-token', async (event, token) => {
    guard(event);
    if (typeof token !== 'string' || token.length > 1000) throw new Error('Invalid GitHub token.');
    if (token.trim() && !safeStorage.isEncryptionAvailable()) throw new Error('Secure credential storage is unavailable. Token was not saved.');
    settings.githubTokenEncrypted = token.trim() ? safeStorage.encryptString(token.trim()).toString('base64') : '';
    saveSettings(); return checkUpdates();
  });
  ipcMain.handle('open-releases', event => { guard(event); return shell.openExternal(releasePage); });
  ipcMain.handle('hide', event => { guard(event); if (!busy) win.hide(); });
  ipcMain.handle('choose', async (event, id) => {
    guard(event);
    if (busy) return { error: 'Please wait for the previous paste.' };
    const item = symbols.find(symbol => symbol.id === id);
    if (!item) throw new Error('Unknown symbol.');
    let output;
    try { output = settings.applySelection ? applyFunction(item.latex, selectedText) : item.latex; }
    catch (error) { return { error:error.message }; }
    clipboard.writeText(output);
    if (!settings.autoPaste) return { message: `Copied ${output}.` };
    if (!target) return { error: 'Copied. Focus your editor, reopen the panel with the shortcut, and try again.' };
    if (isMac && !systemPreferences.isTrustedAccessibilityClient(false)) return { error: 'Copied. Automatic paste needs Accessibility access. Enable it from the menu bar icon, or paste with ⌘V.' };
    busy = true;
    const destination = target;
    if (isMac) win.hide();
    try { await editorAction('paste', destination); if (!isMac) win.hide(); selectedText = ''; return { message: `Pasted ${output}.` }; }
    catch (e) {
      win.show(); win.focus();
      return { error: `${e.message} Command copied; paste manually.` };
    } finally { busy = false; }
  });
  shortcutReady = globalShortcut.register(hotkey, () => showPanel());
  makeTray();
  await win.loadFile(path.join(__dirname, 'index.html'));
  pollTimer = setInterval(() => { if (!win.isVisible() && !opening) captureTarget(); }, 300);
  if (!process.argv.includes('--hidden')) await showPanel(dataWarning);
  if (settings.checkUpdates) checkUpdates();
  updateTimer = setInterval(() => { if (settings.checkUpdates) checkUpdates(); }, 12 * 60 * 60 * 1000);
}

app.on('before-quit', () => { quitting = true; clearInterval(pollTimer); clearInterval(updateTimer); updateAbort?.abort(); globalShortcut.unregisterAll(); helper?.stop(); tray?.destroy(); });
app.on('window-all-closed', event => { /* Keep the tray app available. */ });
