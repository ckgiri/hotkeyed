import type { Hotkeys, Listed } from './index.js';
import { isMac, keyNames, type PlatformOptions } from './keys.js';

export interface HelpOptions extends PlatformOptions {
  /** Default: "Keyboard shortcuts". */
  title?: string;
  /** Name of the close button for screen readers. Default: "Close". */
  close?: string;
  /** Word between the keys of a sequence. Default: "then". */
  then?: string;
  /** Word between two shortcuts that do the same. Default: "or". */
  or?: string;
}

const STYLE = `
dialog { box-sizing: border-box; width: min(40rem, calc(100vw - 2rem)); max-height: calc(100vh - 4rem); padding: 1.5rem;
  border: 1px solid var(--hotkeyed-border, light-dark(#d4d4d8, #3f3f46)); border-radius: 12px;
  color: var(--hotkeyed-text, light-dark(#18181b, #f4f4f5)); background: var(--hotkeyed-background, light-dark(#fff, #18181b));
  font: 15px/1.5 var(--hotkeyed-font, system-ui, sans-serif); }
dialog::backdrop { background: rgb(0 0 0 / 0.5); }
header { display: flex; justify-content: space-between; align-items: center; }
h2 { margin: 0; font-size: 1.2rem; }
h3 { margin: 1.25rem 0 0.25rem; font-size: 1rem; }
button { min-width: 2.25rem; min-height: 2.25rem; border: 0; border-radius: 8px; font: inherit; font-size: 1.25rem;
  color: inherit; background: none; cursor: pointer; }
button:hover { background: rgb(128 128 128 / 0.2); }
dl { margin: 0; }
dl div { display: flex; justify-content: space-between; gap: 1rem; padding: 0.4rem 0;
  border-bottom: 1px solid var(--hotkeyed-border, light-dark(#e4e4e7, #3f3f46)); }
dd { margin: 0; text-align: end; }
kbd { display: inline-block; min-width: 1.5em; padding: 0 0.4em; margin: 0 0.1em; box-sizing: border-box; text-align: center;
  border: 1px solid var(--hotkeyed-border, light-dark(#d4d4d8, #52525b)); border-radius: 5px; font: inherit; font-size: 0.9em; }
`;

const open = new WeakMap<Hotkeys, HTMLDialogElement>();

function element<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  ...children: (Node | string)[]
): HTMLElementTagNameMap[Tag] {
  const node = document.createElement(tag);
  node.append(...children);
  return node;
}

/** Same label in the same group: one line with several shortcuts. */
function lines(list: readonly Listed[]): Map<string, Map<string, string[]>> {
  const groups = new Map<string, Map<string, string[]>>();
  for (const { keys, label, group = '' } of list) {
    const labels = groups.get(group) ?? new Map<string, string[]>();
    groups.set(group, labels.set(label, [...(labels.get(label) ?? []), keys]));
  }
  return groups;
}

/**
 * Opens a window with all shortcuts that have a label. Escape, the close button or a click beside it closes it.
 * Other shortcuts are paused while it is open.
 */
export function openHelp(hotkeys: Hotkeys, options: HelpOptions = {}): HTMLDialogElement {
  const already = open.get(hotkeys);
  if (already) return already;
  const { title = 'Keyboard shortcuts', close = 'Close', then = 'then', or = 'or' } = options;
  const mac = isMac(options);

  const shortcut = (keys: string): (Node | string)[] =>
    keyNames(keys, { mac }).flatMap((names, at) => [
      ...(at > 0 ? [` ${then} `] : []),
      ...names.map((name) => element('kbd', name)),
    ]);

  const heading = element('h2', title);
  heading.id = 'title';
  const button = element('button', '×');
  button.type = 'button';
  button.setAttribute('aria-label', close);
  const dialog = element('dialog', element('header', heading, button));
  dialog.setAttribute('aria-labelledby', 'title');
  // Groups without a name come first, so that they do not look like a part of the group above.
  const groups = [...lines(hotkeys.list())].sort(([a], [b]) => Number(a !== '') - Number(b !== ''));
  for (const [group, labels] of groups) {
    if (group) dialog.append(element('h3', group));
    const rows = [...labels].map(([label, all]) =>
      element(
        'div',
        element('dt', label),
        element('dd', ...all.flatMap((keys, at) => [...(at > 0 ? [` ${or} `] : []), ...shortcut(keys)])),
      ),
    );
    dialog.append(element('dl', ...rows));
  }

  // The shadow root keeps the styles of the page and of this window apart.
  const host = element('div');
  const root = host.attachShadow({ mode: 'open' });
  root.append(element('style', STYLE), dialog);
  const scheme = getComputedStyle(document.documentElement).colorScheme;
  if (!scheme || scheme === 'normal') host.style.colorScheme = 'light';

  const wasPaused = hotkeys.paused;
  button.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    const inside =
      event.clientX >= box.left &&
      event.clientX <= box.right &&
      event.clientY >= box.top &&
      event.clientY <= box.bottom;
    if (!inside) dialog.close();
  });
  dialog.addEventListener('close', () => {
    host.remove();
    open.delete(hotkeys);
    if (!wasPaused) hotkeys.resume();
  });

  document.body.append(host);
  hotkeys.pause();
  open.set(hotkeys, dialog);
  dialog.showModal();
  return dialog;
}
