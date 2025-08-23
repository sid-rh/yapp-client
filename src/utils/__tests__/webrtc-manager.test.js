import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { WebRTCManager, webRTCManager, webRTCUtils } from '../webrtc-manager.js';
import { RTC_CONFIGURATION, MEDIA_CONSTRAINTS, VIDEO_CALL_ERRORS } from '../video-call-constants.js';

// Mock WebRTC APIs
const mockPeerConnection = {
    addTrack: vi.fn(),
    createOffer: vi.fn(),
    createAnswer: vi.fn(),
    setLocalDescription: vi.fn(),
    setRemoteDescription: vi.fn(),
    addIceCandidate: vi.fn(),
    close: vi.fn(),
    restartIce: vi.fn(),
    getStats: vi.fn(),
    connectionState: 'new',
    iceConnectionState: 'new',
    iceGatheringState: 'new',
    signalingState: 'stable',
    ontrack: null,
    onicecandidate: null,
    onconnectionstatechange: null,
    onicegatheringstatechange: null,
    oniceconnectionstatechange: null
};

// Create mock tracks that can be modified
const createMockTrack = (kind) => ({
    kind,
    enabled: true,
    stop: vi.fn()
});

const mockMediaStream = {
    getTracks: vi.fn(() => [
        createMockTrack('audio'),
        createMockTrack('video')
    ]),
    getAudioTracks: vi.fn(() => [createMockTrack('audio')]),
    getVideoTracks: vi.fn(() => [createMockTrack('video')])
};

// Mock global WebRTC APIs
global.RTCPeerConnection = vi.fn(() => mockPeerConnection);
global.RTCSessionDescription = vi.fn((desc) => desc);
global.RTCIceCandidate = vi.fn((candidate) => candidate);

// Mock navigator.mediaDevices
global.navigator = {
    mediaDevices: {
        getUserMedia: vi.fn(() => Promise.resolve(mockMediaStream)),
        enumerateDevices: vi.fn(() => Promise.resolve([
            { kind: 'videoinput', deviceId: 'video1', label: 'Camera 1' },
            { kind: 'audioinput', deviceId: 'audio1', label: 'Microphone 1' }
        ]))
    }
};

