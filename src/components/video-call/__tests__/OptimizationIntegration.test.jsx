import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mediaStreamOptimizer } from '../../../utils/media-stream-optimizer';
import { webrtcOptimizer } from '../../../utils/webrtc-optimizer';

// Mock WebRTC APIs
const mockMediaStream = {
  getTracks: vi.fn(() => [
    { 
      kind: 'video', 
      stop: vi.fn(), 
      enabled: true,
      addEventListener: vi.fn(),
      getSettings: vi.fn(() => ({ width: 1280, height: 720 }))
    },
    { 
      kind: 'audio', 
      stop: vi.fn(), 
      enabled: true,
      addEventListener: vi.fn(),
      getSettings: vi.fn(() => ({ sampleRate: 48000 }))
    }
  ]),
  getVideoTracks: vi.fn(() => [{ enabled: true }]),
  getAudioTracks: vi.fn(() => [{ enabled: true }]),
  id: 'test-stream',
  active: true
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
  removeEventListener: vi.fn(),
  getStats: vi.fn(() => Promise.resolve(new Map())),
  getTransceivers: vi.fn(() => [])
};

global.RTCPeerConnection = vi.fn(() => mockPeerConnection);
global.navigator.mediaDevices = {
  getUserMedia: vi.fn(() => Promise.resolve(mockMediaStream)),
  enumerateDevices: vi.fn(() => Promise.resolve([
    { kind: 'videoinput', label: 'HD Camera' },
    { kind: 'audioinput', label: 'Microphone' }
  ]))
};

