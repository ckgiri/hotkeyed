/** One key press of a shortcut, such as mod+shift+k. */
export interface Press {
  ctrl: boolean;
  alt: boolean;
  shift: boolean;
  meta: boolean;
  /** Lowercase `KeyboardEvent.key`, with `space` and `plus` spelled out. */
  key: string;
}

/** What is needed from a keyboard event. Kept, because sequences look back at earlier keys. */
export interface Stroke extends Press {
  /** The character of this key on a US keyboard, or an empty string. */
  us: string;
  /** Option on a Mac and AltGr elsewhere are used to type characters such as @. */
  mac: boolean;
}

export interface PlatformOptions {
  /** Use Mac keys and symbols. Found out from the browser when left out. */
  mac?: boolean;
}

const ALIASES: Readonly<Record<string, string>> = {
  esc: 'escape',
  return: 'enter',
  up: 'arrowup',
  down: 'arrowdown',
  left: 'arrowleft',
  right: 'arrowright',
  del: 'delete',
  ins: 'insert',
  ' ': 'space',
  '+': 'plus',
};

const NAMED = new Set(
  (
    'escape enter tab space plus backspace delete insert home end pageup pagedown arrowup arrowdown arrowleft ' +
    'arrowright contextmenu printscreen pause help'
  ).split(' '),
);

const MODIFIERS: Readonly<Record<string, 'ctrl' | 'alt' | 'shift' | 'meta' | 'mod'>> = {
  ctrl: 'ctrl',
  control: 'ctrl',
  alt: 'alt',
  option: 'alt',
  shift: 'shift',
  meta: 'meta',
  cmd: 'meta',
  command: 'meta',
  mod: 'mod',
};

export function isMac(options: PlatformOptions = {}): boolean {
  if (options.mac !== undefined) return options.mac;
  if (typeof navigator === 'undefined') return false;
  const { platform, userAgent } = navigator;
  return /mac|iphone|ipad|ipod/i.test(platform || userAgent);
}

/** Reads "mod+shift+k" or "g i". Throws on spelling mistakes, so that they are found early. */
export function parse(keys: string, mac: boolean): Press[] {
  const wrong = (why: string): Error => new Error(`hotkeyed: "${keys}" is not a shortcut: ${why}.`);
  const presses = keys.trim().split(/\s+/);
  if (presses[0] === '') throw wrong('it is empty');
  return presses.map((text) => {
    const press: Press = { ctrl: false, alt: false, shift: false, meta: false, key: '' };
    const names = text.toLowerCase().split('+');
    const last = names.pop()!;
    if (last === '') throw wrong('write the + key as "plus"');
    for (const name of names) {
      const modifier = Object.hasOwn(MODIFIERS, name) ? MODIFIERS[name]! : undefined;
      if (!modifier) throw wrong(`"${name}" is not ctrl, alt, shift, meta or mod`);
      press[modifier === 'mod' ? (mac ? 'meta' : 'ctrl') : modifier] = true;
    }
    if (Object.hasOwn(MODIFIERS, last)) throw wrong('a key is missing after the last modifier');
    press.key = Object.hasOwn(ALIASES, last) ? ALIASES[last]! : last;
    if ([...press.key].length > 1 && !NAMED.has(press.key) && !/^f([1-9]|1\d|2[0-4])$/.test(press.key)) {
      throw wrong(`"${last}" is not a known key`);
    }
    return press;
  });
}

const US_CODES: Readonly<Record<string, string>> = {
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  Backquote: '`',
  Comma: ',',
  Period: '.',
  Slash: '/',
};

const usKey = (code = ''): string => /^(?:Key|Digit)(.)$/.exec(code)?.[1]?.toLowerCase() ?? US_CODES[code] ?? '';

export function toStroke(event: KeyboardEvent, mac: boolean): Stroke {
  const lower = event.key.toLowerCase();
  // AltGr is reported as Ctrl+Alt on Windows. It only types a character there.
  const typing = !mac && event.getModifierState?.('AltGraph');
  return {
    ctrl: event.ctrlKey && !typing,
    alt: event.altKey && !typing,
    shift: event.shiftKey,
    meta: event.metaKey,
    key: ALIASES[lower] ?? lower,
    us: usKey(event.code),
    mac,
  };
}

const isLetter = (key: string): boolean => /^\p{L}$/u.test(key);
const isSymbol = (key: string): boolean => key === 'plus' || (/^.$/u.test(key) && !isLetter(key));

/**
 * Compares a key press with a shortcut.
 *
 * The typed character decides first, so that shortcuts follow the letters printed on the keys. The place of the key
 * only decides when the character cannot be a Latin shortcut: on a Russian or Greek layout, or with Alt held down.
 */
