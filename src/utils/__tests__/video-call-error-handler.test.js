import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { VideoCallErrorHandler } from '../video-call-error-handler';
import { toast } from 'sonner';

// Mock sonner toast
vi.mock('sonner', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
    info: vi.fn(),
    loading: vi.fn(),
    dismiss: vi.fn()
  }
}));

// Mock store
const mockStore = {
  getState: vi.fn(() => ({
    handleCallError: vi.fn(),
    connectionState: 'disconnected',
    retryCount: 0,
    maxRetries: 3,
    currentCall: { callId: 'test-call', isInitiator: true },
    peerConnection: null,
    localStream: null,
    setConnectionState: vi.fn(),
    incrementRetryCount: vi.fn(),
    resetRetryCount: vi.fn(),
    setPeerConnection: vi.fn(),
    setRemoteStream: vi.fn(),
    endCall: vi.fn()
  }))
};

// Mock socket
const mockSocket = {
  emit: vi.fn()
};

describe('VideoCallErrorHandler', () => {
  let errorHandler;

  beforeEach(() => {
    vi.clearAllMocks();
    errorHandler = new VideoCallErrorHandler(mockStore, mockSocket);
  });

  afterEach(() => {
    errorHandler.cleanup();
  });

  describe('handleMediaError', () => {
    it('should handle NotAllowedError with appropriate message', () => {
      const error = { name: 'NotAllowedError' };
      
      errorHandler.handleMediaError(error);
      
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining('Camera and microphone access is required'),
        { duration: 6000 }
      );
    });

    it('should handle NotFoundError with appropriate message', () => {
      const error = { name: 'NotFoundError' };
      
      errorHandler.handleMediaError(error);
      
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining('No camera or microphone found'),
        { duration: 5000 }
      );
    });

    it('should handle NotReadableError with appropriate message', () => {
      const error = { name: 'NotReadableError' };
      
      errorHandler.handleMediaError(error);
      
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining('already in use by another application'),
        { duration: 5000 }
      );
    });

    it('should handle OverconstrainedError with appropriate message', () => {
      const error = { name: 'OverconstrainedError' };
      
      errorHandler.handleMediaError(error);
      
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining("doesn't support the required settings"),
        { duration: 4000 }
      );
    });

    it('should handle SecurityError with appropriate message', () => {
      const error = { name: 'SecurityError' };
      
      errorHandler.handleMediaError(error);
      
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining('security restrictions'),
        { duration: 5000 }
      );
    });

    it('should handle unknown errors with generic message', () => {
      const error = { name: 'UnknownError' };
      
      errorHandler.handleMediaError(error);
      
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining('Failed to access camera and microphone'),
        { duration: 4000 }
      );
    });
  });

  describe('handleWebRTCError', () => {
    it('should not retry if max retries exceeded', () => {
      mockStore.getState.mockReturnValue({
        ...mockStore.getState(),
        retryCount: 3,
        maxRetries: 3
      });

      const error = { name: 'ConnectionError' };
      
      errorHandler.handleWebRTCError(error);
      
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining('Unable to establish video call connection after multiple attempts'),
        { duration: 5000 }
      );
    });

    it('should attempt reconnection for InvalidStateError', () => {
      // Mock store to return retryCount less than maxRetries
      mockStore.getState.mockReturnValue({
        ...mockStore.getState(),
        retryCount: 1,
        maxRetries: 3
      });

      const error = { name: 'InvalidStateError' };
      const attemptReconnectionSpy = vi.spyOn(errorHandler, 'attemptReconnection').mockImplementation(() => {});
      
      errorHandler.handleWebRTCError(error);
      
      expect(toast.error).toHaveBeenCalledWith('Call connection is in an invalid state. Retrying...');
      expect(attemptReconnectionSpy).toHaveBeenCalled();
    });

    it('should attempt reconnection for OperationError', () => {
      // Mock store to return retryCount less than maxRetries
      mockStore.getState.mockReturnValue({
        ...mockStore.getState(),
        retryCount: 1,
        maxRetries: 3
      });

      const error = { name: 'OperationError' };
      const attemptReconnectionSpy = vi.spyOn(errorHandler, 'attemptReconnection').mockImplementation(() => {});
      
      errorHandler.handleWebRTCError(error);
      
      expect(toast.error).toHaveBeenCalledWith('Connection operation failed. Retrying...');
      expect(attemptReconnectionSpy).toHaveBeenCalled();
    });
  });

  describe('handleNetworkDisconnection', () => {
    it('should show reconnection toast and attempt reconnection', () => {
      const attemptReconnectionSpy = vi.spyOn(errorHandler, 'attemptReconnection').mockImplementation(() => {});
      
      errorHandler.handleNetworkDisconnection();
      
      expect(toast.loading).toHaveBeenCalledWith(
        'Connection lost. Attempting to reconnect...',
        expect.objectContaining({ id: 'reconnection-toast' })
      );
      expect(attemptReconnectionSpy).toHaveBeenCalled();
    });
  });

  describe('handleSocketDisconnection', () => {
    it('should show reconnection toast and set timeout', () => {
      vi.useFakeTimers();
      
      errorHandler.handleSocketDisconnection();
      
      expect(toast.loading).toHaveBeenCalledWith(
        'Connection lost. Attempting to reconnect...',
        expect.objectContaining({ id: 'socket-reconnection-toast' })
      );
      
      vi.runAllTimers();
      vi.useRealTimers();
    });
  });

  describe('handleSocketReconnection', () => {
    it('should dismiss toast and show success message', () => {
      errorHandler.handleSocketReconnection();
      
      expect(toast.dismiss).toHaveBeenCalledWith('socket-reconnection-toast');
      expect(toast.success).toHaveBeenCalledWith('Connection restored!', { duration: 2000 });
    });
  });

  describe('handleCallTimeout', () => {
    it('should handle incoming call timeout', () => {
      const cleanupCallSpy = vi.spyOn(errorHandler, 'cleanupCall').mockImplementation(() => {});
      
      errorHandler.handleCallTimeout('incoming');
      
      expect(toast.info).toHaveBeenCalledWith('Incoming call timed out');
      expect(cleanupCallSpy).toHaveBeenCalled();
    });

    it('should handle connection timeout', () => {
      const cleanupCallSpy = vi.spyOn(errorHandler, 'cleanupCall').mockImplementation(() => {});
      
      errorHandler.handleCallTimeout('connection');
      
      expect(toast.error).toHaveBeenCalledWith('Call connection timed out. Please try again.');
      expect(cleanupCallSpy).toHaveBeenCalled();
    });

    it('should handle response timeout', () => {
      const cleanupCallSpy = vi.spyOn(errorHandler, 'cleanupCall').mockImplementation(() => {});
      
      errorHandler.handleCallTimeout('response');
      
      expect(toast.error).toHaveBeenCalledWith('No response from the other party. Call ended.');
      expect(cleanupCallSpy).toHaveBeenCalled();
    });
  });

  describe('handleIceConnectionStateChange', () => {
    it('should handle connected state', () => {
      const mockSetConnectionState = vi.fn();
      mockStore.getState.mockReturnValue({
        ...mockStore.getState(),
        setConnectionState: mockSetConnectionState
      });
      
      errorHandler.handleIceConnectionStateChange('connected');
      
      expect(mockSetConnectionState).toHaveBeenCalledWith('connected');
      expect(toast.dismiss).toHaveBeenCalledWith('reconnection-toast');
    });

    it('should handle disconnected state', () => {
      const attemptReconnectionSpy = vi.spyOn(errorHandler, 'attemptReconnection').mockImplementation(() => {});
      
      errorHandler.handleIceConnectionStateChange('disconnected');
      
      expect(toast.loading).toHaveBeenCalledWith(
        'Connection unstable. Attempting to reconnect...',
        expect.objectContaining({ id: 'ice-reconnection-toast' })
      );
      expect(attemptReconnectionSpy).toHaveBeenCalled();
    });

    it('should handle failed state', () => {
      const cleanupCallSpy = vi.spyOn(errorHandler, 'cleanupCall').mockImplementation(() => {});
      
      errorHandler.handleIceConnectionStateChange('failed');
      
      expect(toast.dismiss).toHaveBeenCalledWith('ice-reconnection-toast');
      expect(toast.error).toHaveBeenCalledWith('Connection failed. Call ended.');
      expect(cleanupCallSpy).toHaveBeenCalled();
    });
  });

  describe('checkBrowserCompatibility', () => {
    it('should return false if getUserMedia is not supported', () => {
      const originalNavigator = global.navigator;
      global.navigator = { mediaDevices: null };
      
      const result = errorHandler.checkBrowserCompatibility();
      
      expect(result).toBe(false);
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining("browser doesn't support video calls"),
        { duration: 6000 }
      );
      
      global.navigator = originalNavigator;
    });

    it('should return false if RTCPeerConnection is not supported', () => {
      const originalRTC = global.RTCPeerConnection;
      global.RTCPeerConnection = undefined;
      
      const result = errorHandler.checkBrowserCompatibility();
      
      expect(result).toBe(false);
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining("browser doesn't support video calls"),
        { duration: 6000 }
      );
      
      global.RTCPeerConnection = originalRTC;
    });

    it('should return true if both APIs are supported', () => {
      global.navigator = { 
        mediaDevices: { 
          getUserMedia: vi.fn() 
        } 
      };
      global.RTCPeerConnection = vi.fn();
      
      const result = errorHandler.checkBrowserCompatibility();
      
      expect(result).toBe(true);
    });
  });

  describe('cleanup', () => {
    it('should clear timeouts and dismiss toasts', () => {
      vi.useFakeTimers();
      
      // Set up some timeouts
      errorHandler.reconnectionTimeout = setTimeout(() => {}, 1000);
      errorHandler.connectionTimeout = setTimeout(() => {}, 1000);
      
      errorHandler.cleanup();
      
      expect(toast.dismiss).toHaveBeenCalledWith('reconnection-toast');
      expect(toast.dismiss).toHaveBeenCalledWith('ice-reconnection-toast');
      expect(toast.dismiss).toHaveBeenCalledWith('socket-reconnection-toast');
      
      vi.useRealTimers();
    });
  });
});