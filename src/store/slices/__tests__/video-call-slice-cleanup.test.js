import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createVideoCallSlice } from '../video-call-slice';

describe('VideoCallSlice Cleanup', () => {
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

  describe('endCall cleanup', () => {
    it('should properly clean up media streams and peer connection', () => {
      const mockLocalTrack1 = { stop: vi.fn() };
      const mockLocalTrack2 = { stop: vi.fn() };
      const mockRemoteTrack1 = { stop: vi.fn() };
      const mockRemoteTrack2 = { stop: vi.fn() };
      
      const mockSender = { track: mockLocalTrack1 };
      const mockTransceiver = { stop: vi.fn() };
      
      const mockLocalStream = {
        getTracks: () => [mockLocalTrack1, mockLocalTrack2]
      };
      
      const mockRemoteStream = {
        getTracks: () => [mockRemoteTrack1, mockRemoteTrack2]
      };
      
      const mockPeerConnection = {
        getSenders: () => [mockSender],
        removeTrack: vi.fn(),
        getTransceivers: () => [mockTransceiver],
        close: vi.fn()
      };

      mockGet.mockReturnValue({
        localStream: mockLocalStream,
        remoteStream: mockRemoteStream,
        peerConnection: mockPeerConnection
      });

      store.endCall();

      // Verify local stream tracks are stopped
      expect(mockLocalTrack1.stop).toHaveBeenCalled();
      expect(mockLocalTrack2.stop).toHaveBeenCalled();

      // Verify remote stream tracks are stopped
      expect(mockRemoteTrack1.stop).toHaveBeenCalled();
      expect(mockRemoteTrack2.stop).toHaveBeenCalled();

      // Verify tracks are removed from peer connection
      expect(mockPeerConnection.removeTrack).toHaveBeenCalledWith(mockSender);

      // Verify transceivers are stopped
      expect(mockTransceiver.stop).toHaveBeenCalled();

      // Verify peer connection is closed
      expect(mockPeerConnection.close).toHaveBeenCalled();

      // Verify state is reset
      expect(mockSet).toHaveBeenCalledWith({
        isInCall: false,
        callStatus: 'idle',
        currentCall: null,
        incomingCall: null,
        localStream: null,
        remoteStream: null,
        isAudioMuted: false,
        isVideoMuted: false,
        peerConnection: null,
        connectionState: 'disconnected',
        lastError: null,
        retryCount: 0
      });
    });

    it('should handle missing streams gracefully', () => {
      mockGet.mockReturnValue({
        localStream: null,
        remoteStream: null,
        peerConnection: null
      });

      expect(() => store.endCall()).not.toThrow();
      
      expect(mockSet).toHaveBeenCalledWith({
        isInCall: false,
        callStatus: 'idle',
        currentCall: null,
        incomingCall: null,
        localStream: null,
        remoteStream: null,
        isAudioMuted: false,
        isVideoMuted: false,
        peerConnection: null,
        connectionState: 'disconnected',
        lastError: null,
        retryCount: 0
      });
    });
  });

  describe('resetCallState cleanup', () => {
    it('should thoroughly clean up all resources and event listeners', () => {
      const mockLocalTrack = { stop: vi.fn() };
      const mockRemoteTrack = { stop: vi.fn() };
      const mockSender = { track: mockLocalTrack };
      const mockTransceiver = { stop: vi.fn() };
      
      const mockLocalStream = {
        getTracks: () => [mockLocalTrack]
      };
      
      const mockRemoteStream = {
        getTracks: () => [mockRemoteTrack]
      };
      
      const mockPeerConnection = {
        getSenders: () => [mockSender],
        removeTrack: vi.fn(),
        getTransceivers: () => [mockTransceiver],
        close: vi.fn(),
        oniceconnectionstatechange: vi.fn(),
        ontrack: vi.fn(),
        onicecandidate: vi.fn(),
        onerror: vi.fn(),
        onconnectionstatechange: vi.fn(),
        ondatachannel: vi.fn()
      };

      mockGet.mockReturnValue({
        localStream: mockLocalStream,
        remoteStream: mockRemoteStream,
        peerConnection: mockPeerConnection
      });

      store.resetCallState();

      // Verify all event listeners are removed
      expect(mockPeerConnection.oniceconnectionstatechange).toBe(null);
      expect(mockPeerConnection.ontrack).toBe(null);
      expect(mockPeerConnection.onicecandidate).toBe(null);
      expect(mockPeerConnection.onerror).toBe(null);
      expect(mockPeerConnection.onconnectionstatechange).toBe(null);
      expect(mockPeerConnection.ondatachannel).toBe(null);

      // Verify cleanup is performed
      expect(mockLocalTrack.stop).toHaveBeenCalled();
      expect(mockRemoteTrack.stop).toHaveBeenCalled();
      expect(mockPeerConnection.removeTrack).toHaveBeenCalledWith(mockSender);
      expect(mockTransceiver.stop).toHaveBeenCalled();
      expect(mockPeerConnection.close).toHaveBeenCalled();
    });
  });

  describe('emergencyCleanup', () => {
    it('should handle cleanup errors gracefully', () => {
      const mockLocalTrack = { 
        stop: vi.fn().mockImplementation(() => {
          throw new Error('Track stop error');
        })
      };
      
      const mockRemoteTrack = { 
        stop: vi.fn().mockImplementation(() => {
          throw new Error('Track stop error');
        })
      };
      
      const mockLocalStream = {
        getTracks: () => [mockLocalTrack]
      };
      
      const mockRemoteStream = {
        getTracks: () => [mockRemoteTrack]
      };
      
      const mockPeerConnection = {
        close: vi.fn().mockImplementation(() => {
          throw new Error('Peer connection close error');
        }),
        oniceconnectionstatechange: vi.fn(),
        ontrack: vi.fn(),
        onicecandidate: vi.fn(),
        onerror: vi.fn(),
        onconnectionstatechange: vi.fn(),
        ondatachannel: vi.fn()
      };

      mockGet.mockReturnValue({
        localStream: mockLocalStream,
        remoteStream: mockRemoteStream,
        peerConnection: mockPeerConnection
      });

      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      expect(() => store.emergencyCleanup()).not.toThrow();

      // Verify error handling
      expect(consoleSpy).toHaveBeenCalledWith('Error stopping local track:', expect.any(Error));
      expect(consoleSpy).toHaveBeenCalledWith('Error stopping remote track:', expect.any(Error));
      expect(consoleSpy).toHaveBeenCalledWith('Error closing peer connection:', expect.any(Error));

      // Verify state is still reset despite errors
      expect(mockSet).toHaveBeenCalledWith({
        isInCall: false,
        callStatus: 'idle',
        currentCall: null,
        incomingCall: null,
        localStream: null,
        remoteStream: null,
        isAudioMuted: false,
        isVideoMuted: false,
        peerConnection: null,
        connectionState: 'disconnected',
        lastError: null,
        retryCount: 0
      });

      consoleSpy.mockRestore();
      consoleErrorSpy.mockRestore();
    });

    it('should handle null streams and connections', () => {
      mockGet.mockReturnValue({
        localStream: null,
        remoteStream: null,
        peerConnection: null
      });

      expect(() => store.emergencyCleanup()).not.toThrow();
      
      expect(mockSet).toHaveBeenCalledWith({
        isInCall: false,
        callStatus: 'idle',
        currentCall: null,
        incomingCall: null,
        localStream: null,
        remoteStream: null,
        isAudioMuted: false,
        isVideoMuted: false,
        peerConnection: null,
        connectionState: 'disconnected',
        lastError: null,
        retryCount: 0
      });
    });

    it('should handle partial cleanup failures', () => {
      const mockLocalTrack = { stop: vi.fn() };
      const mockRemoteTrack = { 
        stop: vi.fn().mockImplementation(() => {
          throw new Error('Remote track error');
        })
      };
      
      const mockLocalStream = {
        getTracks: () => [mockLocalTrack]
      };
      
      const mockRemoteStream = {
        getTracks: () => [mockRemoteTrack]
      };
      
      const mockPeerConnection = {
        close: vi.fn(),
        oniceconnectionstatechange: vi.fn(),
        ontrack: vi.fn(),
        onicecandidate: vi.fn(),
        onerror: vi.fn(),
        onconnectionstatechange: vi.fn(),
        ondatachannel: vi.fn()
      };

      mockGet.mockReturnValue({
        localStream: mockLocalStream,
        remoteStream: mockRemoteStream,
        peerConnection: mockPeerConnection
      });

      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      store.emergencyCleanup();

      // Verify successful cleanup still happened
      expect(mockLocalTrack.stop).toHaveBeenCalled();
      expect(mockPeerConnection.close).toHaveBeenCalled();
      
      // Verify error was logged
      expect(consoleSpy).toHaveBeenCalledWith('Error stopping remote track:', expect.any(Error));

      consoleSpy.mockRestore();
    });
  });
});