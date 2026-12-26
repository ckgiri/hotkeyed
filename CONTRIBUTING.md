# Contributing to hotkeyed

Thanks for helping. Small, focused pull requests are the easiest to review.

## Good first contributions

- **A key that does not work on your keyboard.** Add the `key`, `code` and modifiers of the event to [test/keys.test.js](test/keys.test.js), then fix `matches`.

## Project layout

- `src/keys.ts`: reads and writes shortcuts, and compares them with key presses.
- `src/index.ts`: listens for keys, follows sequences and runs shortcuts.
- `src/help.ts`: the help window, a separate entry point.

The library has no side effects on import and must load without a page, for server rendering.

## Setup

```sh
git clone https://github.com/ckgiri/hotkeyed.git
cd hotkeyed
npm install
npm test
```

Node 22 or newer is recommended for development.

## Checks

`npm run check` runs lint, formatting, types, tests with coverage, and package checks. Run `npm run format` to fix formatting.

The tests send made-up events. After changes to key handling, also try a real browser.

## Releasing

1. Update the version in `package.json` and add a section to `CHANGELOG.md`.
2. Commit, then push a tag such as `v1.0.1`. The release workflow publishes to npm and creates the GitHub release.
