import { vi } from 'vitest';

/**
 * Comprehensive WebRTC mocking utilities for testing video call functionality
 */

// Mock MediaStream
export class MockMediaStream {
  constructor(tracks = []) {
    this.id = `stream-${Math.random().toString(36).substr(2, 9)}`;
    this.tracks = tracks;
    this.active = true;
  }

  getTracks() {
    return this.tracks;
  }

  getAudioTracks() {
    return this.tracks.filter(track => track.kind === 'audio');
  }

  getVideoTracks() {
    return this.tracks.filter(track => track.kind === 'video');
  }

  addTrack(track) {
    this.tracks.push(track);
  }

  removeTrack(track) {
    const index = this.tracks.indexOf(track);
    if (index > -1) {
      this.tracks.splice(index, 1);
    }
  }

  clone() {
    return new MockMediaStream([...this.tracks.map(track => track.clone())]);
  }
}

// Mock MediaStreamTrack
export class MockMediaStreamTrack {
  constructor(kind = 'video', label = 'mock-track') {
    this.id = `track-${Math.random().toString(36).substr(2, 9)}`;
    this.kind = kind;
    this.label = label;
    this.enabled = true;
    this.muted = false;
    this.readyState = 'live';
    this.onended = null;
    this.onmute = null;
    this.onunmute = null;
  }

  stop() {
    this.readyState = 'ended';
    if (this.onended) {
      this.onended();
    }
  }

  clone() {
    const cloned = new MockMediaStreamTrack(this.kind, this.label);
    cloned.enabled = this.enabled;
    cloned.muted = this.muted;
    return cloned;
  }

  getCapabilities() {
    if (this.kind === 'video') {
      return {
        width: { min: 320, max: 1920 },
        height: { min: 240, max: 1080 },
        frameRate: { min: 1, max: 60 }
      };
    }
    return {
      sampleRate: { min: 8000, max: 48000 },
      channelCount: { min: 1, max: 2 }
    };
  }

  getConstraints() {
    return {};
  }

  getSettings() {
    if (this.kind === 'video') {
      return {
        width: 1280,
        height: 720,
        frameRate: 30
      };
    }
    return {
      sampleRate: 48000,
      channelCount: 2
    };
  }
}

// Mock RTCPeerConnection
export class MockRTCPeerConnection {
  constructor(configuration = {}) {
    this.configuration = configuration;
    this.localDescription = null;
    this.remoteDescription = null;
    this.signalingState = 'stable';
    this.iceConnectionState = 'new';
    this.connectionState = 'new';
    this.iceGatheringState = 'new';
    this.canTrickleIceCandidates = true;
    
    // Event handlers
    this.onicecandidate = null;
    this.oniceconnectionstatechange = null;
    this.onsignalingstatechange = null;
    this.onconnectionstatechange = null;
    this.onicegatheringstatechange = null;
    this.ontrack = null;
    this.ondatachannel = null;
    this.onnegotiationneeded = null;
    this.onerror = null;

    // Internal state
    this.senders = [];
    this.receivers = [];
    this.transceivers = [];
    this.dataChannels = [];
    this.stats = new Map();
    this.closed = false;

    // Mock methods
    this.createOffer = vi.fn(this._createOffer.bind(this));
    this.createAnswer = vi.fn(this._createAnswer.bind(this));
    this.setLocalDescription = vi.fn(this._setLocalDescription.bind(this));
    this.setRemoteDescription = vi.fn(this._setRemoteDescription.bind(this));
    this.addTrack = vi.fn(this._addTrack.bind(this));
    this.removeTrack = vi.fn(this._removeTrack.bind(this));
    this.addIceCandidate = vi.fn(this._addIceCandidate.bind(this));
    this.getStats = vi.fn(this._getStats.bind(this));
    this.close = vi.fn(this._close.bind(this));
  }

  async _createOffer(options = {}) {
    if (this.signalingState !== 'stable' && this.signalingState !== 'have-local-offer') {
      throw new Error('Invalid state for createOffer');
    }
    
    return {
      type: 'offer',
      sdp: `v=0\r\no=- ${Date.now()} 2 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\nm=video 9 UDP/TLS/RTP/SAVPF 96\r\na=sendrecv\r\n`
    };
  }

  async _createAnswer(options = {}) {
    if (this.signalingState !== 'have-remote-offer') {
      throw new Error('Invalid state for createAnswer');
    }
    
    return {
      type: 'answer',
      sdp: `v=0\r\no=- ${Date.now()} 2 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\nm=video 9 UDP/TLS/RTP/SAVPF 96\r\na=sendrecv\r\n`
    };
  }

