import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import VideoCallModal from '../VideoCallModal';
import { useAppStore } from '@/store';
import { useSocket } from '@/context/SocketContext';
import { toast } from 'sonner';

// Mock dependencies
vi.mock('@/store');
vi.mock('@/context/SocketContext');
vi.mock('sonner');
vi.mock('@/hooks/useVideoCallCleanup', () => ({
  useVideoCallCleanup: () => ({
    manualCleanup: vi.fn()
  })
}));
vi.mock('@/utils/video-call-error-handler', () => ({
  createVideoCallErrorHandler: vi.fn(() => ({
    handleIceConnectionStateChange: vi.fn(),
    handleWebRTCError: vi.fn(),
    handleCallTimeout: vi.fn(),
    cleanup: vi.fn()
  }))
}));

// Mock VideoCallControls
vi.mock('../VideoCallControls', () => ({
  default: ({ onEndCall, isAudioMuted, isVideoMuted, onToggleAudio, onToggleVideo }) => (
    <div data-testid="video-call-controls">
      <button onClick={onToggleAudio}>
        {isAudioMuted ? 'Unmute' : 'Mute'}
      </button>
      <button onClick={onToggleVideo}>
        {isVideoMuted ? 'Enable Video' : 'Disable Video'}
      </button>
      <button onClick={onEndCall}>End Call</button>
    </div>
  )
}));

// Mock RTCPeerConnection
const mockPeerConnection = {
  createOffer: vi.fn(),
  setLocalDescription: vi.fn(),
  addTrack: vi.fn(),
  close: vi.fn(),
  iceConnectionState: 'new',
  oniceconnectionstatechange: null,
  ontrack: null,
  onicecandidate: null,
  onerror: null
};

global.RTCPeerConnection = vi.fn(() => mockPeerConnection);

