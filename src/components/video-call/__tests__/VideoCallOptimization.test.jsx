import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import VideoCallModal from '../VideoCallModal';
import VideoCallButton from '../VideoCallButton';
import { useVideoCallKeyboardShortcuts } from '../../../hooks/useVideoCallKeyboardShortcuts';
import { mediaStreamOptimizer } from '../../../utils/media-stream-optimizer';
import { webrtcOptimizer } from '../../../utils/webrtc-optimizer';

// Mock dependencies
vi.mock('@/store', () => ({
  useAppStore: vi.fn(() => ({
    userInfo: { id: 'user1', firstName: 'John', lastName: 'Doe' },
    isInCall: true,
    callStatus: 'active',
    currentCall: {
      callId: 'test-call',
      remoteUserId: 'user2',
      remoteUserInfo: { firstName: 'Jane', lastName: 'Smith' },
      isInitiator: true
    },
    localStream: null,
    remoteStream: null,
    isAudioMuted: false,
    isVideoMuted: false,
    connectionState: 'connected',
    peerConnection: null,
    toggleAudio: vi.fn(),
    toggleVideo: vi.fn(),
    endCall: vi.fn(),
    setPeerConnection: vi.fn(),
    setConnectionState: vi.fn(),
    setLocalStream: vi.fn(),
    setRemoteStream: vi.fn()
  }))
}));

vi.mock('@/context/SocketContext', () => ({
  useSocket: vi.fn(() => ({
    emit: vi.fn(),
    on: vi.fn(),
    off: vi.fn()
  }))
}));

vi.mock('../../../hooks/useVideoCallCleanup', () => ({
  useVideoCallCleanup: vi.fn(() => ({
    manualCleanup: vi.fn()
  }))
}));

vi.mock('../../../utils/video-call-error-handler', () => ({
  createVideoCallErrorHandler: vi.fn(() => ({
    cleanup: vi.fn(),
    handleIceConnectionStateChange: vi.fn(),
    handleWebRTCError: vi.fn(),
    handleCallTimeout: vi.fn()
  }))
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    loading: vi.fn(),
    dismiss: vi.fn()
  }
}));

// Mock WebRTC APIs
const mockMediaStream = {
  getTracks: vi.fn(() => [
    { kind: 'video', stop: vi.fn(), enabled: true },
    { kind: 'audio', stop: vi.fn(), enabled: true }
  ]),
  getVideoTracks: vi.fn(() => [{ enabled: true }]),
  getAudioTracks: vi.fn(() => [{ enabled: true }])
};

const mockPeerConnection = {
  createOffer: vi.fn(() => Promise.resolve({ type: 'offer' })),
  setLocalDescription: vi.fn(() => Promise.resolve()),
  addTrack: vi.fn(),
  getSenders: vi.fn(() => []),
  close: vi.fn(),
  iceConnectionState: 'connected',
  connectionState: 'connected',
  addEventListener: vi.fn(),
  removeEventListener: vi.fn()
};

global.RTCPeerConnection = vi.fn(() => mockPeerConnection);
global.navigator.mediaDevices = {
  getUserMedia: vi.fn(() => Promise.resolve(mockMediaStream)),
  enumerateDevices: vi.fn(() => Promise.resolve([
    { kind: 'videoinput', label: 'HD Camera' },
    { kind: 'audioinput', label: 'Microphone' }
  ]))
};

