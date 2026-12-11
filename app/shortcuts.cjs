function normalizeShortcut(value, platform = process.platform) {
  if (typeof value !== 'string' || value.length > 100) throw new Error('Record a shortcut first.');
  const aliases = { ctrl:'Control', control:'Control', alt:'Alt', option:'Alt', shift:'Shift', cmd:'Command', command:'Command' };
  const tokens = value.split('+').map(token => token.trim());
  const key = tokens.pop();
  const modifiers = tokens.map(token => aliases[token.toLowerCase()]);
  if (!modifiers.length || modifiers.some(modifier => !modifier) || new Set(modifiers).size !== modifiers.length) throw new Error('Use Control, Alt/Option, or Command with a letter, number, function key, or Space.');
  if (!modifiers.some(modifier => modifier === 'Control' || modifier === 'Alt' || modifier === 'Command')) throw new Error('Include Control, Alt/Option, or Command.');
  if (platform !== 'darwin' && modifiers.includes('Command')) throw new Error('Use Control or Alt on Windows.');
  if (!/^(?:[a-z0-9]|F(?:[1-9]|1\d|2[0-4])|Space)$/i.test(key)) throw new Error('Choose a letter, number, F1–F24, or Space.');
  const ordered = ['Control','Command','Alt','Shift'].filter(modifier => modifiers.includes(modifier));
  return [...ordered, key.toLowerCase() === 'space' ? 'Space' : key.toUpperCase()].join('+');
}
function shortcutLabel(value, platform = process.platform) {
  return value.split('+').map(part => ({ Control:'Ctrl', Command:'⌘', Alt:platform === 'darwin' ? 'Option' : 'Alt' }[part] || part)).join(' + ');
}
module.exports = { normalizeShortcut, shortcutLabel };
