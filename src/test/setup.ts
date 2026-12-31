import '@testing-library/jest-dom/vitest';

// jsdom has no `matchMedia`. Derive `matches` from `window.innerWidth` so tests
// can drive responsive breakpoints by setting `window.innerWidth` before render.
// Only `(min-width: Npx)` / `(max-width: Npx)` queries are supported; anything
// else reports no match so an unsupported query fails loudly in tests. The shim
// never fires `change` events, so width changes after render are not observed.
if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
  window.matchMedia = (query: string): MediaQueryList => {
    const min = /\(min-width:\s*(\d+(?:\.\d+)?)px\)/.exec(query);
    const max = /\(max-width:\s*(\d+(?:\.\d+)?)px\)/.exec(query);
    const width = window.innerWidth;
    const matches =
      (min !== null || max !== null) &&
      (min ? width >= Number(min[1]) : true) &&
      (max ? width <= Number(max[1]) : true);
    return {
      matches,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    } as MediaQueryList;
  };
}

if (typeof HTMLDialogElement !== 'undefined') {
  const needsPolyfill = typeof HTMLDialogElement.prototype.showModal !== 'function';

  if (typeof HTMLDialogElement.prototype.showModal !== 'function') {
    HTMLDialogElement.prototype.showModal = function showModal() {
      this.setAttribute('open', '');
    };
  }

  if (typeof HTMLDialogElement.prototype.close !== 'function') {
    HTMLDialogElement.prototype.close = function close() {
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
  }

  // jsdom implements no top layer, so pressing Escape on an open modal dialog
  // does nothing. Mirror the spec (keydown Escape → cancelable `cancel` event →
  // if not prevented, `close()`) so tests can drive a real keypress via
  // `userEvent` instead of dispatching a fake `close` event. Only bridge when we
  // polyfilled the element; a native implementation handles this itself.
  if (needsPolyfill) {
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      const openDialogs = document.querySelectorAll('dialog[open]');
      const topmost = openDialogs[openDialogs.length - 1] as HTMLDialogElement | undefined;
      if (!topmost) return;
      const notPrevented = topmost.dispatchEvent(new Event('cancel', { cancelable: true }));
      if (notPrevented) topmost.close();
    });
  }
}
