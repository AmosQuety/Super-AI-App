// When a new service worker installs, the page reloads to run the new code. Reloading at once would
// throw away whatever the person is doing, so it waits for a quiet moment.

export const IDLE_BEFORE_RELOAD_MS = 60_000;

interface TabState {
  hidden: boolean;
  idleMs: number;
  // True when a field the person typed in still holds something they have not sent.
  hasUnsentText: boolean;
}

export function shouldReloadForUpdate({ hidden, idleMs, hasUnsentText }: TabState): boolean {
  if (hasUnsentText) return false;
  return hidden || idleMs >= IDLE_BEFORE_RELOAD_MS;
}

export interface EditedField {
  isConnected: boolean;
  value?: string;
  textContent?: string | null;
}

// A draft is something the person typed and has not sent. Only fields they edited count: a page
// that pre-fills a field (the settings page shows the saved name) must not block an update for
// ever, and a field with no type attribute, a password field or a contenteditable box must not be
// missed. A field that has left the page (the person moved on) is not a draft.
export function hasUnsentText(editedFields: Iterable<EditedField>): boolean {
  for (const editedField of editedFields) {
    if (!editedField.isConnected) continue;
    const text = typeof editedField.value === 'string' ? editedField.value : editedField.textContent ?? '';
    if (text.trim().length > 0) return true;
  }
  return false;
}

const ACTIVITY_EVENTS = ['keydown', 'pointerdown', 'touchstart', 'wheel'] as const;

function isTextEntry(element: unknown): element is HTMLElement {
  if (!(element instanceof HTMLElement)) return false;
  return (
    element instanceof HTMLTextAreaElement ||
    element instanceof HTMLInputElement ||
    element.isContentEditable
  );
}

// Reloads the page at the first quiet moment: the tab is in the background or untouched for a
// minute, and none of the fields the person typed in holds an unsent draft. Checked every few
// seconds.
export function reloadWhenIdle(): void {
  let lastActivity = Date.now();
  const noteActivity = () => {
    lastActivity = Date.now();
  };
  ACTIVITY_EVENTS.forEach((name) => window.addEventListener(name, noteActivity, { passive: true }));

  // Fields the person typed in. composedPath()[0] is the real field even inside a shadow root.
  const edited = new Set<HTMLElement>();
  window.addEventListener(
    'input',
    (event) => {
      noteActivity();
      const target = event.composedPath()[0];
      if (isTextEntry(target)) edited.add(target);
    },
    { capture: true, passive: true }
  );

  const timer = window.setInterval(() => {
    edited.forEach((field) => {
      if (!field.isConnected) edited.delete(field);
    });
    const quiet = shouldReloadForUpdate({
      hidden: document.hidden,
      idleMs: Date.now() - lastActivity,
      hasUnsentText: hasUnsentText(edited),
    });
    if (quiet) {
      window.clearInterval(timer);
      window.location.reload();
    }
  }, 5_000);
}
