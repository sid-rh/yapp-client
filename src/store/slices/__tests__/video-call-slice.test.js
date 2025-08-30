import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createVideoCallSlice } from '../video-call-slice';

describe('VideoCallSlice', () => {
  let store;
  let mockSet;
  let mockGet;

  beforeEach(() => {
    mockSet = vi.fn();
    mockGet = vi.fn();
    store = createVideoCallSlice(mockSet, mockGet);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('initial state', () => {
    it('should have correct initial state', () => {
      expect(store.isInCall).toBe(false);
      expect(store.callStatus).toBe('idle');
      expect(store.currentCall).toBe(null);
      expect(store.incomingCall).toBe(null);
      expect(store.localStream).toBe(null);
      expect(store.remoteStream).toBe(null);
      expect(store.isAudioMuted).toBe(false);
      expect(store.isVideoMuted).toBe(false);
      expect(store.peerConnection).toBe(null);
      expect(store.connectionState).toBe('disconnected');
      expect(store.lastError).toBe(null);
      expect(store.retryCount).toBe(0);
      expect(store.maxRetries).toBe(3);
    });
  });

  describe('setCallStatus', () => {
    it('should update call status', () => {
      store.setCallStatus('calling');
      expect(mockSet).toHaveBeenCalledWith({ callStatus: 'calling' });
    });
  });

  describe('setCurrentCall', () => {
    it('should set current call and update isInCall to true', () => {
      const callData = {
        callId: 'test-call',
        remoteUserId: 'user-123',
        remoteUserInfo: { name: 'Test User' },
        isInitiator: true
      };

      store.setCurrentCall(callData);
      
      expect(mockSet).toHaveBeenCalledWith({
        currentCall: callData,
        isInCall: true
      });
    });

    it('should set isInCall to false when currentCall is null', () => {
      store.setCurrentCall(null);
      
      expect(mockSet).toHaveBeenCalledWith({
        currentCall: null,
        isInCall: false
      });
    });
  });

  describe('setIncomingCall', () => {
    it('should set incoming call data', () => {
      const incomingCallData = {
        callId: 'incoming-call',
        callerInfo: { name: 'Caller' }
      };

      store.setIncomingCall(incomingCallData);
      
      expect(mockSet).toHaveBeenCalledWith({ incomingCall: incomingCallData });
    });
  });

  describe('setLocalStream', () => {
    it('should set local media stream', () => {
      const mockStream = { id: 'local-stream' };
      
      store.setLocalStream(mockStream);
      
      expect(mockSet).toHaveBeenCalledWith({ localStream: mockStream });
    });
  });

  describe('setRemoteStream', () => {
    it('should set remote media stream', () => {
      const mockStream = { id: 'remote-stream' };
      
      store.setRemoteStream(mockStream);
      
      expect(mockSet).toHaveBeenCalledWith({ remoteStream: mockStream });
    });
  });

  describe('setPeerConnection', () => {
    it('should set peer connection', () => {
      const mockPeerConnection = { id: 'peer-connection' };
      
      store.setPeerConnection(mockPeerConnection);
      
      expect(mockSet).toHaveBeenCalledWith({ peerConnection: mockPeerConnection });
    });
  });

  describe('toggleAudio', () => {
    it('should toggle audio mute state and enable audio track', () => {
      const mockAudioTrack = { enabled: false };
      const mockLocalStream = {
        getAudioTracks: () => [mockAudioTrack]
      };

      mockGet.mockReturnValue({
        localStream: mockLocalStream,
        isAudioMuted: true
      });

      store.toggleAudio();

      expect(mockAudioTrack.enabled).toBe(true);
      expect(mockSet).toHaveBeenCalledWith({ isAudioMuted: false });
    });

    it('should toggle audio mute state and disable audio track', () => {
      const mockAudioTrack = { enabled: true };
      const mockLocalStream = {
        getAudioTracks: () => [mockAudioTrack]
      };

      mockGet.mockReturnValue({
        localStream: mockLocalStream,
        isAudioMuted: false
      });

      store.toggleAudio();

      expect(mockAudioTrack.enabled).toBe(false);
      expect(mockSet).toHaveBeenCalledWith({ isAudioMuted: true });
    });

    it('should handle missing local stream gracefully', () => {
      mockGet.mockReturnValue({
        localStream: null,
        isAudioMuted: false
      });

      expect(() => store.toggleAudio()).not.toThrow();
    });

    it('should handle missing audio track gracefully', () => {
      const mockLocalStream = {
        getAudioTracks: () => []
      };

      mockGet.mockReturnValue({
        localStream: mockLocalStream,
        isAudioMuted: false
      });

      expect(() => store.toggleAudio()).not.toThrow();
    });
  });

  describe('toggleVideo', () => {
    it('should toggle video mute state and enable video track', () => {
      const mockVideoTrack = { enabled: false };
      const mockLocalStream = {
        getVideoTracks: () => [mockVideoTrack]
      };

      mockGet.mockReturnValue({
        localStream: mockLocalStream,
        isVideoMuted: true
      });

      store.toggleVideo();

      expect(mockVideoTrack.enabled).toBe(true);
      expect(mockSet).toHaveBeenCalledWith({ isVideoMuted: false });
    });

    it('should toggle video mute state and disable video track', () => {
      const mockVideoTrack = { enabled: true };
      const mockLocalStream = {
        getVideoTracks: () => [mockVideoTrack]
      };

      mockGet.mockReturnValue({
        localStream: mockLocalStream,
        isVideoMuted: false
      });

      store.toggleVideo();

      expect(mockVideoTrack.enabled).toBe(false);
      expect(mockSet).toHaveBeenCalledWith({ isVideoMuted: true });
    });

    it('should handle missing local stream gracefully', () => {
      mockGet.mockReturnValue({
        localStream: null,
        isVideoMuted: false
      });

      expect(() => store.toggleVideo()).not.toThrow();
    });

    it('should handle missing video track gracefully', () => {
      const mockLocalStream = {
        getVideoTracks: () => []
      };

      mockGet.mockReturnValue({
        localStream: mockLocalStream,
        isVideoMuted: false
      });

      expect(() => store.toggleVideo()).not.toThrow();
    });
  });

  describe('error handling actions', () => {
    it('should set connection state', () => {
      store.setConnectionState('connecting');
      expect(mockSet).toHaveBeenCalledWith({ connectionState: 'connecting' });
    });

    it('should set last error', () => {
      const error = new Error('Test error');
      store.setLastError(error);
      expect(mockSet).toHaveBeenCalledWith({ lastError: error });
    });

    it('should increment retry count', () => {
      mockGet.mockReturnValue({ retryCount: 1 });
      
      store.incrementRetryCount();
      
      expect(mockSet).toHaveBeenCalledWith({ retryCount: 2 });
    });

    it('should reset retry count', () => {
      store.resetRetryCount();
      expect(mockSet).toHaveBeenCalledWith({ retryCount: 0 });
    });

    it('should handle call error', () => {
      const error = new Error('Call error');
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      
      store.handleCallError(error, 'test context');
      
      expect(consoleSpy).toHaveBeenCalledWith('Video call error test context:', error);
      expect(mockSet).toHaveBeenCalledWith({
        lastError: error,
        connectionState: 'failed'
      });
      
      consoleSpy.mockRestore();
    });
  });
});