import { flushSync } from 'react-dom';

// Capture the outgoing sidebar or list before React removes it. The new
// state is interactive during the transition; no timers delay the action.
export function transitionPanel(change) {
  if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    change();
    return;
  }
  document.startViewTransition(() => flushSync(change));
}
