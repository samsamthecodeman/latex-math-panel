const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { parseSymbols, loadSymbols } = require('../app/symbols.cjs');

test('default symbols include pi, templates, and all requested trig functions', () => {
  const symbols = loadSymbols(path.join(__dirname, '../symbols.tsv'));
  const commands = new Set(symbols.map(symbol => symbol.latex));
  for (const command of ['\\pi', '\\theta', '^{}', '\\frac{}{}', '\\sqrt{}', '\\int', '\\sum', '\\sin', '\\cos', '\\tan', '\\cot', '\\sec', '\\csc', '\\arcsin', '\\arccos', '\\arctan', '\\cot^{-1}', '\\sec^{-1}', '\\csc^{-1}']) assert.ok(commands.has(command), command);
  assert.equal(new Set(symbols.map(symbol => symbol.id)).size, symbols.length);
});
test('custom files accept Unicode, Windows newlines, and a UTF-8 BOM', () => {
  assert.deepEqual(parseSymbols('\uFEFFName\tPreview\tLaTeX\r\nPi\tπ\t\\pi\r\n'), [{ id:0, name:'Pi', preview:'π', latex:'\\pi' }]);
});
test('malformed and empty symbol files produce helpful errors', () => {
  assert.throws(() => parseSymbols('wrong header'), /columns/);
  assert.throws(() => parseSymbols('Name\tPreview\tLaTeX\nPi\tπ'), /row 2/);
  assert.throws(() => parseSymbols('Name\tPreview\tLaTeX\n'), /at least one/);
});
