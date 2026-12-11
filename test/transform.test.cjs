const test = require('node:test');
const assert = require('node:assert/strict');
const { applyFunction } = require('../app/transform.cjs');

test('squares highlighted atoms and groups compound expressions', () => {
  assert.equal(applyFunction('^{2}', 'x'), 'x^2');
  assert.equal(applyFunction('^{2}', 'x+1'), '\\left(x+1\\right)^2');
  assert.equal(applyFunction('^{2}', '\\theta'), '\\theta^2');
  assert.equal(applyFunction('^{}', 'x'), 'x^{}');
});
test('turns a highlighted slash expression into a fraction', () => {
  assert.equal(applyFunction('\\frac{}{}', '1/2'), '\\frac{1}{2}');
  assert.equal(applyFunction('\\frac{}{}', '(a+b)/(c+d)'), '\\frac{a+b}{c+d}');
  assert.equal(applyFunction('\\frac{}{}', 'a/(b/c)'), '\\frac{a}{b/c}');
  assert.equal(applyFunction('\\frac{}{}', 'x'), '\\frac{x}{}');
  assert.throws(() => applyFunction('\\frac{}{}','a/b/c'), /one numerator/);
  assert.throws(() => applyFunction('\\frac{}{}','(a/b'), /unmatched/);
  assert.throws(() => applyFunction('\\frac{}{}','a/'), /both sides/);
});
test('applies roots, trig functions, integrals, and sums', () => {
  assert.equal(applyFunction('\\sqrt{}', 'x+1'), '\\sqrt{x+1}');
  assert.equal(applyFunction('\\sqrt[n]{}', 'x'), '\\sqrt[n]{x}');
  assert.equal(applyFunction('\\sin', 'x'), '\\sin\\left(x\\right)');
  assert.equal(applyFunction('\\arcsin', 'x'), '\\arcsin\\left(x\\right)');
  assert.equal(applyFunction('\\sec^{-1}', 'x'), '\\sec^{-1}\\left(x\\right)');
  assert.equal(applyFunction('\\int_{a}^{b}', 'f(x)'), '\\int_{a}^{b} f(x)');
  assert.equal(applyFunction('\\sum_{i=1}^{n}', 'i'), '\\sum_{i=1}^{n} i');
});
test('preserves math delimiters and handles literal replacement characters', () => {
  assert.equal(applyFunction('^{2}', '$x$'), '$x^2$');
  assert.equal(applyFunction('\\sqrt{}', '\\(x\\)'), '\\(\\sqrt{x}\\)');
  assert.equal(applyFunction('\\sqrt{}', '$&'), '\\sqrt{$&}');
  assert.equal(applyFunction('\\pi', 'x'), '\\pi');
  assert.throws(() => applyFunction('^{2}', ''), /No highlighted text/);
});
