import { RTC_CONFIGURATION, MEDIA_CONSTRAINTS, VIDEO_CALL_ERRORS, CALL_TIMEOUTS } from './video-call-constants.js';

/**
 * WebRTC Connection Manager
 * Handles all WebRTC peer connection operations, media stream management,
 * and connection state monitoring for video calls.
 */
class WebRTCManager {
    constructor() {
        this.peerConnection = null;
        this.localStream = null;
        this.remoteStream = null;
        this.isInitiator = false;
        this.connectionState = 'new';
        this.iceGatheringState = 'new';
        
        // Event callbacks
        this.onRemoteStream = null;
        this.onConnectionStateChange = null;
        this.onIceCandidate = null;
        this.onError = null;
        
        // Connection timeout
        this.connectionTimeout = null;
    }

    /**
     * Initialize WebRTC peer connection with proper configuration
     */
    initializePeerConnection() {
        try {
            this.peerConnection = new RTCPeerConnection(RTC_CONFIGURATION);
            this.setupPeerConnectionEventHandlers();
            this.startConnectionTimeout();
            return true;
        } catch (error) {
            console.error('Failed to initialize peer connection:', error);
            this.handleError(VIDEO_CALL_ERRORS.BROWSER_NOT_SUPPORTED);
            return false;
        }
    }

    /**
     * Set up event handlers for the peer connection
     */
    setupPeerConnectionEventHandlers() {
        // Handle remote stream
        this.peerConnection.ontrack = (event) => {
            console.log('Received remote stream');
            this.remoteStream = event.streams[0];
            if (this.onRemoteStream) {
                this.onRemoteStream(this.remoteStream);
            }
        };

        // Handle ICE candidates
        this.peerConnection.onicecandidate = (event) => {
            if (event.candidate && this.onIceCandidate) {
                console.log('Generated ICE candidate');
                this.onIceCandidate(event.candidate);
            }
        };

        // Monitor connection state changes
        this.peerConnection.onconnectionstatechange = () => {
            this.connectionState = this.peerConnection.connectionState;
            console.log('Connection state changed:', this.connectionState);
            
            if (this.onConnectionStateChange) {
                this.onConnectionStateChange(this.connectionState);
            }

            // Handle connection success
            if (this.connectionState === 'connected') {
                this.clearConnectionTimeout();
            }

            // Handle connection failures
            if (this.connectionState === 'failed' || this.connectionState === 'disconnected') {
                this.handleConnectionFailure();
            }
        };

        // Monitor ICE gathering state
        this.peerConnection.onicegatheringstatechange = () => {
            this.iceGatheringState = this.peerConnection.iceGatheringState;
            console.log('ICE gathering state changed:', this.iceGatheringState);
        };

        // Handle ICE connection state changes
        this.peerConnection.oniceconnectionstatechange = () => {
            const iceState = this.peerConnection.iceConnectionState;
            console.log('ICE connection state changed:', iceState);
            
            if (iceState === 'failed') {
                this.handleConnectionFailure();
            }
        };
    }

