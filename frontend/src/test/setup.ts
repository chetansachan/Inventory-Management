import '@testing-library/jest-dom/vitest';

// jsdom does not implement scrolling; the router calls it during navigation.
window.scrollTo = (() => {}) as typeof window.scrollTo;

if (!window.matchMedia) {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
}
