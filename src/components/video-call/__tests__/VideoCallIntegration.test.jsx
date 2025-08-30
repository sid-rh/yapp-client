import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useAppStore } from '@/store';
import { useSocket } from '@/context/SocketContext';
import VideoCallButton from '../VideoCallButton';
import IncomingCallModal from '../IncomingCallModal';
import VideoCallModal from '../VideoCallModal';
import { toast } from 'sonner';

// Mock dependencies
vi.mock('@/store');
vi.mock('@/context/SocketContext');
vi.mock('sonner');
vi.mock('@/utils/video-call-error-handler', () => ({
  createVideoCallErrorHandler: vi.fn(() => ({
    checkBrowserCompatibility: vi.fn(() => true),
    handleMediaError: vi.fn(),
    handleCallTimeout: vi.fn(),
    handleIceConnectionStateChange: vi.fn(),
    handleWebRTCError: vi.fn(),
    cleanup: vi.fn()
  }))
}));
vi.mock('@/hooks/useVideoCallCleanup', () => ({
  useVideoCallCleanup: () => ({
    manualCleanup: vi.fn()
  })
}));

// Mock VideoCallControls
vi.mock('../VideoCallControls', () => ({
  default: ({ onEndCall, isAudioMuted, isVideoMuted, onToggleAudio, onToggleVideo }) => (
    <div data-testid="video-call-controls">
      <button onClick={onToggleAudio} data-testid="toggle-audio">
        {isAudioMuted ? 'Unmute' : 'Mute'}
      </button>
      <button onClick={onToggleVideo} data-testid="toggle-video">
        {isVideoMuted ? 'Enable Video' : 'Disable Video'}
      </button>
      <button onClick={onEndCall} data-testid="end-call">End Call</button>
    </div>
  )
}));

// Mock getUserMedia
const mockGetUserMedia = vi.fn();
Object.defineProperty(navigator, 'mediaDevices', {
  writable: true,
  value: {
    getUserMedia: mockGetUserMedia
  }
});

// Mock RTCPeerConnection
const mockPeerConnection = {
  createOffer: vi.fn(),
  createAnswer: vi.fn(),
  setLocalDescription: vi.fn(),
  setRemoteDescription: vi.fn(),
  addTrack: vi.fn(),
  close: vi.fn(),
  iceConnectionState: 'new',
  oniceconnectionstatechange: null,
  ontrack: null,
  onicecandidate: null,
  onerror: null
};

global.RTCPeerConnection = vi.fn(() => mockPeerConnection);

// Mock video elements
Object.defineProperty(HTMLVideoElement.prototype, 'srcObject', {
  set: vi.fn(),
  configurable: true
});

