import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ariaKeys, format, fromEvent, keyNames } from '../dist/index.js';
import { isMac, matches, parse, toStroke } from '../dist/keys.js';
import { keydown } from './events.js';

const hit = (keys, event, mac = false) => matches(parse(keys, mac)[0], toStroke(event, mac));

test('reads shortcuts', () => {
  const none = { ctrl: false, alt: false, shift: false, meta: false };
  assert.deepEqual(parse('mod+K', false), [{ ...none, ctrl: true, key: 'k' }]);
  assert.deepEqual(parse('mod+K', true), [{ ...none, meta: true, key: 'k' }]);
  assert.deepEqual(
    parse(' g   Esc ', false).map((press) => press.key),
    ['g', 'escape'],
  );
  assert.deepEqual(parse('Control+Option+Shift+Cmd+plus', false), [
    { ctrl: true, alt: true, shift: true, meta: true, key: 'plus' },
  ]);
});

test('explains spelling mistakes', () => {
  for (const [keys, message] of [
    ['', /empty/],
    ['ctlr+k', /"ctlr" is not ctrl/],
    ['ctrl+', /"plus"/],
    ['ctrl++', /is not ctrl|"plus"/],
    ['ctrl+shift', /key is missing/],
    ['ctrl+entr', /"entr" is not a known key/],
    ['f25', /not a known key/],
    ['constructor+k', /is not ctrl/],
    ['constructor', /not a known key/],
  ]) {
    assert.throws(() => parse(keys, false), message, keys);
  }
});

test('letters: the typed letter decides, and modifiers must be the same', () => {
  assert.ok(hit('ctrl+k', keydown('ctrl', 'k', 'KeyK')));
  assert.ok(hit('ctrl+k', keydown('ctrl', 'K', 'KeyK')), 'Caps Lock');
  assert.ok(!hit('ctrl+k', keydown('ctrl shift', 'K', 'KeyK')));
  assert.ok(!hit('ctrl+k', keydown('', 'k', 'KeyK')));
  assert.ok(!hit('ctrl+k', keydown('ctrl meta', 'k', 'KeyK')));
  // Dvorak: the key that types K sits where V is on a US keyboard.
  assert.ok(hit('ctrl+k', keydown('ctrl', 'k', 'KeyV')));
  assert.ok(!hit('ctrl+v', keydown('ctrl', 'k', 'KeyV')));
  assert.ok(!hit('a', keydown('', 'q', 'KeyA')), 'AZERTY');
});

test('letters: other alphabets use the place of the key', () => {
  assert.ok(hit('ctrl+k', keydown('ctrl', 'л', 'KeyK')), 'Russian');
  assert.ok(hit('g', keydown('', 'γ', 'KeyG')), 'Greek');
  assert.ok(hit('[', keydown('', 'х', 'BracketLeft')), 'Russian [');
  assert.ok(hit('л', keydown('', 'л', 'KeyK')), 'the letter itself');
  assert.ok(!hit(';', keydown('', 'ö', 'Semicolon')), 'German');
  assert.ok(!hit('2', keydown('', 'é', 'Digit2')), 'French');
  assert.ok(hit('i', keydown('', 'ı', 'KeyI')), 'Turkish');
});

test('symbols work with and without Shift', () => {
  assert.ok(hit('?', keydown('shift', '?', 'Slash')), 'US');
  assert.ok(hit('?', keydown('shift', '?', 'Minus')), 'German');
  assert.ok(hit('shift+/', keydown('shift', '?', 'Slash')));
  assert.ok(!hit('/', keydown('shift', '?', 'Slash')));
  assert.ok(hit('/', keydown('shift', '/', 'Digit7')), 'German /');
  assert.ok(hit('ctrl+plus', keydown('ctrl shift', '+', 'Equal')));
  assert.ok(hit('shift+1', keydown('shift', '!', 'Digit1')));
  assert.ok(hit('ctrl+1', keydown('ctrl', '&', 'Digit1')), 'French');
  assert.ok(!hit('1', keydown('', '&', 'Digit1')), 'French without Ctrl');
  assert.ok(!hit('shift+?', keydown('', '?', 'KeyM')));
});

test('Option on a Mac and AltGr elsewhere', () => {
  assert.ok(hit('alt+k', keydown('alt', '˚', 'KeyK'), true));
  assert.ok(hit('alt+n', keydown('alt', 'Dead', 'KeyN'), true));
  assert.ok(hit('@', keydown('alt', '@', 'KeyL'), true), 'German Mac');
  assert.ok(!hit('l', keydown('alt', '@', 'KeyL'), true));
  assert.ok(hit('@', keydown('ctrl alt', '@', 'KeyQ', { altGraph: true })), 'German Windows');
  assert.ok(!hit('ctrl+alt+q', keydown('ctrl alt', '@', 'KeyQ', { altGraph: true })));
  assert.ok(hit('ctrl+alt+q', keydown('ctrl alt', 'q', 'KeyQ')));
});

