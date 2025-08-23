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
    
    // Actions
    setCallStatus: (callStatus) => set({ callStatus }),
    
    setCurrentCall: (currentCall) => set({ 
        currentCall,
        isInCall: currentCall !== null 
    }),
    
    setIncomingCall: (incomingCall) => set({ incomingCall }),
    
    setLocalStream: (localStream) => set({ localStream }),
    
    setRemoteStream: (remoteStream) => set({ remoteStream }),
    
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
        
        // Clean up media streams
        if (localStream) {
            localStream.getTracks().forEach(track => track.stop());
        }
        
        // Clean up peer connection
        if (peerConnection) {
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
            peerConnection: null
        });
    },
    
    resetCallState: () => {
        const { localStream, remoteStream, peerConnection } = get();
        
        // Clean up media streams
        if (localStream) {
            localStream.getTracks().forEach(track => track.stop());
        }
        
        // Clean up peer connection
        if (peerConnection) {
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
            peerConnection: null
        });
    }
});