describe('Video Call Optimization Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mediaStreamOptimizer.clearCache();
    webrtcOptimizer.cleanup();
  });

  describe('Media Stream Optimization', () => {
    it('should successfully get optimized media stream', async () => {
      const stream = await mediaStreamOptimizer.getOptimizedMediaStream();
      
      expect(stream).toBeDefined();
      expect(stream.getTracks).toHaveBeenCalled();
      expect(global.navigator.mediaDevices.getUserMedia).toHaveBeenCalled();
    });

    it('should optimize constraints based on available devices', async () => {
      const devices = [
        { kind: 'videoinput', label: 'HD Camera 4K' },
        { kind: 'audioinput', label: 'High Quality Microphone' }
      ];
      
      const baseConstraints = {
        video: { width: { ideal: 640 }, height: { ideal: 480 } },
        audio: { echoCancellation: false }
      };
      
      const optimized = mediaStreamOptimizer.optimizeConstraints(baseConstraints, devices);
      
      expect(optimized.video).toHaveProperty('width');
      expect(optimized.video).toHaveProperty('height');
      expect(optimized.audio).toHaveProperty('echoCancellation', true);
      expect(optimized.audio).toHaveProperty('noiseSuppression', true);
    });

    it('should handle media errors gracefully', () => {
      const error = new Error('Permission denied');
      error.name = 'NotAllowedError';
      
      const handledError = mediaStreamOptimizer.handleMediaError(error);
      
      expect(handledError.userMessage).toContain('access denied');
      expect(handledError.originalError).toBe(error);
    });

    it('should clean up streams properly', () => {
      const stopSpy = vi.fn();
      const mockStream = {
        getTracks: vi.fn(() => [
          { stop: stopSpy, kind: 'video' },
          { stop: stopSpy, kind: 'audio' }
        ])
      };
      
      mediaStreamOptimizer.cleanupStream(mockStream);
      
      expect(stopSpy).toHaveBeenCalledTimes(2);
    });
  });

  describe('WebRTC Connection Optimization', () => {
    it('should create optimized peer connection', async () => {
      const pc = await webrtcOptimizer.createOptimizedPeerConnection('test-call');
      
      expect(pc).toBeDefined();
      expect(global.RTCPeerConnection).toHaveBeenCalled();
    });

    it('should get optimized RTC configuration', () => {
      const config = webrtcOptimizer.getOptimizedRTCConfiguration();
      
      expect(config).toHaveProperty('iceServers');
      expect(config).toHaveProperty('iceCandidatePoolSize', 10);
      expect(config).toHaveProperty('bundlePolicy', 'max-bundle');
      expect(config.iceServers.length).toBeGreaterThan(2); // Should have additional STUN servers
    });

    it('should parse connection statistics', async () => {
      const mockStats = new Map([
        ['inbound-rtp', {
          type: 'inbound-rtp',
          mediaType: 'video',
          packetsLost: 5,
          packetsReceived: 1000,
          bytesReceived: 50000,
          jitter: 0.01,
          framesPerSecond: 30,
          frameWidth: 1280,
          frameHeight: 720
        }],
        ['outbound-rtp', {
          type: 'outbound-rtp',
          mediaType: 'video',
          bytesSent: 60000
        }],
        ['candidate-pair', {
          type: 'candidate-pair',
          state: 'succeeded',
          currentRoundTripTime: 0.05
        }]
      ]);

      const parsedStats = webrtcOptimizer.parseConnectionStats(mockStats);
      
      expect(parsedStats.packetsLost).toBe(5);
      expect(parsedStats.packetsReceived).toBe(1000);
      expect(parsedStats.bytesReceived).toBe(50000);
      expect(parsedStats.bytesSent).toBe(60000);
      expect(parsedStats.rtt).toBe(50); // 0.05 * 1000
      expect(parsedStats.frameRate).toBe(30);
      expect(parsedStats.resolution.width).toBe(1280);
      expect(parsedStats.resolution.height).toBe(720);
    });

    it('should handle connection failure with retry', async () => {
      const createOfferSpy = vi.spyOn(mockPeerConnection, 'createOffer');
      const setLocalDescriptionSpy = vi.spyOn(mockPeerConnection, 'setLocalDescription');
      
      await webrtcOptimizer.handleConnectionFailure(mockPeerConnection, 'test-call');
      
      expect(createOfferSpy).toHaveBeenCalledWith({ iceRestart: true });
      expect(setLocalDescriptionSpy).toHaveBeenCalled();
    });

    it('should clean up connection resources', () => {
      const callId = 'test-call';
      webrtcOptimizer.connectionPool.set(callId, mockPeerConnection);
      webrtcOptimizer.iceGatheringCache.set(callId, []);
      
      webrtcOptimizer.cleanupConnection(callId);
      
      expect(webrtcOptimizer.connectionPool.has(callId)).toBe(false);
      expect(webrtcOptimizer.iceGatheringCache.has(callId)).toBe(false);
    });
  });

  describe('Performance Features', () => {
    it('should cache media streams for reuse', async () => {
      // First call
      const stream1 = await mediaStreamOptimizer.getOptimizedMediaStream();
      expect(global.navigator.mediaDevices.getUserMedia).toHaveBeenCalledTimes(1);
      
      // Second call with same constraints should use cache
      const stream2 = await mediaStreamOptimizer.getOptimizedMediaStream();
      expect(global.navigator.mediaDevices.getUserMedia).toHaveBeenCalledTimes(1); // Still 1
      
      expect(stream1).toBe(stream2);
    });

    it('should provide stream statistics', () => {
      const stats = mediaStreamOptimizer.getStreamStats(mockMediaStream);
      
      expect(stats).toHaveProperty('id', 'test-stream');
      expect(stats).toHaveProperty('active', true);
      expect(stats).toHaveProperty('tracks');
      expect(stats.tracks).toHaveLength(2);
      expect(stats.tracks[0]).toHaveProperty('kind', 'video');
      expect(stats.tracks[1]).toHaveProperty('kind', 'audio');
    });

    it('should detect active streams correctly', () => {
      const activeStream = {
        getTracks: () => [{ readyState: 'live' }]
      };
      
      const inactiveStream = {
        getTracks: () => [{ readyState: 'ended' }]
      };
      
      expect(mediaStreamOptimizer.isStreamActive(activeStream)).toBe(true);
      expect(mediaStreamOptimizer.isStreamActive(inactiveStream)).toBe(false);
      expect(mediaStreamOptimizer.isStreamActive(null)).toBe(false);
    });
  });

  describe('Error Handling', () => {
    it('should handle different media error types', () => {
      const errorTypes = [
        { name: 'NotAllowedError', expectedMessage: 'access denied' },
        { name: 'NotFoundError', expectedMessage: 'not found' },
        { name: 'NotReadableError', expectedMessage: 'already in use' },
        { name: 'OverconstrainedError', expectedMessage: 'not supported' },
        { name: 'SecurityError', expectedMessage: 'security restrictions' },
        { name: 'AbortError', expectedMessage: 'interrupted' },
        { name: 'TypeError', expectedMessage: 'Invalid media constraints' }
      ];
      
      errorTypes.forEach(({ name, expectedMessage }) => {
        const error = new Error('Test error');
        error.name = name;
        
        const handledError = mediaStreamOptimizer.handleMediaError(error);
        
        expect(handledError.userMessage.toLowerCase()).toContain(expectedMessage);
      });
    });

    it('should handle unknown error types', () => {
      const error = new Error('Unknown error');
      error.name = 'UnknownError';
      
      const handledError = mediaStreamOptimizer.handleMediaError(error);
      
      expect(handledError.userMessage).toBe('Failed to access camera or microphone.');
    });
  });
});

describe('Optimization Constants and Configuration', () => {
  it('should have proper WebRTC configuration', () => {
    const config = webrtcOptimizer.getOptimizedRTCConfiguration();
    
    expect(config.iceServers).toBeInstanceOf(Array);
    expect(config.iceServers.length).toBeGreaterThan(0);
    expect(config.iceCandidatePoolSize).toBeGreaterThan(0);
    expect(config.bundlePolicy).toBe('max-bundle');
    expect(config.rtcpMuxPolicy).toBe('require');
  });

  it('should generate consistent cache keys', () => {
    const constraints1 = { video: true, audio: true };
    const constraints2 = { video: true, audio: true };
    const constraints3 = { video: false, audio: true };
    
    const key1 = mediaStreamOptimizer.generateCacheKey(constraints1);
    const key2 = mediaStreamOptimizer.generateCacheKey(constraints2);
    const key3 = mediaStreamOptimizer.generateCacheKey(constraints3);
    
    expect(key1).toBe(key2);
    expect(key1).not.toBe(key3);
  });
});