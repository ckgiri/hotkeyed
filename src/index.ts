import { isMac, matches, parse, toStroke, type PlatformOptions, type Press, type Stroke } from './keys.js';

export { ariaKeys, format, fromEvent, keyNames, type PlatformOptions } from './keys.js';

export type Run = (event: KeyboardEvent) => void;

export interface Shortcut {
  run: Run;
  /** What the shortcut does. Shortcuts without a label are left out of the help window. */
  label?: string;
  /** Heading in the help window. */
  group?: string;
  /** The shortcut only works while this returns true. */
  when?: () => boolean;
  /**
   * Whether the shortcut works while the user types in a field. When left out, it does if the key types no text:
   * with Ctrl or Command, for Escape, and for F1 to F24.
   */
  typing?: boolean;
  /** Run again and again while the key is held down. Default: false. */
  repeat?: boolean;
  /** Stops what the browser does with the key. Default: true. */
  preventDefault?: boolean;
}

export type Shortcuts = Readonly<Record<string, Run | Shortcut>>;

export interface Options extends PlatformOptions {
  /** Where to listen. Default: `document`. */
  target?: EventTarget;
  /** Milliseconds to wait for the next key of a sequence. Default: 1000. */
  timeout?: number;
}

export interface Listed {
  keys: string;
  label: string;
  group?: string;
}

export interface Hotkeys {
  /** Adds shortcuts, for example while a dialog is open. The newest one wins. Returns a function that removes them. */
  add(shortcuts: Shortcuts): () => void;
  /** The shortcuts that have a label and work right now. */
  list(): Listed[];
  /** Turns all shortcuts off until `resume`. */
  pause(): void;
  resume(): void;
  readonly paused: boolean;
  /** Stops listening for good. */
  stop(): void;
}

interface Binding extends Shortcut {
  keys: string;
  presses: Press[];
}

const NO_TEXT = /^(?:button|checkbox|color|file|image|radio|range|reset|submit)$/;

/** What the focused element does with keys itself: take text, react to Enter and Space, or react to arrows. */
function focusKind(event: Event): 'text' | 'button' | 'arrows' | undefined {
  // Inside a web component, event.target is the component. The path starts at the real field.
  const element = (event.composedPath()[0] ?? event.target) as Partial<HTMLInputElement> | null;
  const tag = element?.tagName?.toLowerCase();
  if (!element || !tag) return undefined;
  const type = element.type ?? '';
  const role = element.getAttribute?.('role') ?? '';
  if (tag === 'input' && (type === 'radio' || type === 'range')) return 'arrows';
  if (tag === 'input' && NO_TEXT.test(type)) return 'button';
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || element.isContentEditable) return 'text';
  if (/^(?:textbox|searchbox|combobox|spinbutton)$/.test(role)) return 'text';
  if (tag === 'button' || tag === 'summary' || tag === 'a' || /^(?:button|link|checkbox|switch)$/.test(role)) {
    return 'button';
  }
  return undefined;
}

function allowed(binding: Binding, kind: ReturnType<typeof focusKind>): boolean {
  if (kind === undefined) return true;
  if (kind === 'text' && binding.typing !== undefined) return binding.typing;
  return binding.presses.every(({ ctrl, meta, alt, key }) => {
    if (ctrl || meta || key === 'escape' || /^f\d+$/.test(key)) return true;
    if (kind === 'text') return false;
    if (alt) return true;
    return !(key === 'enter' || key === 'space' || (kind === 'arrows' && /^(?:arrow|home|end|page)/.test(key)));
  });
}

/**
 * Listens for keyboard shortcuts.
 *
 * Keys are written as "mod+k" (Command on a Mac, Ctrl elsewhere), "shift+enter", "?" or "g i" (one after the other).
 */