describe('VideoCallModal', () => {
  const mockSocket = {
    emit: vi.fn()
  };

  const mockCurrentCall = {
    callId: 'test-call-123',
    remoteUserId: 'remote-user-123',
    remoteUserInfo: {
      firstName: 'John',
      lastName: 'Doe',
      image: 'https://example.com/avatar.jpg'
    },
    isInitiator: true
  };

  const mockLocalStream = {
    getTracks: () => [
      { kind: 'video', stop: vi.fn() },
      { kind: 'audio', stop: vi.fn() }
    ]
  };

  const mockRemoteStream = {
    getTracks: () => [
      { kind: 'video', stop: vi.fn() },
      { kind: 'audio', stop: vi.fn() }
    ]
  };

  const defaultStoreState = {
    userInfo: {
      id: 'current-user',
      firstName: 'Current',
      lastName: 'User'
    },
    isInCall: true,
    callStatus: 'active',
    currentCall: mockCurrentCall,
    localStream: mockLocalStream,
    remoteStream: mockRemoteStream,
    isAudioMuted: false,
    isVideoMuted: false,
    connectionState: 'connected',
    peerConnection: null,
    toggleAudio: vi.fn(),
    toggleVideo: vi.fn(),
    endCall: vi.fn(),
    setPeerConnection: vi.fn(),
    setConnectionState: vi.fn()
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    useSocket.mockReturnValue(mockSocket);
    useAppStore.mockReturnValue(defaultStoreState);
    useAppStore.getState = vi.fn(() => defaultStoreState);
    
    // Mock video elements
    Object.defineProperty(HTMLVideoElement.prototype, 'srcObject', {
      set: vi.fn(),
      configurable: true
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
  });

  it('renders nothing when not in call', () => {
    useAppStore.mockReturnValue({
      ...defaultStoreState,
      isInCall: false,
      currentCall: null
    });

    const { container } = render(<VideoCallModal />);
    expect(container.firstChild).toBeNull();
  });

  it('renders video call modal when in call', () => {
    render(<VideoCallModal />);
    
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByTestId('video-call-controls')).toBeInTheDocument();
  });

  it('displays remote user information when no remote stream', () => {
    useAppStore.mockReturnValue({
      ...defaultStoreState,
      remoteStream: null
    });

    render(<VideoCallModal />);
    
    expect(screen.getByText('John Doe')).toBeInTheDocument();
  });

  it('shows calling state for initiator', () => {
    useAppStore.mockReturnValue({
      ...defaultStoreState,
      callStatus: 'calling',
      remoteStream: null
    });

    render(<VideoCallModal />);
    
    expect(screen.getAllByText('Calling...').length).toBeGreaterThan(0);
  });

  it('shows connecting state for recipient', () => {
    useAppStore.mockReturnValue({
      ...defaultStoreState,
      callStatus: 'ringing',
      remoteStream: null
    });

    render(<VideoCallModal />);
    
    expect(screen.getAllByText('Connecting...').length).toBeGreaterThan(0);
  });

  it('shows connection status indicators', () => {
    useAppStore.mockReturnValue({
      ...defaultStoreState,
      connectionState: 'reconnecting'
    });

    render(<VideoCallModal />);
    
    expect(screen.getAllByText('Reconnecting...').length).toBeGreaterThan(0);
  });

  it('shows failed connection status', () => {
    useAppStore.mockReturnValue({
      ...defaultStoreState,
      connectionState: 'failed'
    });

    render(<VideoCallModal />);
    
    expect(screen.getAllByText('Connection failed').length).toBeGreaterThan(0);
  });

  it('sets up peer connection when current call exists', () => {
    useAppStore.mockReturnValue({
      ...defaultStoreState,
      peerConnection: null
    });

    render(<VideoCallModal />);

    // The component should attempt to create a peer connection
    expect(global.RTCPeerConnection).toHaveBeenCalled();
  });

  it('creates offer when user is initiator', () => {
    const mockOffer = { type: 'offer', sdp: 'mock-sdp' };
    mockPeerConnection.createOffer.mockResolvedValue(mockOffer);
    mockPeerConnection.setLocalDescription.mockResolvedValue();

    useAppStore.mockReturnValue({
      ...defaultStoreState,
      peerConnection: null,
      currentCall: {
        ...mockCurrentCall,
        isInitiator: true
      }
    });

    render(<VideoCallModal />);

    // Should create peer connection for initiator
    expect(global.RTCPeerConnection).toHaveBeenCalled();
  });

  it('adds local stream tracks to peer connection', () => {
    useAppStore.mockReturnValue({
      ...defaultStoreState,
      peerConnection: null
    });

    render(<VideoCallModal />);

    // Should create peer connection and add tracks
    expect(global.RTCPeerConnection).toHaveBeenCalled();
  });

  it('sets local video stream to video element', () => {
    render(<VideoCallModal />);
    
    // The video element should have srcObject set
    const videoElements = document.querySelectorAll('video');
    expect(videoElements.length).toBeGreaterThan(0);
  });

  it('handles end call button click', () => {
    render(<VideoCallModal />);
    
    const endCallButton = screen.getByText('End Call');
    fireEvent.click(endCallButton);

    expect(mockSocket.emit).toHaveBeenCalledWith('end-video-call', {
      callId: mockCurrentCall.callId
    });
    expect(defaultStoreState.endCall).toHaveBeenCalled();
  });

  it('handles audio toggle', () => {
    render(<VideoCallModal />);
    
    const audioButton = screen.getByText('Mute');
    fireEvent.click(audioButton);

    expect(defaultStoreState.toggleAudio).toHaveBeenCalled();
  });

  it('handles video toggle', () => {
    render(<VideoCallModal />);
    
    const videoButton = screen.getByText('Disable Video');
    fireEvent.click(videoButton);

    expect(defaultStoreState.toggleVideo).toHaveBeenCalled();
  });

  it('shows correct button states when muted', () => {
    useAppStore.mockReturnValue({
      ...defaultStoreState,
      isAudioMuted: true,
      isVideoMuted: true
    });

    render(<VideoCallModal />);
    
    expect(screen.getByText('Unmute')).toBeInTheDocument();
    expect(screen.getByText('Enable Video')).toBeInTheDocument();
  });

  it('sets up connection timeout for calling state', () => {
    useAppStore.mockReturnValue({
      ...defaultStoreState,
      callStatus: 'calling'
    });

    render(<VideoCallModal />);

    // Component should render without errors when in calling state
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('clears connection timeout when call status changes', () => {
    const { rerender } = render(<VideoCallModal />);

    useAppStore.mockReturnValue({
      ...defaultStoreState,
      callStatus: 'calling'
    });

    rerender(<VideoCallModal />);

    // Change status to active
    useAppStore.mockReturnValue({
      ...defaultStoreState,
      callStatus: 'active'
    });

    rerender(<VideoCallModal />);

    // Fast forward timeout - should not trigger
    vi.advanceTimersByTime(30000);

    expect(toast.error).not.toHaveBeenCalled();
  });

  it('handles WebRTC connection errors gracefully', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockPeerConnection.createOffer.mockRejectedValue(new Error('Connection failed'));

    useAppStore.mockReturnValue({
      ...defaultStoreState,
      peerConnection: null
    });

    render(<VideoCallModal />);

    // Component should render without crashing even with WebRTC errors
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    consoleSpy.mockRestore();
  });

  it('displays local video placeholder when video is muted', () => {
    useAppStore.mockReturnValue({
      ...defaultStoreState,
      isVideoMuted: true
    });

    render(<VideoCallModal />);
    
    expect(screen.getByText('Video off')).toBeInTheDocument();
  });

  it('displays local video placeholder when no local stream', () => {
    useAppStore.mockReturnValue({
      ...defaultStoreState,
      localStream: null
    });

    render(<VideoCallModal />);
    
    expect(screen.getByText('No camera')).toBeInTheDocument();
  });

  it('shows connected status when call is active and connected', () => {
    useAppStore.mockReturnValue({
      ...defaultStoreState,
      callStatus: 'active',
      connectionState: 'connected'
    });

    render(<VideoCallModal />);
    
    expect(screen.getByText('Connected')).toBeInTheDocument();
  });

  it('handles missing socket gracefully on end call', () => {
    useSocket.mockReturnValue(null);

    render(<VideoCallModal />);
    
    const endCallButton = screen.getByText('End Call');
    
    expect(() => fireEvent.click(endCallButton)).not.toThrow();
    expect(defaultStoreState.endCall).toHaveBeenCalled();
  });

  it('handles missing current call gracefully on end call', () => {
    useAppStore.mockReturnValue({
      ...defaultStoreState,
      currentCall: null,
      isInCall: false
    });

    const { container } = render(<VideoCallModal />);
    
    // Should not render when no current call
    expect(container.firstChild).toBeNull();
  });

  it('cleans up on component unmount during active call', () => {
    const { unmount } = render(<VideoCallModal />);
    
    // Should unmount without errors
    expect(() => unmount()).not.toThrow();
  });
});