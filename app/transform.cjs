function splitFraction(text) {
  const stack = [], slashes = [];
  const pairs = { ')':'(', ']':'[', '}':'{' };
  for (let i=0; i<text.length; i++) {
    if (text[i] === '\\') { i++; continue; }
    if ('([{'.includes(text[i])) stack.push(text[i]);
    else if (')]}'.includes(text[i])) { if (stack.pop() !== pairs[text[i]]) throw new Error('The highlighted expression has unmatched brackets.'); }
    else if (text[i] === '/' && stack.length === 0) slashes.push(i);
  }
  if (stack.length) throw new Error('The highlighted expression has unmatched brackets.');
  if (slashes.length > 1) throw new Error('For fractions, highlight one numerator/denominator pair. Use parentheses around nested divisions.');
  if (!slashes.length) return [text, ''];
  const numerator = text.slice(0, slashes[0]).trim(), denominator = text.slice(slashes[0]+1).trim();
  if (!numerator || !denominator) throw new Error('Add text on both sides of the fraction slash.');
  return [stripOuterParens(numerator), stripOuterParens(denominator)];
}
function stripOuterParens(text) {
  if (!text.startsWith('(') || !text.endsWith(')')) return text;
  let depth = 0;
  for (let i=0; i<text.length; i++) {
    if (text[i] === '\\') { i++; continue; }
    if (text[i] === '(') depth++;
    if (text[i] === ')') depth--;
    if (depth === 0 && i < text.length-1) return text;
  }
  return text.slice(1,-1).trim();
}
function canApply(command) {
  return command.includes('{}') || /^\\(?:sin|cos|tan|cot|sec|csc|arcsin|arccos|arctan)(?:\^\{-1\})?$/.test(command) || /^\\(?:int|iint|sum)(?:$|_)/.test(command) || command === '^{2}';
}
function applyFunction(command, selection) {
  if (!canApply(command)) return command;
  let text = selection.trim();
  if (!text) throw new Error('No highlighted text was captured. Highlight text and reopen the panel, or turn off Apply to highlighted text.');
  if (text.length > 20000) throw new Error('Highlight a shorter expression (under 20,000 characters).');
  let left='', right='';
  for (const [a,b] of [['$$','$$'], ['\\(','\\)'], ['\\[','\\]'], ['$','$']]) {
    if (text.startsWith(a) && text.endsWith(b) && text.length > a.length+b.length) { left=a; right=b; text=text.slice(a.length,-b.length).trim(); break; }
  }
  const base = /^(?:[a-zA-Z0-9]|\\[a-zA-Z]+)$/.test(text) ? text : `\\left(${text}\\right)`;
  let result;
  if (command === '^{2}') result = `${base}^2`;
  else if (command === '^{}' || command === '_{}') result = base+command;
  else if (command === '\\frac{}{}') { const [a,b] = splitFraction(text); result = `\\frac{${a}}{${b}}`; }
  else if (command.includes('{}')) result = command.replace('{}', () => `{${text}}`);
  else if (/^\\(?:sin|cos|tan|cot|sec|csc|arcsin|arccos|arctan)/.test(command)) result = `${command}\\left(${text}\\right)`;
  else result = `${command} ${text}`;
  return left+result+right;
}
module.exports = { applyFunction, canApply };
