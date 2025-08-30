import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { 
  setupWebRTCMocks, 
  cleanupWebRTCMocks, 
  createMockVideoCallScenario,
  MockRTCPeerConnection,
  MockMediaStream,
  MockMediaStreamTrack
} from './webrtc-mocks';

describe('WebRTC Integration Tests', () => {
  let mocks;

  beforeEach(() => {
    mocks = setupWebRTCMocks();
  });

  afterEach(() => {
    cleanupWebRTCMocks();
    vi.clearAllMocks();
  });

  describe('MediaStream and MediaStreamTrack', () => {
    it('should create media stream with tracks', () => {
      const videoTrack = new MockMediaStreamTrack('video', 'test-camera');
      const audioTrack = new MockMediaStreamTrack('audio', 'test-microphone');
      const stream = new MockMediaStream([videoTrack, audioTrack]);

      expect(stream.getTracks()).toHaveLength(2);
      expect(stream.getVideoTracks()).toHaveLength(1);
      expect(stream.getAudioTracks()).toHaveLength(1);
      expect(stream.getVideoTracks()[0]).toBe(videoTrack);
      expect(stream.getAudioTracks()[0]).toBe(audioTrack);
    });

    it('should handle track operations', () => {
      const track = new MockMediaStreamTrack('video');
      const stream = new MockMediaStream();

      expect(track.enabled).toBe(true);
      expect(track.readyState).toBe('live');

      stream.addTrack(track);
      expect(stream.getTracks()).toContain(track);

      track.stop();
      expect(track.readyState).toBe('ended');

      stream.removeTrack(track);
      expect(stream.getTracks()).not.toContain(track);
    });

    it('should clone streams and tracks', () => {
      const originalTrack = new MockMediaStreamTrack('video');
      const originalStream = new MockMediaStream([originalTrack]);

      const clonedStream = originalStream.clone();
      const clonedTrack = clonedStream.getVideoTracks()[0];

      expect(clonedStream.id).not.toBe(originalStream.id);
      expect(clonedTrack.id).not.toBe(originalTrack.id);
      expect(clonedTrack.kind).toBe(originalTrack.kind);
      expect(clonedTrack.enabled).toBe(originalTrack.enabled);
    });
  });

  describe('getUserMedia Mock', () => {
    it('should return stream with requested tracks', async () => {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true
      });

      expect(stream).toBeInstanceOf(MockMediaStream);
      expect(stream.getVideoTracks()).toHaveLength(1);
      expect(stream.getAudioTracks()).toHaveLength(1);
      expect(stream.getVideoTracks()[0].kind).toBe('video');
      expect(stream.getAudioTracks()[0].kind).toBe('audio');
    });

    it('should return only video stream when audio not requested', async () => {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: false
      });

      expect(stream.getVideoTracks()).toHaveLength(1);
      expect(stream.getAudioTracks()).toHaveLength(0);
    });

    it('should return only audio stream when video not requested', async () => {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: false,
        audio: true
      });

      expect(stream.getVideoTracks()).toHaveLength(0);
      expect(stream.getAudioTracks()).toHaveLength(1);
    });

    it('should handle getUserMedia errors', async () => {
      const error = new Error('Permission denied');
      error.name = 'NotAllowedError';
      mocks.mockGetUserMedia.mockRejectedValue(error);

      await expect(
        navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      ).rejects.toThrow('Permission denied');
    });
  });

  describe('RTCPeerConnection Mock', () => {
    let pc;

    beforeEach(() => {
      pc = new MockRTCPeerConnection();
    });

    afterEach(() => {
      if (!pc.closed) {
        pc.close();
      }
    });

    it('should initialize with correct default state', () => {
      expect(pc.signalingState).toBe('stable');
      expect(pc.iceConnectionState).toBe('new');
      expect(pc.connectionState).toBe('new');
      expect(pc.localDescription).toBe(null);
      expect(pc.remoteDescription).toBe(null);
    });

    it('should create and set local offer', async () => {
      const offer = await pc.createOffer();
      
      expect(offer.type).toBe('offer');
      expect(offer.sdp).toContain('v=0');
      
      await pc.setLocalDescription(offer);
      
      expect(pc.localDescription).toBe(offer);
      expect(pc.signalingState).toBe('have-local-offer');
    });

    it('should create and set answer after remote offer', async () => {
      const offer = {
        type: 'offer',
        sdp: 'v=0\r\no=- 123 2 IN IP4 127.0.0.1\r\n'
      };
      
      await pc.setRemoteDescription(offer);
      expect(pc.signalingState).toBe('have-remote-offer');
      
      const answer = await pc.createAnswer();
      expect(answer.type).toBe('answer');
      
      await pc.setLocalDescription(answer);
      expect(pc.signalingState).toBe('stable');
    });

    it('should handle track addition and removal', () => {
      const track = new MockMediaStreamTrack('video');
      const stream = new MockMediaStream([track]);
      
      const sender = pc.addTrack(track, stream);
      
      expect(pc.getSenders()).toContain(sender);
      expect(sender.track).toBe(track);
      
      pc.removeTrack(sender);
      
      expect(pc.getSenders()).not.toContain(sender);
    });

    it('should emit ICE candidates after setting local description', async () => {
      const candidateHandler = vi.fn();
      pc.onicecandidate = candidateHandler;
      
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      
      // Wait for ICE candidate gathering
      await new Promise(resolve => setTimeout(resolve, 200));
      
      expect(candidateHandler).toHaveBeenCalled();
      expect(candidateHandler).toHaveBeenCalledWith(
        expect.objectContaining({
          candidate: expect.objectContaining({
            candidate: expect.stringContaining('candidate:')
          })
        })
      );
    });

    it('should simulate connection establishment', async () => {
      const connectionStateHandler = vi.fn();
      const iceConnectionStateHandler = vi.fn();
      
      pc.onconnectionstatechange = connectionStateHandler;
      pc.oniceconnectionstatechange = iceConnectionStateHandler;
      
      const offer = {
        type: 'offer',
        sdp: 'v=0\r\no=- 123 2 IN IP4 127.0.0.1\r\n'
      };
      
      await pc.setRemoteDescription(offer);
      
      // Wait for connection establishment simulation
      await new Promise(resolve => setTimeout(resolve, 150));
      
      expect(pc.iceConnectionState).toBe('connected');
      expect(pc.connectionState).toBe('connected');
      expect(iceConnectionStateHandler).toHaveBeenCalled();
      expect(connectionStateHandler).toHaveBeenCalled();
    });

    it('should simulate remote track reception', async () => {
      const trackHandler = vi.fn();
      pc.ontrack = trackHandler;
      
      const localTrack = new MockMediaStreamTrack('video');
      pc.addTrack(localTrack, new MockMediaStream([localTrack]));
      
      // Wait for remote track simulation
      await new Promise(resolve => setTimeout(resolve, 250));
      
      expect(trackHandler).toHaveBeenCalled();
      expect(trackHandler).toHaveBeenCalledWith(
        expect.objectContaining({
          track: expect.any(MockMediaStreamTrack),
          streams: expect.arrayContaining([expect.any(MockMediaStream)])
        })
      );
    });

    it('should handle connection failures', () => {
      const connectionStateHandler = vi.fn();
      const iceConnectionStateHandler = vi.fn();
      
      pc.onconnectionstatechange = connectionStateHandler;
      pc.oniceconnectionstatechange = iceConnectionStateHandler;
      
      pc.simulateConnectionFailure();
      
      expect(pc.iceConnectionState).toBe('failed');
      expect(pc.connectionState).toBe('failed');
      expect(iceConnectionStateHandler).toHaveBeenCalled();
      expect(connectionStateHandler).toHaveBeenCalled();
    });

    it('should handle disconnection and reconnection', () => {
      const connectionStateHandler = vi.fn();
      const iceConnectionStateHandler = vi.fn();
      
      pc.onconnectionstatechange = connectionStateHandler;
      pc.oniceconnectionstatechange = iceConnectionStateHandler;
      
      // Simulate disconnection
      pc.simulateDisconnection();
      
      expect(pc.iceConnectionState).toBe('disconnected');
      expect(pc.connectionState).toBe('disconnected');
      
      // Simulate reconnection
      pc.simulateReconnection();
      
      expect(pc.iceConnectionState).toBe('connected');
      expect(pc.connectionState).toBe('connected');
      
      expect(iceConnectionStateHandler).toHaveBeenCalledTimes(2);
      expect(connectionStateHandler).toHaveBeenCalledTimes(2);
    });

    it('should close connection properly', () => {
      const connectionStateHandler = vi.fn();
      pc.onconnectionstatechange = connectionStateHandler;
      
      pc.close();
      
      expect(pc.closed).toBe(true);
      expect(pc.iceConnectionState).toBe('closed');
      expect(pc.connectionState).toBe('closed');
      expect(pc.signalingState).toBe('closed');
      expect(pc.getSenders()).toHaveLength(0);
      expect(pc.getReceivers()).toHaveLength(0);
      expect(connectionStateHandler).toHaveBeenCalled();
    });

    it('should provide stats', async () => {
      const stats = await pc.getStats();
      
      expect(stats).toBeInstanceOf(Map);
      expect(stats.size).toBeGreaterThan(0);
      
      const videoInboundStats = Array.from(stats.values()).find(
        stat => stat.type === 'inbound-rtp' && stat.kind === 'video'
      );
      
      expect(videoInboundStats).toBeDefined();
      expect(videoInboundStats.bytesReceived).toBeGreaterThan(0);
    });

    it('should handle invalid state transitions', async () => {
      // Try to create answer without remote offer
      await expect(pc.createAnswer()).rejects.toThrow('Invalid state for createAnswer');
      
      // Set remote description to answer without local offer
      const answer = {
        type: 'answer',
        sdp: 'v=0\r\no=- 123 2 IN IP4 127.0.0.1\r\n'
      };
      
      // This should work in our mock (simplified state machine)
      await expect(pc.setRemoteDescription(answer)).resolves.not.toThrow();
    });
  });

  describe('Complete WebRTC Call Simulation', () => {
    it('should simulate complete peer-to-peer connection', async () => {
      const caller = new MockRTCPeerConnection();
      const callee = new MockRTCPeerConnection();
      
      // Set up event handlers
      const callerIceCandidates = [];
      const calleeIceCandidates = [];
      
      caller.onicecandidate = (event) => {
        if (event.candidate) {
          callerIceCandidates.push(event.candidate);
          callee.addIceCandidate(event.candidate);
        }
      };
      
      callee.onicecandidate = (event) => {
        if (event.candidate) {
          calleeIceCandidates.push(event.candidate);
          caller.addIceCandidate(event.candidate);
        }
      };
      
      // Add media tracks
      const callerStream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true
      });
      
      const calleeStream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true
      });
      
      callerStream.getTracks().forEach(track => {
        caller.addTrack(track, callerStream);
      });
      
      calleeStream.getTracks().forEach(track => {
        callee.addTrack(track, calleeStream);
      });
      
      // Signaling process
      const offer = await caller.createOffer();
      await caller.setLocalDescription(offer);
      await callee.setRemoteDescription(offer);
      
      const answer = await callee.createAnswer();
      await callee.setLocalDescription(answer);
      await caller.setRemoteDescription(answer);
      
      // Wait for connection establishment
      await new Promise(resolve => setTimeout(resolve, 300));
      
      // Verify connection
      expect(caller.iceConnectionState).toBe('connected');
      expect(callee.iceConnectionState).toBe('connected');
      expect(caller.signalingState).toBe('stable');
      expect(callee.signalingState).toBe('stable');
      
      // Verify tracks were exchanged
      expect(caller.getSenders()).toHaveLength(2);
      expect(callee.getSenders()).toHaveLength(2);
      expect(caller.getReceivers()).toHaveLength(2);
      expect(callee.getReceivers()).toHaveLength(2);
      
      // Clean up
      caller.close();
      callee.close();
    });
  });

  describe('Video Call Scenario Testing', () => {
    it('should create complete video call scenario', () => {
      const scenario = createMockVideoCallScenario({
        isInitiator: true,
        hasVideo: true,
        hasAudio: true,
        connectionState: 'connected',
        callStatus: 'active'
      });
      
      expect(scenario.localStream).toBeInstanceOf(MockMediaStream);
      expect(scenario.remoteStream).toBeInstanceOf(MockMediaStream);
      expect(scenario.peerConnection).toBeInstanceOf(MockRTCPeerConnection);
      expect(scenario.currentCall.isInitiator).toBe(true);
      expect(scenario.callStatus).toBe('active');
      expect(scenario.isInCall).toBe(true);
      expect(scenario.connectionState).toBe('connected');
      
      expect(scenario.localStream.getVideoTracks()).toHaveLength(1);
      expect(scenario.localStream.getAudioTracks()).toHaveLength(1);
      expect(scenario.remoteStream.getVideoTracks()).toHaveLength(1);
      expect(scenario.remoteStream.getAudioTracks()).toHaveLength(1);
    });

    it('should create audio-only call scenario', () => {
      const scenario = createMockVideoCallScenario({
        hasVideo: false,
        hasAudio: true
      });
      
      expect(scenario.localStream.getVideoTracks()).toHaveLength(0);
      expect(scenario.localStream.getAudioTracks()).toHaveLength(1);
      expect(scenario.remoteStream.getVideoTracks()).toHaveLength(0);
      expect(scenario.remoteStream.getAudioTracks()).toHaveLength(1);
    });

    it('should create failed connection scenario', () => {
      const scenario = createMockVideoCallScenario({
        connectionState: 'failed'
      });
      
      expect(scenario.peerConnection.iceConnectionState).toBe('failed');
      expect(scenario.peerConnection.connectionState).toBe('failed');
      expect(scenario.connectionState).toBe('failed');
    });
  });

  describe('Device Enumeration', () => {
    it('should enumerate media devices', async () => {
      const devices = await navigator.mediaDevices.enumerateDevices();
      
      expect(devices).toHaveLength(2);
      expect(devices[0].kind).toBe('videoinput');
      expect(devices[0].label).toBe('Mock Camera');
      expect(devices[1].kind).toBe('audioinput');
      expect(devices[1].label).toBe('Mock Microphone');
    });

    it('should provide supported constraints', () => {
      const constraints = navigator.mediaDevices.getSupportedConstraints();
      
      expect(constraints.width).toBe(true);
      expect(constraints.height).toBe(true);
      expect(constraints.frameRate).toBe(true);
      expect(constraints.echoCancellation).toBe(true);
    });
  });

  describe('Track Capabilities and Settings', () => {
    it('should provide video track capabilities', () => {
      const videoTrack = new MockMediaStreamTrack('video');
      const capabilities = videoTrack.getCapabilities();
      
      expect(capabilities.width).toBeDefined();
      expect(capabilities.height).toBeDefined();
      expect(capabilities.frameRate).toBeDefined();
      expect(capabilities.width.min).toBe(320);
      expect(capabilities.width.max).toBe(1920);
    });

    it('should provide audio track capabilities', () => {
      const audioTrack = new MockMediaStreamTrack('audio');
      const capabilities = audioTrack.getCapabilities();
      
      expect(capabilities.sampleRate).toBeDefined();
      expect(capabilities.channelCount).toBeDefined();
      expect(capabilities.sampleRate.min).toBe(8000);
      expect(capabilities.sampleRate.max).toBe(48000);
    });

    it('should provide track settings', () => {
      const videoTrack = new MockMediaStreamTrack('video');
      const settings = videoTrack.getSettings();
      
      expect(settings.width).toBe(1280);
      expect(settings.height).toBe(720);
      expect(settings.frameRate).toBe(30);
    });
  });
});