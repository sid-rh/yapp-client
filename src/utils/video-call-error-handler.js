import { toast } from "sonner";
import { VIDEO_CALL_ERRORS, CALL_TIMEOUTS } from "./video-call-constants";

/**
 * Comprehensive error handler for video call functionality
 */
export class VideoCallErrorHandler {
  constructor(store, socket) {
    this.store = store;
    this.socket = socket;
    this.reconnectionAttempts = 0;
    this.maxReconnectionAttempts = 3;
    this.reconnectionTimeout = null;
    this.connectionTimeout = null;
  }

  /**
   * Handle media access errors (camera/microphone permissions)
   */
  handleMediaError(error) {
    console.error("Media access error:", error);

    const { handleCallError } = this.store.getState();
    handleCallError(error, "media access");

    switch (error.name) {
      case "NotAllowedError":
        toast.error(
          "Camera and microphone access is required for video calls. Please allow access in your browser settings and try again.",
          { duration: 6000 }
        );
        break;

      case "NotFoundError":
        toast.error(
          "No camera or microphone found. Please check your devices are connected and try again.",
          { duration: 5000 }
        );
        break;

      case "NotReadableError":
        toast.error(
          "Camera or microphone is already in use by another application. Please close other applications and try again.",
          { duration: 5000 }
        );
        break;

      case "OverconstrainedError":
        toast.error(
          "Your camera or microphone doesn't support the required settings. Please try again.",
          { duration: 4000 }
        );
        break;

      case "SecurityError":
        toast.error(
          "Media access blocked due to security restrictions. Please check your browser settings.",
          { duration: 5000 }
        );
        break;

      default:
        toast.error(
          "Failed to access camera and microphone. Please check your devices and try again.",
          { duration: 4000 }
        );
    }

    // Clean up call state on media errors
    this.cleanupCall();
  }

  /**
   * Handle WebRTC connection errors
   */
  handleWebRTCError(error, context = "") {
    console.error(`WebRTC error ${context}:`, error);

    const { handleCallError, connectionState, retryCount, maxRetries } =
      this.store.getState();
    handleCallError(error, `WebRTC ${context}`);

    // Don't retry if we've exceeded max attempts
    if (retryCount >= maxRetries) {
      toast.error(
        "Unable to establish video call connection after multiple attempts. Please try again later.",
        { duration: 5000 }
      );
      this.cleanupCall();
      return;
    }

    // Handle different WebRTC error scenarios
    if (error.name === "InvalidStateError") {
      toast.error("Call connection is in an invalid state. Retrying...");
      this.attemptReconnection();
    } else if (error.name === "OperationError") {
      toast.error("Connection operation failed. Retrying...");
      this.attemptReconnection();
    } else {
      toast.error("Connection error occurred. Retrying...");
      this.attemptReconnection();
    }
  }

  /**
   * Handle network disconnection during active calls
   */
  handleNetworkDisconnection() {
    console.warn("Network disconnection detected during video call");

    const { setConnectionState, currentCall } = this.store.getState();

    if (currentCall) {
      setConnectionState("reconnecting");
      toast.loading("Connection lost. Attempting to reconnect...", {
        id: "reconnection-toast",
        duration: CALL_TIMEOUTS.RECONNECTION_TIMEOUT,
      });

      this.attemptReconnection();
    }
  }

  /**
   * Handle socket disconnection
   */
  handleSocketDisconnection() {
    console.warn("Socket disconnection detected during video call");

    const { currentCall, setConnectionState, isInCall } = this.store.getState();

    if (currentCall && isInCall) {
      setConnectionState("reconnecting");
      toast.loading("Connection lost. Attempting to reconnect...", {
        id: "socket-reconnection-toast",
        duration: CALL_TIMEOUTS.RECONNECTION_TIMEOUT,
      });

      // Set timeout for socket reconnection with automatic call termination
      this.connectionTimeout = setTimeout(() => {
        const { isInCall: stillInCall, currentCall: stillInCall_currentCall } = this.store.getState();
        
        // Only end call if we're still in a call (haven't been manually ended)
        if (stillInCall && stillInCall_currentCall) {
          toast.dismiss("socket-reconnection-toast");
          toast.error("Unable to reconnect to server. Call ended.", { duration: 5000 });
          this.cleanupCall();
        }
      }, CALL_TIMEOUTS.RECONNECTION_TIMEOUT);
    }
  }

