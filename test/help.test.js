import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Window } from 'happy-dom';

const window = new Window();
for (const name of ['document', 'getComputedStyle']) globalThis[name] = window[name];
const { hotkeyed } = await import('../dist/index.js');
const { openHelp } = await import('../dist/help.js');

const run = () => {};
test('shows the shortcuts and closes again', () => {
  const keys = hotkeyed(
    {
      'g i': { run, label: 'Inbox', group: 'Go to' },
      'mod+k': { run, label: 'Search' },
      '/': { run, label: 'Search' },
      b: { run, label: '<b>Bold</b>' },
      x: { run },
    },
    { mac: false },
  );
  const dialog = openHelp(keys, { mac: false });
  const rows = [...dialog.querySelectorAll('dl div')].map((row) => row.textContent);
  assert.deepEqual(rows, ['SearchCtrlK or /', '<b>Bold</b>B', 'InboxG then I']);
  assert.deepEqual(
    [...dialog.querySelectorAll('h2, h3')].map((node) => node.textContent),
    ['Keyboard shortcuts', 'Go to'],
  );
  assert.equal(dialog.querySelector('button').getAttribute('aria-label'), 'Close');
  assert.equal(keys.paused, true);
  assert.equal(openHelp(keys), dialog, 'opens only once');

  dialog.querySelector('button').click();
  assert.equal(keys.paused, false);
  assert.equal(window.document.body.children.length, 0);
  keys.stop();
});

test('texts can be translated, and a pause stays', () => {
  const keys = hotkeyed({ 'g i': { run, label: 'Posteingang' }, 'g p': { run, label: 'Posteingang' } });
  const dialog = openHelp(keys, { title: 'Tastenkürzel', close: 'Schließen', then: 'dann', or: 'oder', mac: false });
  assert.equal(dialog.querySelector('h2').textContent, 'Tastenkürzel');
  assert.equal(dialog.querySelector('dl div').textContent, 'PosteingangG dann I oder G dann P');
  keys.pause();
  dialog.close();
  keys.stop();
});

test('a click beside the window closes it', () => {
  const keys = hotkeyed({ a: { run, label: 'A' } });
  keys.pause();
  const dialog = openHelp(keys);
  dialog.getBoundingClientRect = () => ({ left: 10, right: 20, top: 10, bottom: 20 });
  const click = (x, y) => dialog.dispatchEvent(new window.MouseEvent('click', { clientX: x, clientY: y }));
  click(15, 15);
  assert.equal(dialog.open, true);
  click(5, 15);
  assert.equal(dialog.open, false);
  assert.equal(keys.paused, true, 'it was paused before');
  keys.stop();
});