    /**
     * Get user media with proper constraints and error handling
     */
    async getUserMedia(constraints = MEDIA_CONSTRAINTS) {
        try {
            // Check if browser supports getUserMedia
            if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                throw new Error(VIDEO_CALL_ERRORS.BROWSER_NOT_SUPPORTED);
            }

            console.log('Requesting user media with constraints:', constraints);
            this.localStream = await navigator.mediaDevices.getUserMedia(constraints);
            
            // Add tracks to peer connection if it exists
            if (this.peerConnection && this.localStream) {
                this.localStream.getTracks().forEach(track => {
                    this.peerConnection.addTrack(track, this.localStream);
                });
            }

            return this.localStream;
        } catch (error) {
            console.error('Failed to get user media:', error);
            
            // Handle specific error types
            if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
                this.handleError(VIDEO_CALL_ERRORS.PERMISSION_DENIED);
            } else if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
                this.handleError(VIDEO_CALL_ERRORS.DEVICE_NOT_FOUND);
            } else {
                this.handleError(error.message || VIDEO_CALL_ERRORS.CONNECTION_FAILED);
            }
            
            throw error;
        }
    }

    /**
     * Create and send WebRTC offer
     */
    async createOffer() {
        try {
            if (!this.peerConnection) {
                throw new Error('Peer connection not initialized');
            }

            this.isInitiator = true;
            console.log('Creating WebRTC offer');
            
            const offer = await this.peerConnection.createOffer({
                offerToReceiveAudio: true,
                offerToReceiveVideo: true
            });

            await this.peerConnection.setLocalDescription(offer);
            console.log('Local description set (offer)');
            
            return offer;
        } catch (error) {
            console.error('Failed to create offer:', error);
            this.handleError(VIDEO_CALL_ERRORS.CONNECTION_FAILED);
            throw error;
        }
    }

    /**
     * Handle incoming WebRTC offer and create answer
     */
    async handleOffer(offer) {
        try {
            if (!this.peerConnection) {
                throw new Error('Peer connection not initialized');
            }

            this.isInitiator = false;
            console.log('Handling WebRTC offer');
            
            await this.peerConnection.setRemoteDescription(new RTCSessionDescription(offer));
            console.log('Remote description set (offer)');

            const answer = await this.peerConnection.createAnswer();
            await this.peerConnection.setLocalDescription(answer);
            console.log('Local description set (answer)');
            
            return answer;
        } catch (error) {
            console.error('Failed to handle offer:', error);
            this.handleError(VIDEO_CALL_ERRORS.CONNECTION_FAILED);
            throw error;
        }
    }

    /**
     * Handle incoming WebRTC answer
     */
    async handleAnswer(answer) {
        try {
            if (!this.peerConnection) {
                throw new Error('Peer connection not initialized');
            }

            console.log('Handling WebRTC answer');
            await this.peerConnection.setRemoteDescription(new RTCSessionDescription(answer));
            console.log('Remote description set (answer)');
        } catch (error) {
            console.error('Failed to handle answer:', error);
            this.handleError(VIDEO_CALL_ERRORS.CONNECTION_FAILED);
            throw error;
        }
    }

    /**
     * Handle incoming ICE candidate
     */
    async handleIceCandidate(candidate) {
        try {
            if (!this.peerConnection) {
                throw new Error('Peer connection not initialized');
            }

            console.log('Adding ICE candidate');
            await this.peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
        } catch (error) {
            console.error('Failed to add ICE candidate:', error);
            // ICE candidate errors are usually not fatal, so we don't throw
        }
    }

    /**
     * Toggle audio track enabled/disabled
     */
    toggleAudio() {
        if (this.localStream) {
            const audioTrack = this.localStream.getAudioTracks()[0];
            if (audioTrack) {
                audioTrack.enabled = !audioTrack.enabled;
                console.log('Audio toggled:', audioTrack.enabled);
                return audioTrack.enabled;
            }
        }
        return false;
    }

    /**
     * Toggle video track enabled/disabled
     */
    toggleVideo() {
        if (this.localStream) {
            const videoTrack = this.localStream.getVideoTracks()[0];
            if (videoTrack) {
                videoTrack.enabled = !videoTrack.enabled;
                console.log('Video toggled:', videoTrack.enabled);
                return videoTrack.enabled;
            }
        }
        return false;
    }

    /**
     * Get current audio mute state
     */
    isAudioMuted() {
        if (this.localStream) {
            const audioTrack = this.localStream.getAudioTracks()[0];
            return audioTrack ? !audioTrack.enabled : true;
        }
        return true;
    }

    /**
     * Get current video mute state
     */
    isVideoMuted() {
        if (this.localStream) {
            const videoTrack = this.localStream.getVideoTracks()[0];
            return videoTrack ? !videoTrack.enabled : true;
        }
        return true;
    }

    /**
     * Start connection timeout to handle failed connections
     */
    startConnectionTimeout() {
        this.connectionTimeout = setTimeout(() => {
            if (this.connectionState !== 'connected') {
                console.log('Connection timeout reached');
                this.handleConnectionFailure();
            }
        }, CALL_TIMEOUTS.CONNECTION_TIMEOUT);
    }

    /**
     * Clear connection timeout
     */
    clearConnectionTimeout() {
        if (this.connectionTimeout) {
            clearTimeout(this.connectionTimeout);
            this.connectionTimeout = null;
        }
    }

    /**
     * Handle connection failures with retry logic
     */
    handleConnectionFailure() {
        console.log('Handling connection failure');
        this.clearConnectionTimeout();
        
        // Attempt to restart ICE if connection failed
        if (this.peerConnection && this.peerConnection.connectionState === 'failed') {
            console.log('Attempting ICE restart');
            this.peerConnection.restartIce();
            
            // Set a timeout for the restart attempt
            setTimeout(() => {
                if (this.connectionState !== 'connected') {
                    this.handleError(VIDEO_CALL_ERRORS.CONNECTION_FAILED);
                }
            }, CALL_TIMEOUTS.RECONNECTION_TIMEOUT);
        } else {
            this.handleError(VIDEO_CALL_ERRORS.NETWORK_ERROR);
        }
    }

    /**
     * Handle errors and notify listeners
     */
    handleError(errorMessage) {
        console.error('WebRTC error:', errorMessage);
        if (this.onError) {
            this.onError(errorMessage);
        }
    }

    /**
     * Get connection statistics for monitoring
     */
    async getConnectionStats() {
        if (!this.peerConnection) {
            return null;
        }

        try {
            const stats = await this.peerConnection.getStats();
            const connectionStats = {
                connectionState: this.connectionState,
                iceGatheringState: this.iceGatheringState,
                iceConnectionState: this.peerConnection.iceConnectionState,
                signalingState: this.peerConnection.signalingState
            };

            // Extract relevant statistics
            stats.forEach(report => {
                if (report.type === 'candidate-pair' && report.state === 'succeeded') {
                    connectionStats.selectedCandidatePair = {
                        bytesReceived: report.bytesReceived,
                        bytesSent: report.bytesSent,
                        currentRoundTripTime: report.currentRoundTripTime
                    };
                }
            });

            return connectionStats;
        } catch (error) {
            console.error('Failed to get connection stats:', error);
            return null;
        }
    }

    /**
     * Clean up all resources and close connections
     */
    cleanup() {
        console.log('Cleaning up WebRTC resources');
        
        // Clear timeout
        this.clearConnectionTimeout();

        // Stop local media tracks
        if (this.localStream) {
            this.localStream.getTracks().forEach(track => {
                track.stop();
                console.log('Stopped track:', track.kind);
            });
            this.localStream = null;
        }

        // Close peer connection
        if (this.peerConnection) {
            this.peerConnection.close();
            this.peerConnection = null;
        }

        // Reset state
        this.remoteStream = null;
        this.isInitiator = false;
        this.connectionState = 'new';
        this.iceGatheringState = 'new';

        // Clear callbacks
        this.onRemoteStream = null;
        this.onConnectionStateChange = null;
        this.onIceCandidate = null;
        this.onError = null;
    }

    /**
     * Set event callback handlers
     */
    setEventHandlers({ onRemoteStream, onConnectionStateChange, onIceCandidate, onError }) {
        this.onRemoteStream = onRemoteStream;
        this.onConnectionStateChange = onConnectionStateChange;
        this.onIceCandidate = onIceCandidate;
        this.onError = onError;
    }

    /**
     * Get current connection state
     */
    getConnectionState() {
        return {
            connectionState: this.connectionState,
            iceGatheringState: this.iceGatheringState,
            iceConnectionState: this.peerConnection?.iceConnectionState || 'new',
            signalingState: this.peerConnection?.signalingState || 'stable',
            hasLocalStream: !!this.localStream,
            hasRemoteStream: !!this.remoteStream,
            isInitiator: this.isInitiator
        };
    }
}