  /**
   * Handle socket reconnection
   */
  handleSocketReconnection() {
    console.log("Socket reconnected during video call");

    const { currentCall, setConnectionState, isInCall } = this.store.getState();

    if (currentCall && isInCall) {
      // Clear reconnection timeout
      if (this.connectionTimeout) {
        clearTimeout(this.connectionTimeout);
        this.connectionTimeout = null;
      }

      toast.dismiss("socket-reconnection-toast");
      
      // Check if the call is still active on the server side
      if (this.socket && currentCall.callId) {
        this.socket.emit('check-call-status', { callId: currentCall.callId });
      }
      
      toast.success("Connection restored!", { duration: 2000 });
      setConnectionState("connected");
    }
  }

  /**
   * Handle call timeout scenarios
   */
  handleCallTimeout(type) {
    console.warn(`Call timeout: ${type}`);

    switch (type) {
      case "incoming":
        toast.info("Incoming call timed out");
        break;
      case "connection":
        toast.error("Call connection timed out. Please try again.");
        break;
      case "response":
        toast.error("No response from the other party. Call ended.");
        break;
    }

    this.cleanupCall();
  }

  /**
   * Handle ICE connection state changes
   */
  handleIceConnectionStateChange(state) {
    console.log("ICE connection state changed:", state);

    const { setConnectionState, currentCall } = this.store.getState();

    switch (state) {
      case "connected":
        setConnectionState("connected");
        toast.dismiss("reconnection-toast");
        this.reconnectionAttempts = 0;
        break;

      case "disconnected":
        if (currentCall) {
          setConnectionState("reconnecting");
          toast.loading("Connection unstable. Attempting to reconnect...", {
            id: "ice-reconnection-toast",
          });
          this.attemptReconnection();
        }
        break;

      case "failed":
        toast.dismiss("ice-reconnection-toast");
        toast.error("Connection failed. Call ended.");
        this.cleanupCall();
        break;

      case "closed":
        setConnectionState("disconnected");
        break;
    }
  }

  /**
   * Attempt to reconnect the call
   */
  attemptReconnection() {
    const { incrementRetryCount, retryCount, maxRetries, currentCall } =
      this.store.getState();

    if (retryCount >= maxRetries) {
      toast.error("Maximum reconnection attempts reached. Call ended.");
      this.cleanupCall();
      return;
    }

    incrementRetryCount();

    // Clear any existing reconnection timeout
    if (this.reconnectionTimeout) {
      clearTimeout(this.reconnectionTimeout);
    }

    // Attempt reconnection after a delay
    this.reconnectionTimeout = setTimeout(() => {
      if (currentCall && this.socket) {
        console.log(`Reconnection attempt ${retryCount + 1}/${maxRetries}`);

        // Try to re-establish the connection
        this.restartConnection();
      }
    }, 2000 * (retryCount + 1)); // Exponential backoff
  }

