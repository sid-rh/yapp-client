import { vi } from 'vitest';
import '@testing-library/jest-dom';

// Mock window object
Object.defineProperty(window, 'RTCPeerConnection', {
  writable: true,
  value: vi.fn()
});

// Mock console methods to reduce test noise
global.console = {
  ...console,
  log: vi.fn(),
  error: vi.fn(),
  warn: vi.fn(),
  info: vi.fn()
};