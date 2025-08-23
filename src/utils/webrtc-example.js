/**
 * Example usage of WebRTC Manager
 * This file demonstrates how to use the WebRTC manager in a video call scenario
 */

import { webRTCManager } from './webrtc-manager.js';
import { VIDEO_CALL_EVENTS } from './video-call-constants.js';

/**
 * Example: Initiating a video call
 */
export async function initiateVideoCall(socket, recipientId) {
    try {
        // Initialize peer connection
        if (!webRTCManager.initializePeerConnection()) {
            throw new Error('Failed to initialize WebRTC connection');
        }

        // Set up event handlers
        webRTCManager.setEventHandlers({
            onRemoteStream: (stream) => {
                console.log('Received remote stream');
                // Display remote video stream in UI
                const remoteVideo = document.getElementById('remote-video');
                if (remoteVideo) {
                    remoteVideo.srcObject = stream;
                }
            },
            onConnectionStateChange: (state) => {
                console.log('Connection state changed:', state);
                // Update UI based on connection state
            },
            onIceCandidate: (candidate) => {
                console.log('Sending ICE candidate');
                // Send ICE candidate through signaling server
                socket.emit(VIDEO_CALL_EVENTS.WEBRTC_ICE_CANDIDATE, {
                    recipientId,
                    candidate
                });
            },
            onError: (error) => {
                console.error('WebRTC error:', error);
                // Show error message to user
                alert(`Video call error: ${error}`);
            }
        });

        // Get user media
        const localStream = await webRTCManager.getUserMedia();
        
        // Display local video stream
        const localVideo = document.getElementById('local-video');
        if (localVideo) {
            localVideo.srcObject = localStream;
        }

        // Create and send offer
        const offer = await webRTCManager.createOffer();
        socket.emit(VIDEO_CALL_EVENTS.WEBRTC_OFFER, {
            recipientId,
            offer
        });

        console.log('Video call initiated successfully');
        return true;

    } catch (error) {
        console.error('Failed to initiate video call:', error);
        webRTCManager.cleanup();
        return false;
    }
}

/**
 * Example: Accepting a video call
 */
export async function acceptVideoCall(socket, callerId, offer) {
    try {
        // Initialize peer connection
        if (!webRTCManager.initializePeerConnection()) {
            throw new Error('Failed to initialize WebRTC connection');
        }

        // Set up event handlers
        webRTCManager.setEventHandlers({
            onRemoteStream: (stream) => {
                console.log('Received remote stream');
                const remoteVideo = document.getElementById('remote-video');
                if (remoteVideo) {
                    remoteVideo.srcObject = stream;
                }
            },
            onConnectionStateChange: (state) => {
                console.log('Connection state changed:', state);
            },
            onIceCandidate: (candidate) => {
                console.log('Sending ICE candidate');
                socket.emit(VIDEO_CALL_EVENTS.WEBRTC_ICE_CANDIDATE, {
                    recipientId: callerId,
                    candidate
                });
            },
            onError: (error) => {
                console.error('WebRTC error:', error);
                alert(`Video call error: ${error}`);
            }
        });

        // Get user media
        const localStream = await webRTCManager.getUserMedia();
        
        // Display local video stream
        const localVideo = document.getElementById('local-video');
        if (localVideo) {
            localVideo.srcObject = localStream;
        }

        // Handle offer and create answer
        const answer = await webRTCManager.handleOffer(offer);
        socket.emit(VIDEO_CALL_EVENTS.WEBRTC_ANSWER, {
            recipientId: callerId,
            answer
        });

        console.log('Video call accepted successfully');
        return true;

    } catch (error) {
        console.error('Failed to accept video call:', error);
        webRTCManager.cleanup();
        return false;
    }
}

/**
 * Example: Handling WebRTC signaling events
 */
export function setupWebRTCSignaling(socket) {
    // Handle incoming offer
    socket.on(VIDEO_CALL_EVENTS.WEBRTC_OFFER, async ({ callerId, offer }) => {
        try {
            console.log('Received WebRTC offer from:', callerId);
            // This would typically be handled by the call acceptance flow
            // The offer would be stored and used when user accepts the call
        } catch (error) {
            console.error('Failed to handle WebRTC offer:', error);
        }
    });

    // Handle incoming answer
    socket.on(VIDEO_CALL_EVENTS.WEBRTC_ANSWER, async ({ callerId, answer }) => {
        try {
            console.log('Received WebRTC answer from:', callerId);
            await webRTCManager.handleAnswer(answer);
        } catch (error) {
            console.error('Failed to handle WebRTC answer:', error);
        }
    });

    // Handle incoming ICE candidate
    socket.on(VIDEO_CALL_EVENTS.WEBRTC_ICE_CANDIDATE, async ({ callerId, candidate }) => {
        try {
            console.log('Received ICE candidate from:', callerId);
            await webRTCManager.handleIceCandidate(candidate);
        } catch (error) {
            console.error('Failed to handle ICE candidate:', error);
        }
    });
}

/**
 * Example: Video call controls
 */
export function setupVideoCallControls() {
    return {
        toggleAudio: () => {
            const isEnabled = webRTCManager.toggleAudio();
            console.log('Audio toggled:', isEnabled ? 'enabled' : 'disabled');
            return isEnabled;
        },
        
        toggleVideo: () => {
            const isEnabled = webRTCManager.toggleVideo();
            console.log('Video toggled:', isEnabled ? 'enabled' : 'disabled');
            return isEnabled;
        },
        
        endCall: () => {
            console.log('Ending video call');
            webRTCManager.cleanup();
        },
        
        getCallState: () => {
            return webRTCManager.getConnectionState();
        },
        
        isAudioMuted: () => {
            return webRTCManager.isAudioMuted();
        },
        
        isVideoMuted: () => {
            return webRTCManager.isVideoMuted();
        }
    };
}

/**
 * Example: Connection monitoring
 */
export async function monitorConnection() {
    const stats = await webRTCManager.getConnectionStats();
    if (stats) {
        console.log('Connection statistics:', stats);
        
        // Check connection quality
        if (stats.connectionState === 'connected') {
            console.log('Connection is stable');
        } else if (stats.connectionState === 'failed') {
            console.log('Connection failed - attempting recovery');
        }
        
        // Monitor round trip time if available
        if (stats.selectedCandidatePair?.currentRoundTripTime) {
            const rtt = stats.selectedCandidatePair.currentRoundTripTime * 1000; // Convert to ms
            console.log(`Round trip time: ${rtt.toFixed(2)}ms`);
            
            if (rtt > 200) {
                console.warn('High latency detected');
            }
        }
    }
    
    return stats;
}

/**
 * Example: Cleanup on page unload
 */
export function setupCleanupHandlers() {
    // Cleanup on page unload
    window.addEventListener('beforeunload', () => {
        webRTCManager.cleanup();
    });

    // Cleanup on visibility change (tab switch)
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            // Optionally pause video when tab is hidden
            console.log('Tab hidden - consider pausing video');
        } else {
            console.log('Tab visible - resume video');
        }
    });
}