export const createVideoCallSlice = (set, get) => ({
    // Call status
    isInCall: false,
    callStatus: 'idle', // 'idle' | 'calling' | 'ringing' | 'active' | 'ended'
    
    // Call participants
    currentCall: null, // { callId, remoteUserId, remoteUserInfo, isInitiator }
    
    // Incoming call data
    incomingCall: null, // { callId, callerInfo }
    
    // Media states
    localStream: null,
    remoteStream: null,
    isAudioMuted: false,
    isVideoMuted: false,
    
    // WebRTC connection
    peerConnection: null,
    
    // Error handling and connection state
    connectionState: 'disconnected', // 'disconnected' | 'connecting' | 'connected' | 'failed' | 'reconnecting'
    lastError: null,
    retryCount: 0,
    maxRetries: 3,
    
    // Actions
    setCallStatus: (callStatus) => set({ callStatus }),
    
    setCurrentCall: (currentCall) => set({ 
        currentCall,
        isInCall: currentCall !== null 
    }),
    
    setIncomingCall: (incomingCall) => set({ incomingCall }),
    
    setLocalStream: (localStream) => {
        // Clean up previous stream if exists
        const { localStream: currentStream } = get();
        if (currentStream && currentStream !== localStream) {
            currentStream.getTracks().forEach(track => track.stop());
        }
        set({ localStream });
    },
    
    setRemoteStream: (remoteStream) => {
        // Clean up previous stream if exists
        const { remoteStream: currentStream } = get();
        if (currentStream && currentStream !== remoteStream) {
            currentStream.getTracks().forEach(track => track.stop());
        }
        set({ remoteStream });
    },
    
    setPeerConnection: (peerConnection) => set({ peerConnection }),
    
    toggleAudio: () => {
        const { localStream, isAudioMuted } = get();
        if (localStream) {
            const audioTrack = localStream.getAudioTracks()[0];
            if (audioTrack) {
                audioTrack.enabled = isAudioMuted;
                set({ isAudioMuted: !isAudioMuted });
            }
        }
    },
    
    toggleVideo: () => {
        const { localStream, isVideoMuted } = get();
        console.log({l:localStream, v:isVideoMuted});
        if (localStream) {
            const videoTrack = localStream.getVideoTracks()[0];
            if (videoTrack) {
                videoTrack.enabled = isVideoMuted;
                set({ isVideoMuted: !isVideoMuted });
            }
        }
    },
    
    endCall: () => {
        const { localStream, remoteStream, peerConnection } = get();
        
        // Clean up media streams properly
        if (localStream) {
            localStream.getTracks().forEach(track => {
                track.stop();
                // Remove track from peer connection if it exists
                if (peerConnection) {
                    const sender = peerConnection.getSenders().find(s => s.track === track);
                    if (sender) {
                        peerConnection.removeTrack(sender);
                    }
                }
            });
        }
        
        if (remoteStream) {
            remoteStream.getTracks().forEach(track => track.stop());
        }
        
        // Clean up peer connection
        if (peerConnection) {
            // Close all data channels
            peerConnection.getTransceivers().forEach(transceiver => {
                if (transceiver.stop) {
                    transceiver.stop();
                }
            });
            
            // Close the connection
            peerConnection.close();
        }
        
        // Reset state
        set({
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
    },
    
    resetCallState: () => {
        const { localStream, remoteStream, peerConnection } = get();
        
        // Clean up media streams properly
        if (localStream) {
            localStream.getTracks().forEach(track => {
                track.stop();
                // Remove track from peer connection if it exists
                if (peerConnection) {
                    const sender = peerConnection.getSenders().find(s => s.track === track);
                    if (sender) {
                        peerConnection.removeTrack(sender);
                    }
                }
            });
        }
        
        if (remoteStream) {
            remoteStream.getTracks().forEach(track => track.stop());
        }
        
        // Clean up peer connection thoroughly
        if (peerConnection) {
            // Close all data channels
            peerConnection.getTransceivers().forEach(transceiver => {
                if (transceiver.stop) {
                    transceiver.stop();
                }
            });
            
            // Remove all event listeners to prevent memory leaks
            peerConnection.oniceconnectionstatechange = null;
            peerConnection.ontrack = null;
            peerConnection.onicecandidate = null;
            peerConnection.onerror = null;
            peerConnection.onconnectionstatechange = null;
            peerConnection.ondatachannel = null;
            
            // Close the connection
            peerConnection.close();
        }
        
        // Reset all state to initial values
        set({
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
    },
    
    // Error handling actions
    setConnectionState: (connectionState) => set({ connectionState }),
    
    setLastError: (lastError) => set({ lastError }),
    
    incrementRetryCount: () => {
        const { retryCount } = get();
        set({ retryCount: retryCount + 1 });
    },
    
    resetRetryCount: () => set({ retryCount: 0 }),
    
    handleCallError: (error, context = '') => {
        console.error(`Video call error ${context}:`, error);
        set({ 
            lastError: error,
            connectionState: 'failed'
        });
    },

    // Emergency cleanup for page refresh/unmount scenarios
    emergencyCleanup: () => {
        const { localStream, remoteStream, peerConnection } = get();
        
        try {
            // Stop all media tracks immediately
            if (localStream) {
                localStream.getTracks().forEach(track => {
                    try {
                        track.stop();
                    } catch (error) {
                        console.warn('Error stopping local track:', error);
                    }
                });
            }
            
            if (remoteStream) {
                remoteStream.getTracks().forEach(track => {
                    try {
                        track.stop();
                    } catch (error) {
                        console.warn('Error stopping remote track:', error);
                    }
                });
            }
            
            // Close peer connection immediately
            if (peerConnection) {
                try {
                    // Remove all event listeners
                    peerConnection.oniceconnectionstatechange = null;
                    peerConnection.ontrack = null;
                    peerConnection.onicecandidate = null;
                    peerConnection.onerror = null;
                    peerConnection.onconnectionstatechange = null;
                    peerConnection.ondatachannel = null;
                    
                    // Close connection
                    peerConnection.close();
                } catch (error) {
                    console.warn('Error closing peer connection:', error);
                }
            }
        } catch (error) {
            console.error('Error during emergency cleanup:', error);
        }
        
        // Reset state without triggering side effects
        set({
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
    }
});