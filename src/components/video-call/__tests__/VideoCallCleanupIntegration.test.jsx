import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, cleanup, act } from '@testing-library/react';
import { useAppStore } from '@/store';
import VideoCallModal from '../VideoCallModal';
import { useVideoCallCleanup } from '@/hooks/useVideoCallCleanup';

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

// Mock the video call constants
vi.mock('@/utils/video-call-constants', () => ({
  VIDEO_CALL_EVENTS: {
    END_VIDEO_CALL: 'end-video-call'
  },
  RTC_CONFIGURATION: {
    iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
  }
}));

// Mock the error handler
vi.mock('@/utils/video-call-error-handler', () => ({
  createVideoCallErrorHandler: () => ({
    cleanup: vi.fn(),
    handleCallTimeout: vi.fn()
  })
}));

// Mock toast
vi.mock('sonner', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
    info: vi.fn()
  }
}));

describe('VideoCallCleanup Integration', () => {
  let mockStoreState;
  let mockStoreActions;

  beforeEach(() => {
    mockStoreActions = {
      emergencyCleanup: vi.fn(),
      resetCallState: vi.fn(),
      endCall: vi.fn(),
      setPeerConnection: vi.fn(),
      setConnectionState: vi.fn(),
      setLocalStream: vi.fn(),
      setRemoteStream: vi.fn(),
      toggleAudio: vi.fn(),
      toggleVideo: vi.fn()
    };

    mockStoreState = {
      userInfo: { id: 'user-123', name: 'Test User' },
      isInCall: false,
      callStatus: 'idle',
      currentCall: null,
      localStream: null,
      remoteStream: null,
      isAudioMuted: false,
      isVideoMuted: false,
      connectionState: 'disconnected',
      peerConnection: null,
      ...mockStoreActions
    };

    useAppStore.mockReturnValue(mockStoreState);
    
    // Clear all mocks
    vi.clearAllMocks();
    
    // Mock window and document event listeners
    global.addEventListener = vi.fn();
    global.removeEventListener = vi.fn();
    global.document.addEventListener = vi.fn();
    global.document.removeEventListener = vi.fn();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('should handle complete cleanup flow when component unmounts during active call', () => {
    // Set up active call state
    mockStoreState.isInCall = true;
    mockStoreState.callStatus = 'active';
    mockStoreState.currentCall = {
      callId: 'test-call-123',
      remoteUserId: 'user-456'
    };

    const TestComponent = () => {
      useVideoCallCleanup();
      return <div>Test Component</div>;
    };

    // Render and unmount the component
    const { unmount } = render(<TestComponent />);
    
    act(() => {
      unmount();
    });

    // Verify cleanup was triggered
    expect(mockSocket.emit).toHaveBeenCalledWith(
      'end-video-call',
      {
        callId: 'test-call-123',
        reason: 'component_unmount'
      }
    );
    expect(mockStoreActions.resetCallState).toHaveBeenCalled();
  });

  it('should handle page refresh cleanup with emergency cleanup', () => {
    // Set up active call state
    mockStoreState.isInCall = true;
    mockStoreState.currentCall = {
      callId: 'test-call-456',
      remoteUserId: 'user-789'
    };

    // Component that uses the cleanup hook
    const TestComponent = () => {
      useVideoCallCleanup();
      return <div>Test</div>;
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

    act(() => {
      beforeUnloadHandler(mockEvent);
    });

    // Verify emergency cleanup was called
    expect(mockSocket.emit).toHaveBeenCalledWith(
      'end-video-call',
      {
        callId: 'test-call-456',
        reason: 'page_refresh'
      }
    );
    expect(mockStoreActions.emergencyCleanup).toHaveBeenCalled();
    expect(mockEvent.preventDefault).toHaveBeenCalled();
  });

  it('should handle multiple cleanup scenarios without conflicts', () => {
    vi.useFakeTimers();
    
    // Set up active call state
    mockStoreState.isInCall = true;
    mockStoreState.currentCall = {
      callId: 'test-call-789',
      remoteUserId: 'user-abc'
    };

    const TestComponent = () => {
      const { manualCleanup } = useVideoCallCleanup();
      // Simulate manual cleanup being called
      React.useEffect(() => {
        const timer = setTimeout(() => {
          manualCleanup();
        }, 10);
        return () => clearTimeout(timer);
      }, [manualCleanup]);
      
      return <div>Test</div>;
    };

    const { unmount } = render(<TestComponent />);

    // Wait for manual cleanup to be called
    act(() => {
      vi.advanceTimersByTime(20);
    });

    // Then unmount (which should not trigger additional cleanup)
    act(() => {
      unmount();
    });

    // Should only have one cleanup call (the manual one)
    expect(mockSocket.emit).toHaveBeenCalledTimes(1);
    expect(mockSocket.emit).toHaveBeenCalledWith(
      'end-video-call',
      {
        callId: 'test-call-789',
        reason: 'manual_cleanup'
      }
    );
    
    vi.useRealTimers();
  });

  it('should handle cleanup when socket is unavailable', () => {
    // Mock useSocket to return null
    vi.doMock('@/context/SocketContext', () => ({
      useSocket: () => null
    }));

    mockStoreState.isInCall = true;
    mockStoreState.currentCall = {
      callId: 'test-call-no-socket',
      remoteUserId: 'user-no-socket'
    };

    const TestComponent = () => {
      useVideoCallCleanup();
      return <div>Test</div>;
    };

    const { unmount } = render(<TestComponent />);
    
    act(() => {
      unmount();
    });

    // Should still call resetCallState even without socket
    expect(mockStoreActions.resetCallState).toHaveBeenCalled();
  });
});