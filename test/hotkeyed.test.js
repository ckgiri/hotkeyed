import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hotkeyed } from '../dist/index.js';
import { keyboard } from './events.js';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Shortcuts that write their keys into `log`. */
function setup(shortcuts, options = {}) {
  const target = new EventTarget();
  const log = [];
  const entries = Array.isArray(shortcuts) ? shortcuts.map((keys) => [keys, {}]) : Object.entries(shortcuts);
  const bound = Object.fromEntries(entries.map(([keys, more]) => [keys, { run: () => log.push(keys), ...more }]));
  const keys = hotkeyed(bound, { target, mac: false, timeout: 40, ...options });
  return { keys, log, press: keyboard(target), target };
}

const input = (type = 'text') => ({ path: [{ tagName: 'INPUT', type }] });
const node = (tagName, more = {}) => ({ path: [{ tagName, ...more }] });

test('runs a shortcut and stops the browser', () => {
  const { log, press } = setup(['mod+k']);
  assert.equal(press('ctrl', 'k', 'KeyK'), true);
  assert.equal(press('', 'k', 'KeyK'), false);
  assert.deepEqual(log, ['mod+k']);
});

test('accepts a function and gives it the event', () => {
  const target = new EventTarget();
  let seen;
  hotkeyed({ x: (event) => (seen = event) }, { target });
  keyboard(target)('', 'x', 'KeyX');
  assert.equal(seen.key, 'x');
});

test('sequences', async () => {
  const { log, press } = setup(['g i', 'g o', 'mod+k mod+s']);
  press('', 'g', 'KeyG');
  press('', 'i', 'KeyI');
  assert.deepEqual(log, ['g i']);
  assert.equal(press('ctrl', 'k', 'KeyK'), true, 'the browser must not see Ctrl+K');
  press('ctrl', 'Control', 'ControlLeft');
  assert.equal(press('ctrl', 's', 'KeyS'), true);
  assert.deepEqual(log, ['g i', 'mod+k mod+s']);
  press('', 'g', 'KeyG');
  await wait(80);
  press('', 'i', 'KeyI');
  assert.equal(log.length, 2, 'too late');
  press('', 'g', 'KeyG');
  press('', 'g', 'KeyG');
  press('', 'o', 'KeyO');
  assert.equal(log.at(-1), 'g o', 'a wrong key can start a new sequence');
});

test('a shortcut that is the start of a longer one waits', async () => {
  const { log, press } = setup(['g', 'g i', 'x']);
  press('', 'g', 'KeyG');
  assert.deepEqual(log, []);
  await wait(80);
  assert.deepEqual(log, ['g']);
  press('', 'g', 'KeyG');
  press('', 'i', 'KeyI');
  assert.deepEqual(log, ['g', 'g i']);
  press('', 'g', 'KeyG');
  press('', 'x', 'KeyX');
  assert.deepEqual(log, ['g', 'g i', 'g', 'x']);
});

test('text fields keep keys that type text', () => {
  const { log, press } = setup({
    k: {},
    'mod+k': {},
    esc: {},
    f2: {},
    'alt+k': {},
    j: { typing: true },
    'mod+z': { typing: false },
  });
  const fields = [
    input(),
    input('email'),
    node('TEXTAREA'),
    node('SELECT'),
    node('DIV', { isContentEditable: true }),
    node('DIV', { getAttribute: () => 'textbox' }),
  ];
  for (const field of fields) {
    log.length = 0;
    assert.equal(press('', 'k', 'KeyK', field), false);
    press('alt', 'k', 'KeyK', field);
    press('ctrl', 'z', 'KeyZ', field);
    assert.deepEqual(log, []);
    press('ctrl', 'k', 'KeyK', field);
    press('', 'Escape', 'Escape', field);
    press('', 'F2', 'F2', field);
    press('', 'j', 'KeyJ', field);
    assert.deepEqual(log, ['mod+k', 'esc', 'f2', 'j']);
  }
  log.length = 0;
  press('', 'k', 'KeyK', input('checkbox'));
  press('', 'k', 'KeyK', node('DIV'));
  press('ctrl', 'z', 'KeyZ', node('DIV'));
  assert.deepEqual(log, ['k', 'k', 'mod+z']);
});

