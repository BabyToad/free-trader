/**
 * UI Test Setup
 *
 * Configures testing-library/jest-dom matchers for UI component tests.
 * Only runs in jsdom environment (checks for window existence).
 */

import '@testing-library/jest-dom';

// Only set up browser mocks if we're in jsdom environment
if (typeof window !== 'undefined') {
  // Mock window.matchMedia for components that use media queries
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

// Mock ResizeObserver for PixiJS and other components
if (typeof global !== 'undefined' && typeof global.ResizeObserver === 'undefined') {
  global.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