  async _setLocalDescription(description) {
    this.localDescription = description;
    
    if (description.type === 'offer') {
      this.signalingState = 'have-local-offer';
    } else if (description.type === 'answer') {
      this.signalingState = 'stable';
    }
    
    if (this.onsignalingstatechange) {
      this.onsignalingstatechange();
    }

    // Simulate ICE candidate gathering
    setTimeout(() => {
      if (this.onicecandidate && !this.closed) {
        this.onicecandidate({
          candidate: {
            candidate: 'candidate:1 1 UDP 2130706431 192.168.1.1 54400 typ host',
            sdpMLineIndex: 0,
            sdpMid: '0'
          }
        });
        
        // End of candidates
        setTimeout(() => {
          if (this.onicecandidate && !this.closed) {
            this.onicecandidate({ candidate: null });
          }
        }, 100);
      }
    }, 50);
  }

  async _setRemoteDescription(description) {
    this.remoteDescription = description;
    
    if (description.type === 'offer') {
      this.signalingState = 'have-remote-offer';
    } else if (description.type === 'answer') {
      this.signalingState = 'stable';
    }
    
    if (this.onsignalingstatechange) {
      this.onsignalingstatechange();
    }

    // Simulate connection establishment
    setTimeout(() => {
      if (!this.closed) {
        this.iceConnectionState = 'connected';
        this.connectionState = 'connected';
        
        if (this.oniceconnectionstatechange) {
          this.oniceconnectionstatechange();
        }
        if (this.onconnectionstatechange) {
          this.onconnectionstatechange();
        }
      }
    }, 100);
  }

  _addTrack(track, stream) {
    const sender = {
      track,
      transport: null,
      dtmf: null,
      replaceTrack: vi.fn(),
      getParameters: vi.fn(() => ({})),
      setParameters: vi.fn()
    };
    
    const receiver = {
      track: new MockMediaStreamTrack(track.kind, `remote-${track.label}`),
      transport: null
    };

    const transceiver = {
      mid: this.transceivers.length.toString(),
      sender,
      receiver,
      direction: 'sendrecv',
      currentDirection: null,
      stop: vi.fn()
    };

    this.senders.push(sender);
    this.receivers.push(receiver);
    this.transceivers.push(transceiver);

    // Simulate remote track
    setTimeout(() => {
      if (this.ontrack && !this.closed) {
        const remoteStream = new MockMediaStream([receiver.track]);
        this.ontrack({
          track: receiver.track,
          streams: [remoteStream],
          receiver,
          transceiver
        });
      }
    }, 200);

    return sender;
  }

  _removeTrack(sender) {
    const index = this.senders.indexOf(sender);
    if (index > -1) {
      this.senders.splice(index, 1);
      
      // Also remove from transceivers
      const transceiverIndex = this.transceivers.findIndex(t => t.sender === sender);
      if (transceiverIndex > -1) {
        this.transceivers.splice(transceiverIndex, 1);
      }
    }
  }

  async _addIceCandidate(candidate) {
    if (!candidate) return;
    
    // Simulate ICE candidate processing
    return new Promise(resolve => {
      setTimeout(resolve, 10);
    });
  }

  async _getStats(selector = null) {
    const stats = new Map();
    
    // Add some mock stats
    stats.set('RTCInboundRTPVideoStream_1', {
      type: 'inbound-rtp',
      kind: 'video',
      bytesReceived: 1000000,
      packetsReceived: 1000,
      framesDecoded: 500
    });
    
    stats.set('RTCOutboundRTPVideoStream_1', {
      type: 'outbound-rtp',
      kind: 'video',
      bytesSent: 1000000,
      packetsSent: 1000,
      framesEncoded: 500
    });

    return stats;
  }

  _close() {
    this.closed = true;
    this.iceConnectionState = 'closed';
    this.connectionState = 'closed';
    this.signalingState = 'closed';
    
    // Clean up
    this.senders = [];
    this.receivers = [];
    this.transceivers = [];
    this.dataChannels = [];
    
    if (this.oniceconnectionstatechange) {
      this.oniceconnectionstatechange();
    }
    if (this.onconnectionstatechange) {
      this.onconnectionstatechange();
    }
  }

  getSenders() {
    return [...this.senders];
  }

  getReceivers() {
    return [...this.receivers];
  }

  getTransceivers() {
    return [...this.transceivers];
  }

  // Utility methods for testing
  simulateConnectionFailure() {
    this.iceConnectionState = 'failed';
    this.connectionState = 'failed';
    
    if (this.oniceconnectionstatechange) {
      this.oniceconnectionstatechange();
    }
    if (this.onconnectionstatechange) {
      this.onconnectionstatechange();
    }
  }