test('named keys', () => {
  assert.ok(hit('space', keydown('', ' ', 'Space')));
  assert.ok(hit('up', keydown('', 'ArrowUp', 'ArrowUp')));
  assert.ok(hit('shift+enter', keydown('shift', 'Enter', 'Enter')));
  assert.ok(!hit('enter', keydown('shift', 'Enter', 'Enter')));
  assert.ok(hit('f5', keydown('', 'F5', 'F5')));
});

test('writes shortcuts for people', () => {
  assert.equal(format('mod+shift+k', { mac: false }), 'Ctrl+Shift+K');
  assert.equal(format('mod+shift+k', { mac: true }), '⇧⌘K');
  assert.equal(format('g i', { mac: false }), 'G I');
  assert.equal(format('ctrl+alt+plus', { mac: true }), '⌃⌥+');
  assert.equal(format('meta+esc', { mac: false }), 'Win+Esc');
  assert.deepEqual(keyNames('mod+enter pageup', { mac: true }), [['⌘', '↩'], ['Page Up']]);
});

test('writes the aria-keyshortcuts attribute', () => {
  assert.equal(ariaKeys('mod+k', { mac: true }), 'Meta+K');
  assert.equal(ariaKeys('ctrl+alt+shift+up', { mac: false }), 'Control+Alt+Shift+ArrowUp');
  assert.equal(ariaKeys('space'), 'Space');
  assert.equal(ariaKeys('g i'), undefined);
});

test('reads a shortcut from a key press', () => {
  const from = (event, mac = false) => fromEvent(event, { mac });
  assert.equal(from(keydown('ctrl shift', 'K', 'KeyK')), 'mod+shift+k');
  assert.equal(from(keydown('meta', 'k', 'KeyK'), true), 'mod+k');
  assert.equal(from(keydown('ctrl', 'k', 'KeyK'), true), 'ctrl+k');
  assert.equal(from(keydown('meta', 'k', 'KeyK')), 'meta+k');
  assert.equal(from(keydown('alt', '˚', 'KeyK'), true), 'alt+k');
  assert.equal(from(keydown('ctrl', 'л', 'KeyK')), 'mod+k');
  assert.equal(from(keydown('shift', '?', 'Slash')), '?');
  assert.equal(from(keydown('ctrl shift', '+', 'Equal')), 'mod+plus');
  assert.equal(from(keydown('shift', 'Tab', 'Tab')), 'shift+tab');
  assert.equal(from(keydown('ctrl', 'Control', 'ControlLeft')), undefined);
  assert.equal(from(keydown('', 'AudioVolumeUp')), undefined);
  assert.equal(from(keydown('', undefined)), undefined);
});

test('a shortcut read from a key press matches that key press', () => {
  const samples = [
    ['ctrl', 'k', 'KeyK'],
    ['ctrl', 'л', 'KeyK'],
    ['alt', '˚', 'KeyK'],
    ['alt', 'Dead', 'KeyN'],
    ['shift', '?', 'Slash'],
    ['shift', '!', 'Digit1'],
    ['', 'ö', 'Semicolon'],
    ['', 'é', 'Digit2'],
    ['', 'х', 'BracketLeft'],
    ['', '+', 'NumpadAdd'],
    ['alt', '@', 'KeyL'],
    ['alt shift', '¿', 'Slash'],
    ['ctrl', '&', 'Digit1'],
    ['meta', ' ', 'Space'],
  ];
  for (const mac of [true, false]) {
    for (const sample of samples) {
      const event = keydown(...sample);
      const keys = fromEvent(event, { mac });
      assert.ok(keys && hit(keys, event, mac), `${sample} ${mac} ${keys}`);
    }
  }
});

test('finds out the platform', () => {
  assert.equal(isMac({ mac: true }), true);
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const set = (value) => Object.defineProperty(globalThis, 'navigator', { value, configurable: true });
  set({ platform: 'MacIntel', userAgent: '' });
  assert.equal(isMac(), true);
  set({ platform: 'Win32', userAgent: '' });
  assert.equal(isMac(), false);
  set({ platform: '', userAgent: 'Mozilla/5.0 (iPhone)' });
  assert.equal(isMac(), true);
  set(undefined);
  assert.equal(isMac(), false);
  if (original) Object.defineProperty(globalThis, 'navigator', original);
});
