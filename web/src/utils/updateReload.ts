// When a new service worker installs, the page reloads to run the new code. Reloading at once would
// throw away whatever the person is doing, so it waits for a quiet moment.

export const IDLE_BEFORE_RELOAD_MS = 60_000;

interface TabState {
  hidden: boolean;
  idleMs: number;
  // True when a text box holds something the person has typed and not sent.
  hasUnsentText: boolean;
}

export function shouldReloadForUpdate({ hidden, idleMs, hasUnsentText }: TabState): boolean {
  if (hasUnsentText) return false;
  return hidden || idleMs >= IDLE_BEFORE_RELOAD_MS;
}

const ACTIVITY_EVENTS = ['keydown', 'pointerdown', 'touchstart', 'wheel', 'input'] as const;
const TEXT_BOXES = 'textarea, input[type="text"], input[type="search"], input[type="email"], input[type="url"], input[type="tel"], [contenteditable="true"]';

function hasUnsentText(doc: Document): boolean {
  return Array.from(doc.querySelectorAll<HTMLElement>(TEXT_BOXES)).some((box) => {
    const text = 'value' in box ? (box as HTMLInputElement).value : box.textContent;
    return Boolean(text && text.trim().length > 0);
  });
}

// Reloads the page at the first quiet moment: the tab is in the background or untouched for a
// minute, and no text box holds an unsent draft. Checked every few seconds.
export function reloadWhenIdle(): void {
  let lastActivity = Date.now();
  const noteActivity = () => {
    lastActivity = Date.now();
  };
  ACTIVITY_EVENTS.forEach((name) => window.addEventListener(name, noteActivity, { passive: true }));

  const timer = window.setInterval(() => {
    const quiet = shouldReloadForUpdate({
      hidden: document.hidden,
      idleMs: Date.now() - lastActivity,
      hasUnsentText: hasUnsentText(document),
    });
    if (quiet) {
      window.clearInterval(timer);
      window.location.reload();
    }
  }, 5_000);
}