export function matches(press: Press, stroke: Stroke): boolean {
  if (press.ctrl !== stroke.ctrl || press.meta !== stroke.meta) return false;
  const { key, us } = stroke;

  if (key === press.key && isSymbol(key)) {
    // Which characters need Shift (or Option on a Mac) differs by layout, so only a written modifier counts.
    if ((!press.shift || stroke.shift) && (press.alt === stroke.alt || (stroke.mac && !press.alt))) return true;
  }
  if (press.alt !== stroke.alt || press.shift !== stroke.shift) return false;
  if (key === press.key) return true;
  if (us === '' || us !== press.key) return false;

  if (press.alt) return key === 'dead' || !/^[a-z]$/.test(key);
  if (isLetter(key) && !/^\p{Script=Latin}$/u.test(key)) return true;
  if (/^[a-z]$/.test(us)) return isLetter(key) && !/^[a-z]$/.test(key);
  // Shift+1 is ! on a US keyboard. Ctrl+1 is Ctrl+& on a French one.
  return isSymbol(key) || isLetter(key) ? press.shift || (/^\d$/.test(us) && (press.ctrl || press.meta)) : false;
}

const PRETTY: Readonly<Record<string, string>> = {
  escape: 'Esc',
  arrowup: '↑',
  arrowdown: '↓',
  arrowleft: '←',
  arrowright: '→',
  pageup: 'Page Up',
  pagedown: 'Page Down',
  contextmenu: 'Menu',
  printscreen: 'Print Screen',
  plus: '+',
};

const PRETTY_MAC: Readonly<Record<string, string>> = {
  enter: '↩',
  tab: '⇥',
  backspace: '⌫',
  delete: '⌦',
};

function names(press: Press, mac: boolean): string[] {
  const { key } = press;
  const pretty = (mac ? PRETTY_MAC[key] : undefined) ?? PRETTY[key] ?? key[0]!.toUpperCase() + key.slice(1);
  const modifiers = mac
    ? [press.ctrl && '⌃', press.alt && '⌥', press.shift && '⇧', press.meta && '⌘']
    : [press.ctrl && 'Ctrl', press.alt && 'Alt', press.shift && 'Shift', press.meta && 'Win'];
  return [...modifiers.filter((name) => name !== false), pretty];
}

/** The names of the keys to show to users: one list for each press, for example to put into `<kbd>` elements. */
export function keyNames(keys: string, options?: PlatformOptions): string[][] {
  const mac = isMac(options);
  return parse(keys, mac).map((press) => names(press, mac));
}

/** Writes a shortcut for users: "Ctrl+K", "⌘K" on a Mac, "G I" for a sequence. */
export function format(keys: string, options?: PlatformOptions): string {
  const mac = isMac(options);
  return keyNames(keys, { mac })
    .map((list) => list.join(mac ? '' : '+'))
    .join(' ');
}

const ARIA: Readonly<Record<string, string>> = { space: 'Space', plus: 'Plus' };
const EVENT_KEYS = [
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'PageUp',
  'PageDown',
  'ContextMenu',
  'PrintScreen',
];

/** The value for the `aria-keyshortcuts` attribute. Undefined for sequences, which the attribute cannot describe. */
export function ariaKeys(keys: string, options?: PlatformOptions): string | undefined {
  const [press, second] = parse(keys, isMac(options));
  if (!press || second) return undefined;
  const key =
    ARIA[press.key] ??
    EVENT_KEYS.find((name) => name.toLowerCase() === press.key) ??
    press.key[0]!.toUpperCase() + press.key.slice(1);
  return [press.ctrl && 'Control', press.alt && 'Alt', press.shift && 'Shift', press.meta && 'Meta', key]
    .filter(Boolean)
    .join('+');
}

/**
 * The shortcut for a key press, for a settings page where users choose their own keys.
 * Undefined while only modifiers are held down.
 */
export function fromEvent(event: KeyboardEvent, options?: PlatformOptions): string | undefined {
  if (!event.key) return undefined;
  const mac = isMac(options);
  const stroke = toStroke(event, mac);
  let { key } = stroke;
  const foreign = isLetter(key) && !/^[a-z]$/.test(key);
  if (stroke.us && (stroke.alt || key === 'dead' || (foreign && /^[a-z]$/.test(stroke.us)))) key = stroke.us;
  const symbol = isSymbol(key) && !stroke.alt;
  const text = [
    (mac ? stroke.meta : stroke.ctrl) && 'mod',
    mac && stroke.ctrl && 'ctrl',
    !mac && stroke.meta && 'meta',
    stroke.alt && 'alt',
    stroke.shift && !symbol && 'shift',
    key,
  ]
    .filter(Boolean)
    .join('+');
  try {
    parse(text, mac);
    return text;
  } catch {
    return undefined;
  }
}
