// Video Call Socket Events
export const VIDEO_CALL_EVENTS = {
    // Outgoing events (Client → Server)
    INITIATE_VIDEO_CALL: 'initiate-video-call',
    ACCEPT_VIDEO_CALL: 'accept-video-call',
    DECLINE_VIDEO_CALL: 'decline-video-call',
    END_VIDEO_CALL: 'end-video-call',
    
    // Incoming events (Server → Client)
    INCOMING_VIDEO_CALL: 'incoming-video-call',
    CALL_ACCEPTED: 'call-accepted',
    CALL_DECLINED: 'call-declined',
    CALL_ENDED: 'call-ended',
    
    // WebRTC Signaling Events
    WEBRTC_OFFER: 'webrtc-offer',
    WEBRTC_ANSWER: 'webrtc-answer',
    WEBRTC_ICE_CANDIDATE: 'webrtc-ice-candidate'
};

// Call Status Constants
export const CALL_STATUS = {
    IDLE: 'idle',
    CALLING: 'calling',
    RINGING: 'ringing',
    ACTIVE: 'active',
    ENDED: 'ended'
};

// WebRTC Configuration
export const RTC_CONFIGURATION = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
    ]
};

// Call Timeout Constants
export const CALL_TIMEOUTS = {
    INCOMING_CALL_TIMEOUT: 30000, // 30 seconds
    RECONNECTION_TIMEOUT: 10000,  // 10 seconds
    CONNECTION_TIMEOUT: 15000     // 15 seconds
};

// Media Constraints
export const MEDIA_CONSTRAINTS = {
    video: {
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 30 }
    },
    audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
    }
};

// Error Messages
export const VIDEO_CALL_ERRORS = {
    PERMISSION_DENIED: 'Camera and microphone access denied',
    DEVICE_NOT_FOUND: 'Camera or microphone not found',
    CONNECTION_FAILED: 'Failed to establish video call connection',
    USER_OFFLINE: 'User is currently offline',
    USER_BUSY: 'User is already in a call',
    NETWORK_ERROR: 'Network connection error',
    BROWSER_NOT_SUPPORTED: 'Your browser does not support video calls',
    MEDIA_DEVICE_BUSY: 'Camera or microphone is already in use',
    OVERCONSTRAINED: 'Camera or microphone settings not supported',
    SECURITY_ERROR: 'Media access blocked due to security restrictions',
    WEBRTC_FAILED: 'WebRTC connection failed',
    ICE_CONNECTION_FAILED: 'Network connection failed',
    CALL_TIMEOUT: 'Call connection timed out'
};

// Connection States
export const CONNECTION_STATES = {
    DISCONNECTED: 'disconnected',
    CONNECTING: 'connecting',
    CONNECTED: 'connected',
    FAILED: 'failed',
    RECONNECTING: 'reconnecting'
};