describe('WebRTCManager', () => {
    let manager;

    beforeEach(() => {
        manager = new WebRTCManager();
        vi.clearAllMocks();
    });

    afterEach(() => {
        manager.cleanup();
    });

    describe('Initialization', () => {
        it('should initialize with default state', () => {
            expect(manager.peerConnection).toBeNull();
            expect(manager.localStream).toBeNull();
            expect(manager.remoteStream).toBeNull();
            expect(manager.isInitiator).toBe(false);
            expect(manager.connectionState).toBe('new');
        });

        it('should initialize peer connection successfully', () => {
            const result = manager.initializePeerConnection();
            
            expect(result).toBe(true);
            expect(RTCPeerConnection).toHaveBeenCalledWith(RTC_CONFIGURATION);
            expect(manager.peerConnection).toBeTruthy();
        });

        it('should handle peer connection initialization failure', () => {
            RTCPeerConnection.mockImplementationOnce(() => {
                throw new Error('WebRTC not supported');
            });

            const onError = vi.fn();
            manager.setEventHandlers({ onError });

            const result = manager.initializePeerConnection();
            
            expect(result).toBe(false);
            expect(onError).toHaveBeenCalledWith(VIDEO_CALL_ERRORS.BROWSER_NOT_SUPPORTED);
        });
    });

    describe('Media Stream Management', () => {
        it('should get user media successfully', async () => {
            const stream = await manager.getUserMedia();
            
            expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledWith(MEDIA_CONSTRAINTS);
            expect(stream).toBe(mockMediaStream);
            expect(manager.localStream).toBe(mockMediaStream);
        });

        it('should handle permission denied error', async () => {
            const permissionError = new Error('Permission denied');
            permissionError.name = 'NotAllowedError';
            navigator.mediaDevices.getUserMedia.mockRejectedValueOnce(permissionError);

            const onError = vi.fn();
            manager.setEventHandlers({ onError });

            await expect(manager.getUserMedia()).rejects.toThrow();
            expect(onError).toHaveBeenCalledWith(VIDEO_CALL_ERRORS.PERMISSION_DENIED);
        });

        it('should handle device not found error', async () => {
            const deviceError = new Error('Device not found');
            deviceError.name = 'NotFoundError';
            navigator.mediaDevices.getUserMedia.mockRejectedValueOnce(deviceError);

            const onError = vi.fn();
            manager.setEventHandlers({ onError });

            await expect(manager.getUserMedia()).rejects.toThrow();
            expect(onError).toHaveBeenCalledWith(VIDEO_CALL_ERRORS.DEVICE_NOT_FOUND);
        });

        it('should add tracks to peer connection when available', async () => {
            manager.initializePeerConnection();
            await manager.getUserMedia();

            expect(mockPeerConnection.addTrack).toHaveBeenCalledTimes(2);
        });
    });

    describe('WebRTC Signaling', () => {
        beforeEach(() => {
            manager.initializePeerConnection();
        });

        it('should create offer successfully', async () => {
            const mockOffer = { type: 'offer', sdp: 'mock-offer-sdp' };
            mockPeerConnection.createOffer.mockResolvedValueOnce(mockOffer);

            const offer = await manager.createOffer();

            expect(mockPeerConnection.createOffer).toHaveBeenCalledWith({
                offerToReceiveAudio: true,
                offerToReceiveVideo: true
            });
            expect(mockPeerConnection.setLocalDescription).toHaveBeenCalledWith(mockOffer);
            expect(manager.isInitiator).toBe(true);
            expect(offer).toBe(mockOffer);
        });

        it('should handle offer and create answer', async () => {
            const mockOffer = { type: 'offer', sdp: 'mock-offer-sdp' };
            const mockAnswer = { type: 'answer', sdp: 'mock-answer-sdp' };
            mockPeerConnection.createAnswer.mockResolvedValueOnce(mockAnswer);

            const answer = await manager.handleOffer(mockOffer);

            expect(mockPeerConnection.setRemoteDescription).toHaveBeenCalledWith(
                expect.objectContaining(mockOffer)
            );
            expect(mockPeerConnection.createAnswer).toHaveBeenCalled();
            expect(mockPeerConnection.setLocalDescription).toHaveBeenCalledWith(mockAnswer);
            expect(manager.isInitiator).toBe(false);
            expect(answer).toBe(mockAnswer);
        });

        it('should handle answer successfully', async () => {
            const mockAnswer = { type: 'answer', sdp: 'mock-answer-sdp' };

            await manager.handleAnswer(mockAnswer);

            expect(mockPeerConnection.setRemoteDescription).toHaveBeenCalledWith(
                expect.objectContaining(mockAnswer)
            );
        });

        it('should handle ICE candidate successfully', async () => {
            const mockCandidate = { candidate: 'mock-candidate', sdpMid: '0' };

            await manager.handleIceCandidate(mockCandidate);

            expect(mockPeerConnection.addIceCandidate).toHaveBeenCalledWith(
                expect.objectContaining(mockCandidate)
            );
        });

        it('should handle signaling errors gracefully', async () => {
            mockPeerConnection.createOffer.mockRejectedValueOnce(new Error('Signaling failed'));

            const onError = vi.fn();
            manager.setEventHandlers({ onError });

            await expect(manager.createOffer()).rejects.toThrow();
            expect(onError).toHaveBeenCalledWith(VIDEO_CALL_ERRORS.CONNECTION_FAILED);
        });
    });

    describe('Media Controls', () => {
        beforeEach(async () => {
            // Reset mock stream for each test
            mockMediaStream.getAudioTracks.mockReturnValue([createMockTrack('audio')]);
            mockMediaStream.getVideoTracks.mockReturnValue([createMockTrack('video')]);
            await manager.getUserMedia();
        });

        it('should toggle audio successfully', () => {
            // Get fresh reference to the track
            const audioTrack = manager.localStream.getAudioTracks()[0];
            audioTrack.enabled = true;

            const result = manager.toggleAudio();

            expect(audioTrack.enabled).toBe(false);
            expect(result).toBe(false);
        });

        it('should toggle video successfully', () => {
            // Get fresh reference to the track
            const videoTrack = manager.localStream.getVideoTracks()[0];
            videoTrack.enabled = true;

            const result = manager.toggleVideo();

            expect(videoTrack.enabled).toBe(false);
            expect(result).toBe(false);
        });

        it('should return correct audio mute state', () => {
            const audioTrack = manager.localStream.getAudioTracks()[0];
            audioTrack.enabled = false;

            expect(manager.isAudioMuted()).toBe(true);

            audioTrack.enabled = true;
            expect(manager.isAudioMuted()).toBe(false);
        });

        it('should return correct video mute state', () => {
            const videoTrack = manager.localStream.getVideoTracks()[0];
            videoTrack.enabled = false;

            expect(manager.isVideoMuted()).toBe(true);

            videoTrack.enabled = true;
            expect(manager.isVideoMuted()).toBe(false);
        });
    });

    describe('Connection State Management', () => {
        beforeEach(() => {
            manager.initializePeerConnection();
        });

        it('should handle connection state changes', () => {
            const onConnectionStateChange = vi.fn();
            manager.setEventHandlers({ onConnectionStateChange });

            // Simulate connection state change
            mockPeerConnection.connectionState = 'connected';
            mockPeerConnection.onconnectionstatechange();

            expect(manager.connectionState).toBe('connected');
            expect(onConnectionStateChange).toHaveBeenCalledWith('connected');
        });

        it('should handle connection failure', () => {
            const onError = vi.fn();
            manager.setEventHandlers({ onError });

            // Simulate connection failure
            mockPeerConnection.connectionState = 'failed';
            mockPeerConnection.onconnectionstatechange();

            expect(mockPeerConnection.restartIce).toHaveBeenCalled();
        });

        it('should get connection state correctly', () => {
            const state = manager.getConnectionState();

            expect(state).toEqual({
                connectionState: 'new',
                iceGatheringState: 'new',
                iceConnectionState: 'new',
                signalingState: 'stable',
                hasLocalStream: false,
                hasRemoteStream: false,
                isInitiator: false
            });
        });
    });

    describe('Event Handlers', () => {
        beforeEach(() => {
            manager.initializePeerConnection();
        });

        it('should handle remote stream event', () => {
            const onRemoteStream = vi.fn();
            manager.setEventHandlers({ onRemoteStream });

            const mockRemoteStream = { id: 'remote-stream' };
            const mockEvent = { streams: [mockRemoteStream] };

            mockPeerConnection.ontrack(mockEvent);

            expect(manager.remoteStream).toBe(mockRemoteStream);
            expect(onRemoteStream).toHaveBeenCalledWith(mockRemoteStream);
        });

        it('should handle ICE candidate event', () => {
            const onIceCandidate = vi.fn();
            manager.setEventHandlers({ onIceCandidate });

            const mockCandidate = { candidate: 'mock-candidate' };
            const mockEvent = { candidate: mockCandidate };

            mockPeerConnection.onicecandidate(mockEvent);

            expect(onIceCandidate).toHaveBeenCalledWith(mockCandidate);
        });
    });

    describe('Cleanup', () => {
        it('should cleanup all resources', async () => {
            manager.initializePeerConnection();
            
            // Create fresh mock tracks for this test
            const mockTracks = [createMockTrack('audio'), createMockTrack('video')];
            mockMediaStream.getTracks.mockReturnValue(mockTracks);
            
            await manager.getUserMedia();

            manager.cleanup();

            expect(manager.peerConnection).toBeNull();
            expect(manager.localStream).toBeNull();
            expect(manager.remoteStream).toBeNull();
            expect(manager.isInitiator).toBe(false);
            expect(manager.connectionState).toBe('new');

            mockTracks.forEach(track => {
                expect(track.stop).toHaveBeenCalled();
            });
        });
    });
});

