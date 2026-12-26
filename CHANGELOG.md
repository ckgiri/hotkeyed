# Changelog

## 1.0.0 (2026-12-26)

First release.

- `hotkeyed({ 'mod+k': run })` listens for key combinations and for sequences such as `g i`.
- Works on every keyboard layout: Latin letters follow the printed keys, other alphabets use the place of the key.
- Text fields keep the keys that type text. Buttons keep Enter and Space.
- Shortcuts can be added, removed, paused, listed, and limited with `when`.
- `format`, `keyNames` and `ariaKeys` write shortcuts for people and for screen readers.
- `fromEvent` reads a shortcut from a key press, for settings pages.
- `hotkeyed/help` shows a window with all shortcuts.