describe('Video Call Integration Tests', () => {
  let mockSocket;
  let storeState;
  let storeActions;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();

    // Create mock socket with event handling
    mockSocket = {
      emit: vi.fn(),
      on: vi.fn(),
      off: vi.fn(),
      listeners: new Map()
    };

    // Create store actions
    storeActions = {
      setCallStatus: vi.fn(),
      setCurrentCall: vi.fn(),
      setIncomingCall: vi.fn(),
      setLocalStream: vi.fn(),
      setRemoteStream: vi.fn(),
      setPeerConnection: vi.fn(),
      setConnectionState: vi.fn(),
      toggleAudio: vi.fn(),
      toggleVideo: vi.fn(),
      endCall: vi.fn(),
      resetCallState: vi.fn()
    };

    // Initial store state
    storeState = {
      selectedChatData: {
        id: 'user-123',
        firstName: 'Test',
        lastName: 'User',
        email: 'test@example.com'
      },
      selectedChatType: 'contact',
      userInfo: {
        id: 'current-user',
        firstName: 'Current',
        lastName: 'User',
        email: 'current@example.com'
      },
      isInCall: false,
      callStatus: 'idle',
      currentCall: null,
      incomingCall: null,
      localStream: null,
      remoteStream: null,
      isAudioMuted: false,
      isVideoMuted: false,
      connectionState: 'disconnected',
      peerConnection: null,
      ...storeActions
    };

    useSocket.mockReturnValue(mockSocket);
    useAppStore.mockReturnValue(storeState);
    useAppStore.getState = vi.fn(() => storeState);

    // Mock successful media access
    mockGetUserMedia.mockResolvedValue({
      getTracks: () => [
        { kind: 'video', stop: vi.fn(), enabled: true },
        { kind: 'audio', stop: vi.fn(), enabled: true }
      ]
    });

    // Mock successful WebRTC operations
    mockPeerConnection.createOffer.mockResolvedValue({
      type: 'offer',
      sdp: 'mock-offer-sdp'
    });
    mockPeerConnection.createAnswer.mockResolvedValue({
      type: 'answer',
      sdp: 'mock-answer-sdp'
    });
    mockPeerConnection.setLocalDescription.mockResolvedValue();
    mockPeerConnection.setRemoteDescription.mockResolvedValue();
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
  });

  describe('Complete Call Flow - Initiator Side', () => {
    it('should complete full outgoing call flow', async () => {
      // Render call button
      render(<VideoCallButton recipientId="user-123" />);
      
      const callButton = screen.getByRole('button');
      expect(callButton).not.toBeDisabled();

      // Step 1: Initiate call
      fireEvent.click(callButton);

      await waitFor(() => {
        expect(mockGetUserMedia).toHaveBeenCalledWith({
          video: true,
          audio: true
        });
      });

      expect(storeActions.setCallStatus).toHaveBeenCalledWith('calling');
      expect(storeActions.setCurrentCall).toHaveBeenCalledWith(
        expect.objectContaining({
          remoteUserId: 'user-123',
          isInitiator: true
        })
      );
      expect(mockSocket.emit).toHaveBeenCalledWith(
        'initiate-video-call',
        expect.objectContaining({
          recipientId: 'user-123'
        })
      );

      // Step 2: Update store state to simulate call accepted
      storeState.isInCall = true;
      storeState.callStatus = 'active';
      storeState.currentCall = {
        callId: 'test-call-123',
        remoteUserId: 'user-123',
        remoteUserInfo: storeState.selectedChatData,
        isInitiator: true
      };
      storeState.localStream = {
        getTracks: () => [
          { kind: 'video', stop: vi.fn(), enabled: true },
          { kind: 'audio', stop: vi.fn(), enabled: true }
        ]
      };

      useAppStore.mockReturnValue(storeState);

      // Step 3: Render video call modal
      const { rerender } = render(<VideoCallModal />);
      
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByTestId('video-call-controls')).toBeInTheDocument();

      // Step 4: Test call controls
      const muteButton = screen.getByTestId('toggle-audio');
      fireEvent.click(muteButton);
      expect(storeActions.toggleAudio).toHaveBeenCalled();

      const videoButton = screen.getByTestId('toggle-video');
      fireEvent.click(videoButton);
      expect(storeActions.toggleVideo).toHaveBeenCalled();

      // Step 5: End call
      const endCallButton = screen.getByTestId('end-call');
      fireEvent.click(endCallButton);

      expect(mockSocket.emit).toHaveBeenCalledWith('end-video-call', {
        callId: 'test-call-123'
      });
      expect(storeActions.endCall).toHaveBeenCalled();
    });
  });

  describe('Complete Call Flow - Recipient Side', () => {
    it('should complete full incoming call flow', async () => {
      // Step 1: Set up incoming call state
      storeState.incomingCall = {
        callId: 'incoming-call-123',
        callerInfo: {
          id: 'caller-123',
          name: 'John Doe',
          image: 'https://example.com/avatar.jpg'
        }
      };

      useAppStore.mockReturnValue(storeState);

      // Step 2: Render incoming call modal
      render(<IncomingCallModal />);
      
      expect(screen.getByText('Incoming Video Call')).toBeInTheDocument();
      expect(screen.getByText('John Doe')).toBeInTheDocument();

      // Step 3: Accept the call
      const acceptButton = screen.getByRole('button', { name: /accept/i });
      fireEvent.click(acceptButton);

      await waitFor(() => {
        expect(mockGetUserMedia).toHaveBeenCalledWith({
          video: true,
          audio: true
        });
      });

      expect(mockSocket.emit).toHaveBeenCalledWith('accept-video-call', {
        callId: 'incoming-call-123',
        callerId: 'caller-123'
      });
      expect(storeActions.setCallStatus).toHaveBeenCalledWith('active');
      expect(storeActions.setIncomingCall).toHaveBeenCalledWith(null);

      // Step 4: Update state to simulate active call
      storeState.isInCall = true;
      storeState.callStatus = 'active';
      storeState.incomingCall = null;
      storeState.currentCall = {
        callId: 'incoming-call-123',
        remoteUserId: 'caller-123',
        remoteUserInfo: { name: 'John Doe' },
        isInitiator: false
      };
      storeState.localStream = {
        getTracks: () => [
          { kind: 'video', stop: vi.fn(), enabled: true },
          { kind: 'audio', stop: vi.fn(), enabled: true }
        ]
      };

      useAppStore.mockReturnValue(storeState);

      // Step 5: Render video call modal
      render(<VideoCallModal />);
      
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByTestId('video-call-controls')).toBeInTheDocument();
    });

    it('should handle call decline flow', async () => {
      // Step 1: Set up incoming call state
      storeState.incomingCall = {
        callId: 'incoming-call-123',
        callerInfo: {
          id: 'caller-123',
          name: 'John Doe'
        }
      };

      useAppStore.mockReturnValue(storeState);

      // Step 2: Render incoming call modal
      render(<IncomingCallModal />);
      
      // Step 3: Decline the call
      const declineButton = screen.getByRole('button', { name: /decline/i });
      fireEvent.click(declineButton);

      expect(mockSocket.emit).toHaveBeenCalledWith('decline-video-call', {
        callId: 'incoming-call-123',
        callerId: 'caller-123'
      });
      expect(storeActions.setIncomingCall).toHaveBeenCalledWith(null);
      expect(storeActions.setCallStatus).toHaveBeenCalledWith('idle');
      expect(toast.info).toHaveBeenCalledWith('Call declined', { duration: 2000 });
    });
  });

  describe('WebRTC Connection Flow', () => {
    it('should establish WebRTC connection for initiator', async () => {
      // Set up active call state
      storeState.isInCall = true;
      storeState.callStatus = 'active';
      storeState.currentCall = {
        callId: 'test-call-123',
        remoteUserId: 'user-123',
        remoteUserInfo: { name: 'Test User' },
        isInitiator: true
      };
      storeState.localStream = {
        getTracks: () => [
          { kind: 'video', stop: vi.fn() },
          { kind: 'audio', stop: vi.fn() }
        ]
      };

      useAppStore.mockReturnValue(storeState);

      render(<VideoCallModal />);

      await waitFor(() => {
        expect(global.RTCPeerConnection).toHaveBeenCalled();
        expect(storeActions.setPeerConnection).toHaveBeenCalled();
      });

      // Should create offer for initiator
      await waitFor(() => {
        expect(mockPeerConnection.createOffer).toHaveBeenCalled();
        expect(mockPeerConnection.setLocalDescription).toHaveBeenCalled();
        expect(mockSocket.emit).toHaveBeenCalledWith('webrtc-offer', {
          callId: 'test-call-123',
          offer: expect.objectContaining({
            type: 'offer',
            sdp: 'mock-offer-sdp'
          })
        });
      });
    });

    it('should handle WebRTC connection for recipient', async () => {
      // Set up active call state for recipient
      storeState.isInCall = true;
      storeState.callStatus = 'active';
      storeState.currentCall = {
        callId: 'test-call-123',
        remoteUserId: 'caller-123',
        remoteUserInfo: { name: 'Caller' },
        isInitiator: false
      };
      storeState.localStream = {
        getTracks: () => [
          { kind: 'video', stop: vi.fn() },
          { kind: 'audio', stop: vi.fn() }
        ]
      };

      useAppStore.mockReturnValue(storeState);

      render(<VideoCallModal />);

      await waitFor(() => {
        expect(global.RTCPeerConnection).toHaveBeenCalled();
        expect(storeActions.setPeerConnection).toHaveBeenCalled();
      });

      // Should not create offer for recipient
      expect(mockPeerConnection.createOffer).not.toHaveBeenCalled();
    });
  });

  describe('Error Handling Integration', () => {
    it('should handle media access errors during call initiation', async () => {
      const mediaError = new Error('Permission denied');
      mediaError.name = 'NotAllowedError';
      mockGetUserMedia.mockRejectedValue(mediaError);

      render(<VideoCallButton recipientId="user-123" />);
      
      const callButton = screen.getByRole('button');
      fireEvent.click(callButton);

      await waitFor(() => {
        expect(toast.dismiss).toHaveBeenCalledWith('media-access');
      });

      // Error should be handled gracefully
      expect(mockSocket.emit).not.toHaveBeenCalledWith('initiate-video-call', expect.anything());
    });

    it('should handle media access errors during call acceptance', async () => {
      const mediaError = new Error('Device not found');
      mediaError.name = 'NotFoundError';
      mockGetUserMedia.mockRejectedValue(mediaError);

      storeState.incomingCall = {
        callId: 'incoming-call-123',
        callerInfo: {
          id: 'caller-123',
          name: 'John Doe'
        }
      };

      useAppStore.mockReturnValue(storeState);

      render(<IncomingCallModal />);
      
      const acceptButton = screen.getByRole('button', { name: /accept/i });
      fireEvent.click(acceptButton);

      await waitFor(() => {
        expect(toast.dismiss).toHaveBeenCalledWith('accept-media-access');
      });

      // Should decline the call after media error
      expect(mockSocket.emit).toHaveBeenCalledWith('decline-video-call', {
        callId: 'incoming-call-123',
        callerId: 'caller-123'
      });
    });

    it('should handle WebRTC connection failures', async () => {
      const webrtcError = new Error('Connection failed');
      mockPeerConnection.createOffer.mockRejectedValue(webrtcError);

      storeState.isInCall = true;
      storeState.currentCall = {
        callId: 'test-call-123',
        isInitiator: true
      };
      storeState.localStream = {
        getTracks: () => []
      };

      useAppStore.mockReturnValue(storeState);

      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      render(<VideoCallModal />);

      await waitFor(() => {
        expect(consoleSpy).toHaveBeenCalledWith(
          'Failed to set up peer connection:',
          webrtcError
        );
      });

      consoleSpy.mockRestore();
    });
  });

  describe('Call Timeout Scenarios', () => {
    it('should auto-decline incoming call after timeout', async () => {
      storeState.incomingCall = {
        callId: 'incoming-call-123',
        callerInfo: {
          id: 'caller-123',
          name: 'John Doe'
        }
      };

      useAppStore.mockReturnValue(storeState);

      render(<IncomingCallModal />);
      
      expect(screen.getByText('Auto-decline in 30s')).toBeInTheDocument();

      // Fast forward to timeout
      act(() => {
        vi.advanceTimersByTime(30000);
      });

      await waitFor(() => {
        expect(mockSocket.emit).toHaveBeenCalledWith('decline-video-call', {
          callId: 'incoming-call-123',
          callerId: 'caller-123'
        });
      });

      expect(storeActions.setIncomingCall).toHaveBeenCalledWith(null);
      expect(storeActions.setCallStatus).toHaveBeenCalledWith('idle');
    });

    it('should handle connection timeout during call setup', async () => {
      storeState.isInCall = true;
      storeState.callStatus = 'calling';
      storeState.currentCall = {
        callId: 'test-call-123',
        isInitiator: true
      };

      useAppStore.mockReturnValue(storeState);

      render(<VideoCallModal />);

      // Fast forward to connection timeout
      act(() => {
        vi.advanceTimersByTime(30000);
      });

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith(
          'Call connection timed out. Please try again.'
        );
      });
    });
  });

  describe('State Transitions', () => {
    it('should properly transition from idle to calling to active', async () => {
      // Start with idle state
      expect(storeState.callStatus).toBe('idle');
      expect(storeState.isInCall).toBe(false);

      // Initiate call
      render(<VideoCallButton recipientId="user-123" />);
      fireEvent.click(screen.getByRole('button'));

      await waitFor(() => {
        expect(storeActions.setCallStatus).toHaveBeenCalledWith('calling');
        expect(storeActions.setCurrentCall).toHaveBeenCalled();
      });

      // Simulate call accepted and transition to active
      storeState.callStatus = 'active';
      storeState.isInCall = true;
      storeState.currentCall = {
        callId: 'test-call-123',
        isInitiator: true
      };

      useAppStore.mockReturnValue(storeState);

      render(<VideoCallModal />);
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    it('should properly clean up state when call ends', async () => {
      // Set up active call
      storeState.isInCall = true;
      storeState.callStatus = 'active';
      storeState.currentCall = {
        callId: 'test-call-123',
        isInitiator: true
      };

      useAppStore.mockReturnValue(storeState);

      render(<VideoCallModal />);
      
      // End the call
      const endCallButton = screen.getByTestId('end-call');
      fireEvent.click(endCallButton);

      expect(mockSocket.emit).toHaveBeenCalledWith('end-video-call', {
        callId: 'test-call-123'
      });
      expect(storeActions.endCall).toHaveBeenCalled();
    });
  });
});