// Export singleton instance
export const webRTCManager = new WebRTCManager();

// Export class for testing purposes
export { WebRTCManager };

// Utility functions for common WebRTC operations
export const webRTCUtils = {
    /**
     * Check if WebRTC is supported in the current browser
     */
    isWebRTCSupported() {
        return !!(
            window.RTCPeerConnection &&
            navigator.mediaDevices &&
            navigator.mediaDevices.getUserMedia
        );
    },

    /**
     * Get available media devices
     */
    async getMediaDevices() {
        try {
            if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
                throw new Error('Media devices enumeration not supported');
            }

            const devices = await navigator.mediaDevices.enumerateDevices();
            return {
                videoDevices: devices.filter(device => device.kind === 'videoinput'),
                audioDevices: devices.filter(device => device.kind === 'audioinput')
            };
        } catch (error) {
            console.error('Failed to get media devices:', error);
            return { videoDevices: [], audioDevices: [] };
        }
    },

    /**
     * Test media device access without creating a persistent stream
     */
    async testMediaAccess(constraints = MEDIA_CONSTRAINTS) {
        try {
            const stream = await navigator.mediaDevices.getUserMedia(constraints);
            // Immediately stop all tracks to free resources
            stream.getTracks().forEach(track => track.stop());
            return true;
        } catch (error) {
            console.error('Media access test failed:', error);
            return false;
        }
    },

    /**
     * Create optimized media constraints based on device capabilities
     */
    async createOptimizedConstraints() {
        try {
            const devices = await this.getMediaDevices();
            
            // Start with default constraints
            let constraints = { ...MEDIA_CONSTRAINTS };

            // If no video devices available, disable video
            if (devices.videoDevices.length === 0) {
                constraints.video = false;
            }

            // If no audio devices available, disable audio
            if (devices.audioDevices.length === 0) {
                constraints.audio = false;
            }

            return constraints;
        } catch (error) {
            console.error('Failed to create optimized constraints:', error);
            return MEDIA_CONSTRAINTS;
        }
    }
};