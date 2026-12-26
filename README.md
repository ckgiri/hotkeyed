<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/ckgiri/hotkeyed/main/assets/logo-dark.svg">
  <img src="https://raw.githubusercontent.com/ckgiri/hotkeyed/main/assets/logo.svg" alt="hotkeyed logo" width="96" height="96">
</picture>

# hotkeyed

### Keyboard shortcuts for web apps

Combinations, sequences, every keyboard layout, and a help window for your users.<br>
Zero dependencies, 3 kB.

[![npm version](https://img.shields.io/npm/v/hotkeyed?color=cb3837&logo=npm)](https://www.npmjs.com/package/hotkeyed)
[![CI](https://github.com/ckgiri/hotkeyed/actions/workflows/ci.yml/badge.svg)](https://github.com/ckgiri/hotkeyed/actions/workflows/ci.yml)
![Zero dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

[Quick start](#-quick-start) · [Help window](#-help-window) · [Options](#-options) · [Layouts](#-keyboard-layouts) · [Comparison](#-comparison) · [FAQ](#-faq)

</div>

---

## 🚀 Quick start

```sh
npm install hotkeyed
```

```js
import { hotkeyed } from 'hotkeyed';
import { openHelp } from 'hotkeyed/help';

const keys = hotkeyed({
  'mod+k': { run: openSearch, label: 'Search' },
  'g i': { run: goToInbox, label: 'Inbox', group: 'Go to' },
  '?': { run: () => openHelp(keys), label: 'Show shortcuts' },
  escape: closeMenu,
});
```

- `mod` is Command on a Mac and Ctrl elsewhere.
- A space separates the keys of a sequence: `g i` is G, then I.
- Modifiers are `mod`, `ctrl`, `alt`, `shift` and `meta`.
- Named keys are `enter`, `escape`, `space`, `tab`, `up`, `down`, `left`, `right`, `backspace`, `delete`, `insert`, `home`, `end`, `pageup`, `pagedown`, `plus`, and `f1` to `f24`.
- A spelling mistake such as `ctlr+k` throws an error that names the problem.

## 🪟 Help window

`openHelp(keys)` shows all shortcuts that have a label and work at the moment.

<img src="https://raw.githubusercontent.com/ckgiri/hotkeyed/main/assets/help.png" alt="Window titled Keyboard shortcuts, with shortcuts and their keys in two groups" width="640">

It is a real `<dialog>`: Escape closes it, and the focus returns to where it was. Other shortcuts are paused while it is open. Texts can be translated with `title`, `close`, `then` and `or`. Colors follow the `color-scheme` of your page, or these CSS variables: `--hotkeyed-text`, `--hotkeyed-background`, `--hotkeyed-border` and `--hotkeyed-font`.

To build your own window, use `keys.list()` with `keyNames('mod+k')`, which returns `[['Ctrl', 'K']]` or `[['⌘', 'K']]`.

## ⚙️ Options

Each shortcut is a function, or an object:

| Field            | Meaning                                                                                          |
| ---------------- | ------------------------------------------------------------------------------------------------ |
| `run`            | Function to call, with the event                                                                 |
| `label`, `group` | Text and heading in the help window                                                              |
| `when`           | Function. The shortcut only works while it returns `true`                                        |
| `typing`         | Whether it works in text fields. By default only with Ctrl or Command, for Escape, and F1 to F24 |
| `repeat`         | Run again while the key is held down (default: `false`)                                          |
| `preventDefault` | Stop what the browser does with the key (default: `true`)                                        |

`hotkeyed(shortcuts, options)` takes `target` (default: `document`), `timeout` for sequences (default: 1000 ms) and `mac`.

It returns:

| Method                | Meaning                                                                   |
| --------------------- | ------------------------------------------------------------------------- |
| `add(shortcuts)`      | Adds shortcuts, the newest one wins. Returns a function that removes them |
| `list()`              | The shortcuts with a label that work at the moment                        |
| `pause()`, `resume()` | Turns all shortcuts off and on. `paused` tells the state                  |
| `stop()`              | Stops listening                                                           |

### While a dialog is open

```js
const remove = keys.add({ escape: closeDialog });
// later
remove();
```

### React

```jsx
useEffect(() => keys.add({ 'mod+s': save }), [save]);
```

### Let users choose their keys

```js
input.addEventListener('keydown', (event) => {
  const shortcut = fromEvent(event); // 'mod+shift+k'
  if (!shortcut || shortcut === 'tab') return;
  event.preventDefault();
  input.value = format(shortcut); // 'Ctrl+Shift+K', or '⇧⌘K' on a Mac
});
```

`fromEvent`, `format`, `keyNames` and `ariaKeys` are exported by `hotkeyed`. `ariaKeys('mod+k')` writes the value for the `aria-keyshortcuts` attribute.

### Accessibility

Shortcuts of a single letter can disturb people who use speech input. [WCAG 2.1.4](https://www.w3.org/WAI/WCAG22/Understanding/character-key-shortcuts.html) asks for a way to turn them off or change them. `pause()` and `fromEvent` help with that.

## 🌍 Keyboard layouts

- Shortcuts follow the letters printed on the keys, so they work on AZERTY, QWERTZ and Dvorak.
- On Russian, Greek and other alphabets, the place of the key counts: `mod+k` works without changing the layout.
- `?` works wherever the layout has it, with or without Shift.
- Option on a Mac types characters such as `˚`, and `alt+k` still works. Characters typed with AltGr are not taken for Ctrl+Alt.
- Keys pressed while text is being composed, for example in Japanese, are left alone.

## 🔍 Comparison

Tested on 26 December 2026 with key events sent to Chrome. "Once" means that holding Ctrl+S runs the shortcut one time.

|                          | hotkeyed 1.0.0 | mousetrap 1.6.5 | hotkeys-js 4.1.5  | tinykeys 4.0.1 |
| ------------------------ | -------------- | --------------- | ----------------- | -------------- |
| Size with gzip           | 2.9 kB         | 2.7 kB          | 4.4 kB            | **1.0 kB**     |
| `ctrl+k`, Russian layout | ✅             | ✅              | ✅                | ❌             |
| `?`, German layout       | ✅             | ✅              | ❌ (as `shift+/`) | ✅             |
| `alt+k` with Mac Option  | ✅             | ✅              | ✅                | ❌             |
| Once while held down     | ✅             | ❌              | ❌                | ✅             |
| Help window              | ✅ (+2 kB)     | ❌              | ❌                | ❌             |

tinykeys is the better choice when size matters most. Its shortcuts can also name the place of a key, such as `KeyK`.

## ❓ FAQ

<details>
<summary><b>Can it replace every shortcut of the browser?</b></summary>

No. Browsers keep some for themselves, such as Ctrl+W, Ctrl+T and Ctrl+N.

</details>

<details>
<summary><b>What if one shortcut is the start of another?</b></summary>

With `g` and `g i`, pressing G waits for the next key. `g` runs after one second, or as soon as a key other than I is pressed.

</details>

<details>
<summary><b>Does it work with server rendering?</b></summary>

Yes. Without a page it does nothing. Keep in mind that `format` cannot know the user's platform on the server, so pass `{ mac }` or write the text in the browser.

</details>

<details>
<summary><b>Another script also handles the key. Who wins?</b></summary>

If something closer to the focus has called `event.preventDefault()`, hotkeyed leaves the key alone.

</details>

<details>
<summary><b>Which browsers does it support?</b></summary>

Chrome 110, Edge 110, Firefox 115, Safari 16 and newer. The colors of the help window need Chrome 123, Firefox 120 or Safari 17.5.

</details>

## 🤝 Contributing

Keys that do not work on your keyboard are the most useful reports. See [CONTRIBUTING.md](CONTRIBUTING.md).

## 💖 Sponsors

hotkeyed is free and MIT-licensed. If it helps you, please consider [sponsoring](https://github.com/sponsors/ckgiri).

## 📄 License

[MIT](LICENSE)