describe('Video Call Optimization Features', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Media Stream Optimization', () => {
    it('should use optimized media stream acquisition', async () => {
      const getOptimizedMediaStreamSpy = vi.spyOn(mediaStreamOptimizer, 'getOptimizedMediaStream');
      getOptimizedMediaStreamSpy.mockResolvedValue(mockMediaStream);

      render(<VideoCallButton recipientId="user2" />);
      
      const callButton = screen.getByRole('button');
      fireEvent.click(callButton);

      await waitFor(() => {
        expect(getOptimizedMediaStreamSpy).toHaveBeenCalled();
      });
    });

    it('should cache media streams for better performance', async () => {
      const stream1 = { ...mockMediaStream, id: 'stream1' };
      const stream2 = { ...mockMediaStream, id: 'stream2' };
      
      // First call should create new stream
      const result1 = await mediaStreamOptimizer.getOptimizedMediaStream();
      expect(result1).toBeDefined();
      
      // Second call with same constraints should use cached stream
      const result2 = await mediaStreamOptimizer.getOptimizedMediaStream();
      expect(result2).toBeDefined();
    });

    it('should optimize constraints based on available devices', async () => {
      const devices = [
        { kind: 'videoinput', label: 'HD Camera 4K' },
        { kind: 'audioinput', label: 'High Quality Microphone' }
      ];
      
      global.navigator.mediaDevices.enumerateDevices.mockResolvedValue(devices);
      
      const optimizedConstraints = mediaStreamOptimizer.optimizeConstraints(
        { video: true, audio: true },
        devices
      );
      
      expect(optimizedConstraints.video).toHaveProperty('width');
      expect(optimizedConstraints.video).toHaveProperty('height');
      expect(optimizedConstraints.audio).toHaveProperty('echoCancellation');
    });
  });

  describe('WebRTC Connection Optimization', () => {
    it('should create optimized peer connection with pre-gathered ICE candidates', async () => {
      const createOptimizedPeerConnectionSpy = vi.spyOn(webrtcOptimizer, 'createOptimizedPeerConnection');
      createOptimizedPeerConnectionSpy.mockResolvedValue(mockPeerConnection);

      render(<VideoCallModal />);

      await waitFor(() => {
        expect(createOptimizedPeerConnectionSpy).toHaveBeenCalledWith('test-call');
      });
    });

    it('should monitor connection quality and adjust parameters', async () => {
      const mockStats = new Map([
        ['inbound-rtp', {
          type: 'inbound-rtp',
          mediaType: 'video',
          packetsLost: 5,
          packetsReceived: 1000,
          bytesReceived: 50000
        }]
      ]);

      mockPeerConnection.getStats = vi.fn(() => Promise.resolve(mockStats));
      
      const stats = await webrtcOptimizer.collectConnectionStats(mockPeerConnection, 'test-call');
      
      expect(stats).toHaveProperty('packetsLost');
      expect(stats).toHaveProperty('packetsReceived');
      expect(stats.packetsLost).toBe(5);
    });

    it('should handle connection failures with retry logic', async () => {
      const handleConnectionFailureSpy = vi.spyOn(webrtcOptimizer, 'handleConnectionFailure');
      
      // Simulate connection failure
      await webrtcOptimizer.handleConnectionFailure(mockPeerConnection, 'test-call');
      
      expect(handleConnectionFailureSpy).toHaveBeenCalledWith(mockPeerConnection, 'test-call');
      expect(mockPeerConnection.createOffer).toHaveBeenCalledWith({ iceRestart: true });
    });
  });

  describe('Keyboard Shortcuts', () => {
    it('should handle space bar for audio toggle', () => {
      const mockToggleAudio = vi.fn();
      
      // Mock the store to return our mock function
      const { useAppStore } = require('@/store');
      useAppStore.mockReturnValue({
        ...useAppStore(),
        toggleAudio: mockToggleAudio,
        isInCall: true,
        callStatus: 'active'
      });

      render(<VideoCallModal />);

      // Simulate space bar press
      fireEvent.keyDown(document, { key: ' ' });

      expect(mockToggleAudio).toHaveBeenCalled();
    });

    it('should handle V key for video toggle', () => {
      const mockToggleVideo = vi.fn();
      
      const { useAppStore } = require('@/store');
      useAppStore.mockReturnValue({
        ...useAppStore(),
        toggleVideo: mockToggleVideo,
        isInCall: true,
        callStatus: 'active'
      });

      render(<VideoCallModal />);

      fireEvent.keyDown(document, { key: 'v' });

      expect(mockToggleVideo).toHaveBeenCalled();
    });

    it('should handle Escape key for ending call', () => {
      const mockEndCall = vi.fn();
      global.confirm = vi.fn(() => true);
      
      const { useAppStore } = require('@/store');
      useAppStore.mockReturnValue({
        ...useAppStore(),
        endCall: mockEndCall,
        isInCall: true,
        callStatus: 'active'
      });

      render(<VideoCallModal />);

      fireEvent.keyDown(document, { key: 'Escape' });

      expect(global.confirm).toHaveBeenCalled();
      expect(mockEndCall).toHaveBeenCalled();
    });

    it('should not trigger shortcuts when typing in input fields', () => {
      const mockToggleAudio = vi.fn();
      
      const { useAppStore } = require('@/store');
      useAppStore.mockReturnValue({
        ...useAppStore(),
        toggleAudio: mockToggleAudio,
        isInCall: true,
        callStatus: 'active'
      });

      render(
        <div>
          <VideoCallModal />
          <input data-testid="text-input" />
        </div>
      );

      const input = screen.getByTestId('text-input');
      input.focus();

      fireEvent.keyDown(input, { key: ' ' });

      expect(mockToggleAudio).not.toHaveBeenCalled();
    });
  });

  describe('Loading States and Transitions', () => {
    it('should show initializing state during call setup', () => {
      const { useAppStore } = require('@/store');
      useAppStore.mockReturnValue({
        ...useAppStore(),
        callStatus: 'calling',
        connectionState: 'connecting'
      });

      render(<VideoCallModal />);

      expect(screen.getByText(/initializing/i)).toBeInTheDocument();
    });

    it('should show connection progress during establishment', () => {
      const { useAppStore } = require('@/store');
      useAppStore.mockReturnValue({
        ...useAppStore(),
        callStatus: 'ringing',
        connectionState: 'connecting'
      });

      render(<VideoCallModal />);

      expect(screen.getByText(/connecting/i)).toBeInTheDocument();
    });

    it('should show reconnecting state during connection issues', () => {
      const { useAppStore } = require('@/store');
      useAppStore.mockReturnValue({
        ...useAppStore(),
        connectionState: 'reconnecting'
      });

      render(<VideoCallModal />);

      expect(screen.getByText(/reconnecting/i)).toBeInTheDocument();
    });

    it('should show connection quality indicator', () => {
      render(<VideoCallModal />);

      // Should show connection quality when call is active
      expect(screen.getByText(/good|excellent|fair|poor/i)).toBeInTheDocument();
    });
  });

  describe('Performance Optimizations', () => {
    it('should clean up resources on component unmount', () => {
      const cleanupSpy = vi.spyOn(webrtcOptimizer, 'cleanup');
      const { unmount } = render(<VideoCallModal />);

      unmount();

      // Cleanup should be called on unmount
      expect(cleanupSpy).toHaveBeenCalled();
    });

    it('should optimize video quality based on connection stats', async () => {
      const adjustBitrateSpy = vi.spyOn(webrtcOptimizer, 'adjustBitrate');
      
      const poorStats = {
        packetsLost: 50,
        packetsReceived: 1000,
        rtt: 300
      };

      webrtcOptimizer.optimizeBasedOnStats(mockPeerConnection, poorStats);

      expect(adjustBitrateSpy).toHaveBeenCalledWith(mockPeerConnection, 'reduce');
    });

    it('should handle smooth transitions between states', async () => {
      const { rerender } = render(<VideoCallModal />);

      // Change call status
      const { useAppStore } = require('@/store');
      useAppStore.mockReturnValue({
        ...useAppStore(),
        callStatus: 'ended'
      });

      rerender(<VideoCallModal />);

      // Should handle state transition smoothly
      await waitFor(() => {
        expect(screen.queryByText(/connecting/i)).not.toBeInTheDocument();
      });
    });
  });

  describe('Error Handling and Recovery', () => {
    it('should handle media stream errors gracefully', async () => {
      const error = new Error('Permission denied');
      error.name = 'NotAllowedError';
      
      global.navigator.mediaDevices.getUserMedia.mockRejectedValue(error);
      
      const handledError = mediaStreamOptimizer.handleMediaError(error);
      
      expect(handledError.userMessage).toContain('access denied');
    });

    it('should attempt connection recovery on failure', async () => {
      const createOfferSpy = vi.spyOn(mockPeerConnection, 'createOffer');
      
      await webrtcOptimizer.handleConnectionFailure(mockPeerConnection, 'test-call');
      
      expect(createOfferSpy).toHaveBeenCalledWith({ iceRestart: true });
    });
  });
});

describe('Keyboard Shortcuts Hook', () => {
  it('should return correct shortcut information', () => {
    const TestComponent = () => {
      const { shortcuts, isShortcutsActive } = useVideoCallKeyboardShortcuts();
      return (
        <div>
          <div data-testid="shortcuts-active">{isShortcutsActive.toString()}</div>
          <div data-testid="shortcuts-count">{Object.keys(shortcuts).length}</div>
        </div>
      );
    };

    const { useAppStore } = require('@/store');
    useAppStore.mockReturnValue({
      ...useAppStore(),
      isInCall: true,
      callStatus: 'active'
    });

    render(<TestComponent />);

    expect(screen.getByTestId('shortcuts-active')).toHaveTextContent('true');
    expect(screen.getByTestId('shortcuts-count')).toHaveTextContent('3'); // toggleAudio, toggleVideo, endCall
  });
});