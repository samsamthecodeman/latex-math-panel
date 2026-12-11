const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeShortcut, shortcutLabel } = require('../app/shortcuts.cjs');

test('normalizes modifier aliases and order for stored shortcuts', () => {
  assert.equal(normalizeShortcut('Alt+Ctrl+k', 'win32'), 'Control+Alt+K');
  assert.equal(normalizeShortcut('Shift+Option+Command+F12', 'darwin'), 'Command+Alt+Shift+F12');
  assert.equal(normalizeShortcut('Ctrl+Space', 'win32'), 'Control+Space');
});
test('rejects unmodified, incomplete, duplicate, and invalid platform combinations', () => {
  for (const input of ['K', 'Shift+K', 'Ctrl+', 'Ctrl+Ctrl+K', 'Ctrl+Delete', 'Super+K', 'Command+K']) assert.throws(() => normalizeShortcut(input, 'win32'));
  assert.throws(() => normalizeShortcut(null, 'darwin'));
});
test('labels match the platform keys', () => {
  assert.equal(shortcutLabel('Control+Alt+M', 'win32'), 'Ctrl + Alt + M');
  assert.equal(shortcutLabel('Command+Alt+M', 'darwin'), '⌘ + Option + M');
});