  /**
   * Restart the WebRTC connection
   */
  async restartConnection() {
    try {
      const {
        currentCall,
        peerConnection,
        setConnectionState,
        setPeerConnection,
      } = this.store.getState();

      if (!currentCall) return;

      setConnectionState("connecting");

      // Close existing peer connection
      if (peerConnection) {
        peerConnection.close();
      }

      // Create new peer connection
      const newPeerConnection = new RTCPeerConnection({
        iceServers: [
          { urls: "stun:stun.l.google.com:19302" },
          { urls: "stun:stun1.l.google.com:19302" },
        ],
      });

      // Set up event handlers
      this.setupPeerConnectionHandlers(newPeerConnection);

      setPeerConnection(newPeerConnection);

      // Re-add local stream if available
      const { localStream } = this.store.getState();
      if (localStream) {
        localStream.getTracks().forEach((track) => {
          newPeerConnection.addTrack(track, localStream);
        });
      }

      // If we're the initiator, create a new offer
      if (currentCall.isInitiator) {
        const offer = await newPeerConnection.createOffer();
        await newPeerConnection.setLocalDescription(offer);

        this.socket.emit("webrtc-offer", {
          callId: currentCall.callId,
          offer: offer,
        });
      }

      toast.dismiss("reconnection-toast");
      toast.success("Reconnection successful!", { duration: 2000 });
    } catch (error) {
      console.error("Reconnection failed:", error);
      this.handleWebRTCError(error, "reconnection");
    }
  }

  /**
   * Set up peer connection event handlers
   */
  setupPeerConnectionHandlers(peerConnection) {
    const { setRemoteStream } = this.store.getState();

    peerConnection.oniceconnectionstatechange = () => {
      this.handleIceConnectionStateChange(peerConnection.iceConnectionState);
    };

    peerConnection.ontrack = (event) => {
      console.log("Received remote stream");
      setRemoteStream(event.streams[0]);
    };

    peerConnection.onicecandidate = (event) => {
      if (event.candidate && this.socket) {
        const { currentCall } = this.store.getState();
        this.socket.emit("webrtc-ice-candidate", {
          callId: currentCall?.callId,
          candidate: event.candidate,
        });
      }
    };

    peerConnection.onerror = (error) => {
      this.handleWebRTCError(error, "peer connection");
    };
  }

  /**
   * Clean up call state and resources
   */
  cleanupCall() {
    // Clear any pending timeouts
    if (this.reconnectionTimeout) {
      clearTimeout(this.reconnectionTimeout);
      this.reconnectionTimeout = null;
    }

    if (this.connectionTimeout) {
      clearTimeout(this.connectionTimeout);
      this.connectionTimeout = null;
    }

    // Dismiss any active toasts
    toast.dismiss("reconnection-toast");
    toast.dismiss("ice-reconnection-toast");
    toast.dismiss("socket-reconnection-toast");

    // Reset reconnection attempts
    this.reconnectionAttempts = 0;

    // Clean up call state
    const { endCall } = this.store.getState();
    endCall();
  }

  /**
   * Handle user-initiated call end
   */
  handleCallEnd() {
    toast.info("Call ended", { duration: 2000 });
    this.cleanupCall();
  }

  /**
   * Handle call declined
   */
  handleCallDeclined() {
    toast.info("Call declined", { duration: 3000 });
    this.cleanupCall();
  }

  /**
   * Handle successful call connection
   */
  handleCallConnected() {
    const { setConnectionState, resetRetryCount } = this.store.getState();
    setConnectionState("connected");
    resetRetryCount();
    toast.success("Call connected!", { duration: 2000 });
  }

  /**
   * Show user-friendly error for browser compatibility
   */
  checkBrowserCompatibility() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      toast.error(
        "Your browser doesn't support video calls. Please use a modern browser like Chrome, Firefox, or Safari.",
        { duration: 6000 }
      );
      return false;
    }

    if (!window.RTCPeerConnection) {
      toast.error(
        "Your browser doesn't support video calls. Please update your browser and try again.",
        { duration: 6000 }
      );
      return false;
    }

    return true;
  }

  /**
   * Cleanup when component unmounts
   */
  cleanup() {
    if (this.reconnectionTimeout) {
      clearTimeout(this.reconnectionTimeout);
    }
    if (this.connectionTimeout) {
      clearTimeout(this.connectionTimeout);
    }
    toast.dismiss("reconnection-toast");
    toast.dismiss("ice-reconnection-toast");
    toast.dismiss("socket-reconnection-toast");
  }
}

/**
 * Utility function to create error handler instance
 */
export const createVideoCallErrorHandler = (store, socket) => {
  return new VideoCallErrorHandler(store, socket);
};