test('buttons keep Enter and Space, sliders keep the arrow keys', () => {
  const { log, press } = setup({ enter: {}, space: { typing: false }, up: {}, 'mod+enter': {} });
  for (const field of [node('BUTTON'), node('A'), input('submit'), node('DIV', { getAttribute: () => 'button' })]) {
    press('', 'Enter', 'Enter', field);
    press('', ' ', 'Space', field);
  }
  press('', 'ArrowUp', 'ArrowUp', input('range'));
  assert.deepEqual(log, []);
  press('', 'ArrowUp', 'ArrowUp', node('BUTTON'));
  press('ctrl', 'Enter', 'Enter', node('BUTTON'));
  press('', 'Enter', 'Enter');
  assert.deepEqual(log, ['up', 'mod+enter', 'enter']);
});

test('a key that is held down', () => {
  const { log, press } = setup({ 'mod+s': {}, j: { repeat: true }, 'mod+k mod+s': {} });
  press('ctrl', 's', 'KeyS');
  assert.equal(press('ctrl', 's', 'KeyS', { repeat: true }), true, 'no save window of the browser');
  assert.deepEqual(log, ['mod+s']);
  press('', 'j', 'KeyJ');
  press('', 'j', 'KeyJ', { repeat: true });
  press('', 'j', 'KeyJ', { repeat: true });
  assert.deepEqual(log, ['mod+s', 'j', 'j', 'j']);
  assert.equal(press('', 'q', 'KeyQ', { repeat: true }), false);
  press('ctrl', 'k', 'KeyK');
  press('ctrl', 'k', 'KeyK', { repeat: true });
  press('ctrl', 's', 'KeyS');
  assert.equal(log.at(-1), 'mod+k mod+s');
});

test('ignores composing, autofill and keys that were used before', () => {
  const { log, press } = setup(['k']);
  press('', 'k', 'KeyK', { isComposing: true });
  press('', 'k', 'KeyK', { keyCode: 229 });
  press('', undefined);
  assert.deepEqual(log, []);
  const target = new EventTarget();
  target.addEventListener('keydown', (event) => event.preventDefault());
  hotkeyed({ k: () => log.push('k') }, { target });
  keyboard(target)('', 'k', 'KeyK');
  assert.deepEqual(log, []);
});

test('preventDefault: false and when', () => {
  let active = false;
  const { log, press } = setup({ a: { preventDefault: false }, b: { when: () => active } });
  assert.equal(press('', 'a', 'KeyA'), false);
  assert.equal(press('', 'b', 'KeyB'), false);
  active = true;
  assert.equal(press('', 'b', 'KeyB'), true);
  assert.deepEqual(log, ['a', 'b']);
});

test('added shortcuts win until they are removed', () => {
  const { keys, log, press } = setup({ esc: { label: 'Go back' } });
  const remove = keys.add({ Escape: { run: () => log.push('dialog'), label: 'Close dialog' } });
  press('', 'Escape', 'Escape');
  assert.deepEqual(keys.list(), [{ keys: 'Escape', label: 'Close dialog' }]);
  remove();
  press('', 'Escape', 'Escape');
  assert.deepEqual(log, ['dialog', 'esc']);
  assert.throws(() => keys.add({ 'ctlr+k': () => {} }), /ctlr/);
});

test('lists shortcuts with a label, in order', () => {
  const { keys } = setup({
    a: { label: 'A', group: 'G' },
    b: {},
    c: { label: 'C' },
    d: { label: 'D', when: () => false },
  });
  assert.deepEqual(keys.list(), [
    { keys: 'a', label: 'A', group: 'G' },
    { keys: 'c', label: 'C' },
  ]);
});

test('pause, resume and stop', async () => {
  const { keys, log, press } = setup(['a', 'g', 'g i']);
  press('', 'g', 'KeyG');
  keys.pause();
  assert.equal(keys.paused, true);
  assert.deepEqual(keys.list(), []);
  await wait(80);
  press('', 'a', 'KeyA');
  assert.deepEqual(log, []);
  keys.resume();
  press('', 'a', 'KeyA');
  keys.stop();
  press('', 'a', 'KeyA');
  assert.deepEqual(log, ['a']);
});

test('does nothing without a page', () => {
  const keys = hotkeyed({ 'mod+k': { run() {}, label: 'Search' } });
  assert.equal(keys.list().length, 1);
  keys.stop();
});