describe('webRTCUtils', () => {
    describe('isWebRTCSupported', () => {
        it('should return true when WebRTC is supported', () => {
            global.window.RTCPeerConnection = vi.fn();
            
            expect(webRTCUtils.isWebRTCSupported()).toBe(true);
        });

        it('should return false when WebRTC is not supported', () => {
            const originalRTC = global.window.RTCPeerConnection;
            global.window.RTCPeerConnection = undefined;
            
            expect(webRTCUtils.isWebRTCSupported()).toBe(false);
            
            global.window.RTCPeerConnection = originalRTC;
        });
    });

    describe('getMediaDevices', () => {
        it('should return available media devices', async () => {
            const devices = await webRTCUtils.getMediaDevices();

            expect(devices).toEqual({
                videoDevices: [{ kind: 'videoinput', deviceId: 'video1', label: 'Camera 1' }],
                audioDevices: [{ kind: 'audioinput', deviceId: 'audio1', label: 'Microphone 1' }]
            });
        });

        it('should handle enumeration failure', async () => {
            navigator.mediaDevices.enumerateDevices.mockRejectedValueOnce(new Error('Enumeration failed'));

            const devices = await webRTCUtils.getMediaDevices();

            expect(devices).toEqual({
                videoDevices: [],
                audioDevices: []
            });
        });
    });

    describe('testMediaAccess', () => {
        it('should return true for successful media access', async () => {
            const result = await webRTCUtils.testMediaAccess();

            expect(result).toBe(true);
            expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalled();
        });

        it('should return false for failed media access', async () => {
            navigator.mediaDevices.getUserMedia.mockRejectedValueOnce(new Error('Access denied'));

            const result = await webRTCUtils.testMediaAccess();

            expect(result).toBe(false);
        });
    });

    describe('createOptimizedConstraints', () => {
        it('should return optimized constraints based on available devices', async () => {
            const constraints = await webRTCUtils.createOptimizedConstraints();

            expect(constraints).toEqual(MEDIA_CONSTRAINTS);
        });

        it('should disable video when no video devices available', async () => {
            navigator.mediaDevices.enumerateDevices.mockResolvedValueOnce([
                { kind: 'audioinput', deviceId: 'audio1', label: 'Microphone 1' }
            ]);

            const constraints = await webRTCUtils.createOptimizedConstraints();

            expect(constraints.video).toBe(false);
            expect(constraints.audio).toEqual(MEDIA_CONSTRAINTS.audio);
        });

        it('should disable audio when no audio devices available', async () => {
            navigator.mediaDevices.enumerateDevices.mockResolvedValueOnce([
                { kind: 'videoinput', deviceId: 'video1', label: 'Camera 1' }
            ]);

            const constraints = await webRTCUtils.createOptimizedConstraints();

            expect(constraints.audio).toBe(false);
            expect(constraints.video).toEqual(MEDIA_CONSTRAINTS.video);
        });
    });
});

describe('Singleton webRTCManager', () => {
    it('should be an instance of WebRTCManager', () => {
        expect(webRTCManager).toBeInstanceOf(WebRTCManager);
    });

    it('should maintain state across imports', () => {
        webRTCManager.isInitiator = true;
        expect(webRTCManager.isInitiator).toBe(true);
    });
});