import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import { useAppStore } from '@/store';
import { useVideoCallCleanup } from '@/hooks/useVideoCallCleanup';
import { VIDEO_CALL_EVENTS } from '@/utils/video-call-constants';

// Mock the socket context
const mockSocket = {
  emit: vi.fn(),
  on: vi.fn(),
  off: vi.fn(),
  disconnect: vi.fn()
};

vi.mock('@/context/SocketContext', () => ({
  useSocket: () => mockSocket
}));

// Mock the store
vi.mock('@/store', () => ({
  useAppStore: vi.fn()
}));

// Test component that uses the cleanup hook
const TestComponent = () => {
  useVideoCallCleanup();
  return <div data-testid="test-component">Test Component</div>;
};

describe('VideoCallCleanup', () => {
  let mockStoreState;
  let mockStoreActions;

  beforeEach(() => {
    mockStoreActions = {
      emergencyCleanup: vi.fn(),
      resetCallState: vi.fn(),
      endCall: vi.fn()
    };

    mockStoreState = {
      isInCall: false,
      currentCall: null,
      ...mockStoreActions
    };

    useAppStore.mockReturnValue(mockStoreState);
    
    // Clear all mocks
    vi.clearAllMocks();
    
    // Mock window.addEventListener and removeEventListener
    global.addEventListener = vi.fn();
    global.removeEventListener = vi.fn();
    
    // Mock document.addEventListener and removeEventListener
    global.document.addEventListener = vi.fn();
    global.document.removeEventListener = vi.fn();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  describe('Page refresh handling', () => {
    it('should add beforeunload event listener on mount', () => {
      render(<TestComponent />);
      
      expect(global.addEventListener).toHaveBeenCalledWith(
        'beforeunload',
        expect.any(Function)
      );
    });

    it('should remove beforeunload event listener on unmount', () => {
      const { unmount } = render(<TestComponent />);
      
      unmount();
      
      expect(global.removeEventListener).toHaveBeenCalledWith(
        'beforeunload',
        expect.any(Function)
      );
    });

    it('should handle beforeunload when in call', () => {
      mockStoreState.isInCall = true;
      mockStoreState.currentCall = {
        callId: 'test-call-123',
        remoteUserId: 'user-456'
      };

      render(<TestComponent />);

      // Get the beforeunload handler
      const beforeUnloadHandler = global.addEventListener.mock.calls.find(
        call => call[0] === 'beforeunload'
      )[1];

      const mockEvent = {
        preventDefault: vi.fn(),
        returnValue: ''
      };

      beforeUnloadHandler(mockEvent);

      expect(mockSocket.emit).toHaveBeenCalledWith(
        VIDEO_CALL_EVENTS.END_VIDEO_CALL,
        {
          callId: 'test-call-123',
          reason: 'page_refresh'
        }
      );
      expect(mockStoreActions.emergencyCleanup).toHaveBeenCalled();
      expect(mockEvent.preventDefault).toHaveBeenCalled();
    });

    it('should not handle beforeunload when not in call', () => {
      render(<TestComponent />);

      // Get the beforeunload handler
      const beforeUnloadHandler = global.addEventListener.mock.calls.find(
        call => call[0] === 'beforeunload'
      )[1];

      const mockEvent = {
        preventDefault: vi.fn(),
        returnValue: ''
      };

      beforeUnloadHandler(mockEvent);

      expect(mockSocket.emit).not.toHaveBeenCalled();
      expect(mockStoreActions.emergencyCleanup).not.toHaveBeenCalled();
      expect(mockEvent.preventDefault).not.toHaveBeenCalled();
    });
  });

  describe('Component unmount handling', () => {
    it('should cleanup call state on unmount when in call', () => {
      mockStoreState.isInCall = true;
      mockStoreState.currentCall = {
        callId: 'test-call-123',
        remoteUserId: 'user-456'
      };

      const { unmount } = render(<TestComponent />);
      
      unmount();

      expect(mockSocket.emit).toHaveBeenCalledWith(
        VIDEO_CALL_EVENTS.END_VIDEO_CALL,
        {
          callId: 'test-call-123',
          reason: 'component_unmount'
        }
      );
      expect(mockStoreActions.resetCallState).toHaveBeenCalled();
    });

    it('should not cleanup when not in call on unmount', () => {
      const { unmount } = render(<TestComponent />);
      
      unmount();

      expect(mockSocket.emit).not.toHaveBeenCalled();
      expect(mockStoreActions.resetCallState).not.toHaveBeenCalled();
    });
  });

  describe('Visibility change handling', () => {
    it('should add visibilitychange event listener', () => {
      render(<TestComponent />);
      
      expect(global.document.addEventListener).toHaveBeenCalledWith(
        'visibilitychange',
        expect.any(Function)
      );
    });

    it('should log when page becomes hidden during call', () => {
      mockStoreState.isInCall = true;
      mockStoreState.currentCall = {
        callId: 'test-call-123',
        remoteUserId: 'user-456'
      };

      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
      
      render(<TestComponent />);

      // Mock document.hidden
      Object.defineProperty(document, 'hidden', {
        writable: true,
        value: true
      });

      // Get the visibilitychange handler
      const visibilityHandler = global.document.addEventListener.mock.calls.find(
        call => call[0] === 'visibilitychange'
      )[1];

      visibilityHandler();

      expect(consoleSpy).toHaveBeenCalledWith(
        'Page hidden during video call - maintaining connection'
      );

      consoleSpy.mockRestore();
    });
  });

  describe('Manual cleanup', () => {
    it('should provide manual cleanup function', () => {
      let manualCleanup;
      
      const TestComponentWithCleanup = () => {
        const result = useVideoCallCleanup();
        manualCleanup = result.manualCleanup;
        return <div>Test</div>;
      };

      mockStoreState.isInCall = true;
      mockStoreState.currentCall = {
        callId: 'test-call-123',
        remoteUserId: 'user-456'
      };

      render(<TestComponentWithCleanup />);

      manualCleanup();

      expect(mockSocket.emit).toHaveBeenCalledWith(
        VIDEO_CALL_EVENTS.END_VIDEO_CALL,
        {
          callId: 'test-call-123',
          reason: 'manual_cleanup'
        }
      );
      expect(mockStoreActions.resetCallState).toHaveBeenCalled();
    });

    it('should prevent duplicate cleanup calls', () => {
      let manualCleanup;
      
      const TestComponentWithCleanup = () => {
        const result = useVideoCallCleanup();
        manualCleanup = result.manualCleanup;
        return <div>Test</div>;
      };

      mockStoreState.isInCall = true;
      mockStoreState.currentCall = {
        callId: 'test-call-123',
        remoteUserId: 'user-456'
      };

      render(<TestComponentWithCleanup />);

      // Call cleanup multiple times
      manualCleanup();
      manualCleanup();
      manualCleanup();

      // Should only be called once
      expect(mockSocket.emit).toHaveBeenCalledTimes(1);
      expect(mockStoreActions.resetCallState).toHaveBeenCalledTimes(1);
    });
  });

  describe('Error handling', () => {
    it('should handle socket emit errors gracefully', () => {
      mockSocket.emit.mockImplementation(() => {
        throw new Error('Socket error');
      });

      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      mockStoreState.isInCall = true;
      mockStoreState.currentCall = {
        callId: 'test-call-123',
        remoteUserId: 'user-456'
      };

      const { unmount } = render(<TestComponent />);
      
      unmount();

      expect(consoleSpy).toHaveBeenCalledWith(
        'Failed to notify other party of component unmount:',
        expect.any(Error)
      );
      expect(mockStoreActions.resetCallState).toHaveBeenCalled();

      consoleSpy.mockRestore();
    });

    it('should handle missing socket gracefully', () => {
      // Mock useSocket to return null
      vi.doMock('@/context/SocketContext', () => ({
        useSocket: () => null
      }));

      mockStoreState.isInCall = true;
      mockStoreState.currentCall = {
        callId: 'test-call-123',
        remoteUserId: 'user-456'
      };

      const { unmount } = render(<TestComponent />);
      
      unmount();

      // Should still call resetCallState even without socket
      expect(mockStoreActions.resetCallState).toHaveBeenCalled();
    });
  });
});