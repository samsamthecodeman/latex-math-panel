const fs = require('node:fs');

function parseSymbols(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  if (lines.shift() !== 'Name\tPreview\tLaTeX') throw new Error('Expected Name, Preview, and LaTeX columns separated by tabs.');
  const symbols = lines.filter(line => line.trim()).map((line, index) => {
    const fields = line.split('\t').map(field => field.trim());
    if (fields.length !== 3 || fields.some(field => !field)) throw new Error(`Invalid symbol on row ${index + 2}. Use three tab-separated values.`);
    return { id: index, name: fields[0], preview: fields[1], latex: fields[2] };
  });
  if (!symbols.length) throw new Error('Add at least one symbol.');
  return symbols;
}

function loadSymbols(file) { return parseSymbols(fs.readFileSync(file, 'utf8')); }
module.exports = { parseSymbols, loadSymbols };
