const MODIFIERS = { ctrl: 'ctrlKey', alt: 'altKey', shift: 'shiftKey', meta: 'metaKey' };

/** A keydown event as a browser sends it. `type('ctrl', 'k', 'KeyK')`: modifiers, then key, then code. */
export function keydown(modifiers, key, code = '', extra = {}) {
  const event = new Event('keydown', { cancelable: true, bubbles: true });
  const held = modifiers.split(' ').filter(Boolean);
  const { path, altGraph = false, ...rest } = extra;
  const values = { key, code, repeat: false, isComposing: false, keyCode: 0, ...rest };
  for (const [name, property] of Object.entries(MODIFIERS)) values[property] = held.includes(name);
  values.getModifierState = (name) => name === 'AltGraph' && altGraph;
  if (path) values.composedPath = () => path;
  for (const [name, value] of Object.entries(values)) Object.defineProperty(event, name, { value });
  return event;
}

/** Sends events to a target and tells whether the last one was stopped. */
export function keyboard(target) {
  return (modifiers, key, code, extra) => {
    const event = keydown(modifiers, key, code, extra);
    target.dispatchEvent(event);
    return event.defaultPrevented;
  };
}
