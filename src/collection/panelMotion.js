import { flushSync } from 'react-dom';

// Capture both collection widths around the React commit so opening and
// closing a sidebar resize the book in sync with the panel.
export function transitionPanel(change) {
  if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    change();
    return;
  }
  document.startViewTransition(() => flushSync(change));
}
