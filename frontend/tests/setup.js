import "@testing-library/jest-dom/vitest";

// Recharts needs a measurable container; jsdom has none.
globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