export function hotkeyed(shortcuts: Shortcuts = {}, options: Options = {}): Hotkeys {
  const mac = isMac(options);
  const timeout = options.timeout ?? 1000;
  // Without a page, for example during server rendering, there is nothing to listen to.
  const target = options.target ?? (typeof document === 'undefined' ? undefined : document);

  let bindings: Binding[] = [];
  let strokes: Stroke[] = [];
  let paused = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** A complete shortcut that is also the start of a longer one. It runs when the longer one does not follow. */
  let waiting: (() => void) | undefined;
  /** The key that was handled last, to deal with its repeats while it is held down. */
  let held: { code: string; key: string; prevent: boolean; binding: Binding | undefined } | undefined;

  const reset = (): void => {
    clearTimeout(timer);
    strokes = [];
    waiting = undefined;
  };

  const runWaiting = (): void => {
    const run = waiting;
    reset();
    run?.();
  };

  const isActive = (binding: Binding): boolean => !binding.when || binding.when();

  const onKeydown = (raw: Event): void => {
    const event = raw as KeyboardEvent;
    // Browsers send events without a key when they fill in a form, and events for text that is still being composed.
    if (paused || !event.key || event.isComposing || event.keyCode === 229) return;
    if (/^(?:Shift|Control|Alt|Meta|AltGraph|CapsLock|Fn|NumLock|OS)$/.test(event.key)) return;

    if (event.repeat) {
      if (held?.code !== event.code || held.key !== event.key) return;
      if (held.prevent) event.preventDefault();
      if (held.binding?.repeat && isActive(held.binding)) held.binding.run(event);
      return;
    }
    held = undefined;
    // Something closer to the focus has used this key.
    if (event.defaultPrevented) {
      reset();
      return;
    }

    const kind = focusKind(event);
    const usable = bindings.filter((binding) => allowed(binding, kind) && isActive(binding));
    strokes.push(toStroke(event, mac));

    while (strokes.length > 0) {
      const started = usable.filter(
        ({ presses }) =>
          presses.length >= strokes.length && strokes.every((stroke, at) => matches(presses[at]!, stroke)),
      );
      const longer = started.filter(({ presses }) => presses.length > strokes.length);
      const complete = started.findLast(({ presses }) => presses.length === strokes.length);

      if (started.length > 0) {
        const { ctrl, alt, meta } = strokes.at(-1)!;
        // In a sequence, Ctrl+K must not reach the browser, and a plain letter does no harm.
        const prevent = complete ? complete.preventDefault !== false : ctrl || alt || meta;
        held = { code: event.code, key: event.key, prevent, binding: longer.length > 0 ? undefined : complete };
        if (prevent) event.preventDefault();
        clearTimeout(timer);
        if (longer.length > 0) {
          waiting = complete && (() => complete.run(event));
          timer = setTimeout(runWaiting, timeout);
        } else {
          reset();
          complete!.run(event);
        }
        return;
      }

      // This key does not continue the sequence. It may start another one.
      if (waiting) {
        const last = strokes.at(-1)!;
        runWaiting();
        strokes = [last];
      } else {
        strokes.shift();
      }
    }
    clearTimeout(timer);
  };

  const hotkeys: Hotkeys = {
    add(more) {
      const added = Object.entries(more).map(([keys, value]): Binding => {
        const shortcut = typeof value === 'function' ? { run: value } : value;
        return { ...shortcut, keys, presses: parse(keys, mac) };
      });
      bindings = [...bindings, ...added];
      return () => {
        bindings = bindings.filter((binding) => !added.includes(binding));
        reset();
      };
    },
    list() {
      if (paused) return [];
      const seen = new Set<string>();
      const listed: Listed[] = [];
      for (const { keys, label, group, presses, ...rest } of bindings.toReversed()) {
        const id = JSON.stringify(presses);
        if (seen.has(id) || (rest.when && !rest.when())) continue;
        seen.add(id);
        if (label) listed.unshift(group === undefined ? { keys, label } : { keys, label, group });
      }
      return listed;
    },
    pause() {
      paused = true;
      reset();
    },
    resume() {
      paused = false;
    },
    get paused() {
      return paused;
    },
    stop() {
      reset();
      bindings = [];
      target?.removeEventListener('keydown', onKeydown);
    },
  };

  hotkeys.add(shortcuts);
  target?.addEventListener('keydown', onKeydown);
  return hotkeys;
}