  simulateDisconnection() {
    this.iceConnectionState = 'disconnected';
    this.connectionState = 'disconnected';
    
    if (this.oniceconnectionstatechange) {
      this.oniceconnectionstatechange();
    }
    if (this.onconnectionstatechange) {
      this.onconnectionstatechange();
    }
  }

  simulateReconnection() {
    this.iceConnectionState = 'connected';
    this.connectionState = 'connected';
    
    if (this.oniceconnectionstatechange) {
      this.oniceconnectionstatechange();
    }
    if (this.onconnectionstatechange) {
      this.onconnectionstatechange();
    }
  }
}

// Mock getUserMedia
export const createMockGetUserMedia = () => {
  return vi.fn(async (constraints = {}) => {
    const tracks = [];
    
    if (constraints.video) {
      tracks.push(new MockMediaStreamTrack('video', 'mock-camera'));
    }
    
    if (constraints.audio) {
      tracks.push(new MockMediaStreamTrack('audio', 'mock-microphone'));
    }
    
    return new MockMediaStream(tracks);
  });
};

// Mock getDisplayMedia for screen sharing
export const createMockGetDisplayMedia = () => {
  return vi.fn(async (constraints = {}) => {
    const tracks = [
      new MockMediaStreamTrack('video', 'mock-screen'),
      new MockMediaStreamTrack('audio', 'mock-system-audio')
    ];
    
    return new MockMediaStream(tracks);
  });
};

// Setup all WebRTC mocks
export const setupWebRTCMocks = () => {
  // Mock global WebRTC APIs
  global.RTCPeerConnection = MockRTCPeerConnection;
  global.MediaStream = MockMediaStream;
  global.MediaStreamTrack = MockMediaStreamTrack;
  
  // Mock navigator.mediaDevices
  const mockGetUserMedia = createMockGetUserMedia();
  const mockGetDisplayMedia = createMockGetDisplayMedia();
  
  Object.defineProperty(navigator, 'mediaDevices', {
    writable: true,
    value: {
      getUserMedia: mockGetUserMedia,
      getDisplayMedia: mockGetDisplayMedia,
      enumerateDevices: vi.fn(async () => [
        {
          deviceId: 'camera1',
          kind: 'videoinput',
          label: 'Mock Camera',
          groupId: 'group1'
        },
        {
          deviceId: 'mic1',
          kind: 'audioinput',
          label: 'Mock Microphone',
          groupId: 'group1'
        }
      ]),
      getSupportedConstraints: vi.fn(() => ({
        width: true,
        height: true,
        frameRate: true,
        facingMode: true,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
      }))
    }
  });

  return {
    mockGetUserMedia,
    mockGetDisplayMedia,
    MockRTCPeerConnection,
    MockMediaStream,
    MockMediaStreamTrack
  };
};

// Cleanup WebRTC mocks
export const cleanupWebRTCMocks = () => {
  delete global.RTCPeerConnection;
  delete global.MediaStream;
  delete global.MediaStreamTrack;
  
  // Reset navigator.mediaDevices instead of deleting it
  if (navigator.mediaDevices) {
    Object.defineProperty(navigator, 'mediaDevices', {
      writable: true,
      value: undefined
    });
  }
};

// Test utilities
export const createMockVideoCallScenario = (options = {}) => {
  const {
    isInitiator = true,
    hasVideo = true,
    hasAudio = true,
    connectionState = 'connected',
    callStatus = 'active'
  } = options;

  const localTracks = [];
  if (hasVideo) localTracks.push(new MockMediaStreamTrack('video'));
  if (hasAudio) localTracks.push(new MockMediaStreamTrack('audio'));
  
  const remoteTracks = [];
  if (hasVideo) remoteTracks.push(new MockMediaStreamTrack('video', 'remote-camera'));
  if (hasAudio) remoteTracks.push(new MockMediaStreamTrack('audio', 'remote-microphone'));

  const localStream = new MockMediaStream(localTracks);
  const remoteStream = new MockMediaStream(remoteTracks);
  const peerConnection = new MockRTCPeerConnection();

  // Set connection state
  peerConnection.iceConnectionState = connectionState;
  peerConnection.connectionState = connectionState;

  return {
    localStream,
    remoteStream,
    peerConnection,
    currentCall: {
      callId: `test-call-${Date.now()}`,
      remoteUserId: 'remote-user-123',
      remoteUserInfo: {
        firstName: 'Test',
        lastName: 'User',
        image: 'https://example.com/avatar.jpg'
      },
      isInitiator
    },
    callStatus,
    isInCall: true,
    connectionState
  };
};

export default {
  setupWebRTCMocks,
  cleanupWebRTCMocks,
  createMockVideoCallScenario,
  MockRTCPeerConnection,
  MockMediaStream,
  MockMediaStreamTrack,
  createMockGetUserMedia,
  createMockGetDisplayMedia
};