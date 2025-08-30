import { useAppStore } from "@/store";
import { HOST } from "@/utils/constants";
import { VIDEO_CALL_EVENTS } from "@/utils/video-call-constants";
import { createContext, useEffect, useRef, useContext } from "react";
import { io } from "socket.io-client";
import { toast } from "sonner";

const SocketContext = createContext(null);

export const useSocket = () => {
  return useContext(SocketContext);
};

export const SocketProvider = ({ children }) => {
  const socket = useRef();
  const errorHandlerRef = useRef(null);
  const { userInfo } = useAppStore();

  useEffect(() => {
    if (userInfo) {
      socket.current = io(HOST, {
        withCredentials: true,
        query: { userId: userInfo.id },
      });

      socket.current.on("connect", () => {
        // Initialize error handler - temporarily disabled for debugging
        // errorHandlerRef.current = createVideoCallErrorHandler(useAppStore, socket.current);

        // Handle socket reconnection during video calls - temporarily disabled
        // if (errorHandlerRef.current) {
        //   errorHandlerRef.current.handleSocketReconnection();
        // }
      });

      socket.current.on("disconnect", (reason) => {
        // Handle socket disconnection during video calls
        const { isInCall, currentCall, endCall } = useAppStore.getState();

        if (isInCall && currentCall) {

          // Temporarily disable error handler - use fallback cleanup
          setTimeout(() => {
            // Give some time for potential reconnection
            const { isInCall: stillInCall } = useAppStore.getState();
            if (stillInCall && reason !== "io client disconnect") {
              endCall();
              toast.error("Connection lost. Call ended.", { duration: 4000 });
            }
          }, 5000); // 5 second grace period for reconnection
        }
      });

      socket.current.on("connect_error", (error) => {
        toast.error("Connection error. Please check your internet connection.");
      });

      const handleRecieveMessage = (message) => {
        const {
          selectedChatData,
          selectedChatType,
          addMessage,
          addContactsInDMContacts,
        } = useAppStore.getState();

        if (
          selectedChatType !== undefined &&
          (selectedChatData._id === message.sender._id ||
            selectedChatData._id === message.recipient._id)
        ) {
          addMessage(message);
        }
        addContactsInDMContacts(message);
      };

      const handleRecieveChannelMessage = (message) => {
        const {
          selectedChatData,
          selectedChatType,
          addMessage,
          addChannelInChannelList,
        } = useAppStore.getState();

        if (
          selectedChatType !== undefined &&
          selectedChatData._id === message.channelId
        ) {
          addMessage(message);
        }
        addChannelInChannelList(message);
      };

      const handleIncomingVideoCall = (data) => {
        const { setIncomingCall, setCallStatus } = useAppStore.getState();
        setIncomingCall({
          callId: data.callId,
          callerInfo: {
            id: data.callerInfo.id,
            name: data.callerInfo.name
              ? data.callerInfo.name
              : data.callerInfo.email,
            image: data.callerInfo.image,
          },
        });
        setCallStatus("ringing");
      };

      const handleCallDeclined = () => {
        const { setCallStatus, setCurrentCall } = useAppStore.getState();
        setCallStatus("idle");
        setCurrentCall(null);

        // Temporarily disable error handler
        toast.info("Call declined", { duration: 3000 });
      };

      const handleCallEnded = (data) => {
        const { endCall, setIncomingCall, incomingCall } =
          useAppStore.getState();

        // Clear any incoming call state
        setIncomingCall(null);

        // Clean up all call state
        endCall();

        // Temporarily disable error handler
        toast.info("Call ended", { duration: 2000 });

        // Check state after clearing
        const { incomingCall: newIncomingCall } = useAppStore.getState();
      };

      const handleCallAccepted = async (data) => {
        const { setCallStatus, setCurrentCall, setIncomingCall, currentCall } =
          useAppStore.getState();
        setCallStatus("active");

        // Clear any incoming call state
        setIncomingCall(null);

        // Handle both recipientInfo and callerInfo cases for backward compatibility
        const userInfo = data.recipientInfo || data.callerInfo;
        const hasRecipientInfo = !!data.recipientInfo;
        const hasCallerInfo = !!data.callerInfo;



        if (!userInfo) {
          toast.error("Call connection error. Please try again.");
          return;
        }

        // Determine role based on the data received:
        // - If we receive recipientInfo, we are the CALLER (initiator)
        // - If we receive callerInfo, we are the RECEIVER (not initiator)
        const shouldBeInitiator = hasRecipientInfo;

        // Only update currentCall if we don't already have it set (for the caller)
        // The receiver already set their currentCall in IncomingCallModal
        if (!currentCall) {
          setCurrentCall({
            callId: data.callId,
            remoteUserId: userInfo.id,
            remoteUserInfo: {
              id: userInfo.id,
              name: userInfo.name || userInfo.firstName || userInfo.email,
              image: userInfo.image,
            },
            isInitiator: shouldBeInitiator,
          });
        } else { /* empty */ }

        // Temporarily disable error handler
        toast.success("Call connected!", { duration: 2000 });

        // Get the final call state
        const { peerConnection, currentCall: finalCurrentCall } =
          useAppStore.getState();

        // Now that call is accepted, create WebRTC offer ONLY if we're the initiator (caller)
        if (
          peerConnection &&
          data.callId &&
          finalCurrentCall &&
          finalCurrentCall.isInitiator
        ) {
          try {
            const offer = await peerConnection.createOffer();
            await peerConnection.setLocalDescription(offer);

            socket.current.emit(VIDEO_CALL_EVENTS.WEBRTC_OFFER, {
              callId: data.callId,
              offer: offer,
            });
          } catch (error) {
            toast.error(
              "Failed to establish video connection. Please try again."
            );
          }
        } else if (peerConnection && data.callId) {
          // Waiting for WebRTC offer from initiator
        } else {
          // Not creating offer
        }
      };

      const handleWebRTCOffer = async (data) => {
        const { peerConnection, setCallStatus } = useAppStore.getState();

        if (peerConnection) {
          try {
            await peerConnection.setRemoteDescription(
              new RTCSessionDescription(data.offer)
            );

            // Create answer
            const answer = await peerConnection.createAnswer();
            await peerConnection.setLocalDescription(answer);

            // Send answer back
            socket.current.emit(VIDEO_CALL_EVENTS.WEBRTC_ANSWER, {
              callId: data.callId,
              answer: answer,
            });

            setCallStatus("active");
          } catch (error) {

            // Use error handler for comprehensive error handling
            if (errorHandlerRef.current) {
              errorHandlerRef.current.handleWebRTCError(
                error,
                "offer handling"
              );
            } else {
              const { endCall } = useAppStore.getState();
              endCall();
              toast.error(
                "Failed to establish video connection. Please try again."
              );
            }
          }
        }
      };

      const handleWebRTCAnswer = async (data) => {
        const { peerConnection } = useAppStore.getState();

        if (peerConnection) {
          try {
            await peerConnection.setRemoteDescription(
              new RTCSessionDescription(data.answer)
            );
          } catch (error) {

            // Use error handler for comprehensive error handling
            if (errorHandlerRef.current) {
              errorHandlerRef.current.handleWebRTCError(
                error,
                "answer handling"
              );
            } else {
              const { endCall } = useAppStore.getState();
              endCall();
              toast.error(
                "Failed to establish video connection. Please try again."
              );
            }
          }
        }
      };

      const handleWebRTCIceCandidate = async (data) => {
        const { peerConnection } = useAppStore.getState();

        if (peerConnection && data.candidate) {
          try {
            // Check if remote description is set before adding ICE candidate
            if (peerConnection.remoteDescription) {
              await peerConnection.addIceCandidate(
                new RTCIceCandidate(data.candidate)
              );
            } else {
              // Remote description not set yet, queuing ICE candidate
              // You could queue the candidate here if needed
            }
          } catch (error) {

            // Use error handler for ICE candidate errors
            if (errorHandlerRef.current) {
              errorHandlerRef.current.handleWebRTCError(error, "ICE candidate");
            }
          }
        }
      };

      socket.current.on("recieveMessage", handleRecieveMessage);
      socket.current.on("receive-channel-message", handleRecieveChannelMessage);
      socket.current.on(
        VIDEO_CALL_EVENTS.INCOMING_VIDEO_CALL,
        handleIncomingVideoCall
      );
      socket.current.on(VIDEO_CALL_EVENTS.CALL_ACCEPTED, handleCallAccepted);
      socket.current.on(VIDEO_CALL_EVENTS.CALL_DECLINED, handleCallDeclined);
      socket.current.on(VIDEO_CALL_EVENTS.CALL_ENDED, handleCallEnded);
      socket.current.on(VIDEO_CALL_EVENTS.WEBRTC_OFFER, handleWebRTCOffer);
      socket.current.on(VIDEO_CALL_EVENTS.WEBRTC_ANSWER, handleWebRTCAnswer);
      socket.current.on(
        VIDEO_CALL_EVENTS.WEBRTC_ICE_CANDIDATE,
        handleWebRTCIceCandidate
      );

      // Handle server-side call errors
      const handleCallError = (data) => {

        if (errorHandlerRef.current) {
          // Map server error codes to user-friendly messages
          let errorMessage =
            data.message || "An error occurred during the call";

          switch (data.code) {
            case "USER_OFFLINE":
              errorMessage =
                "The user is currently offline. Please try again later.";
              break;
            case "USER_BUSY":
              errorMessage =
                "The user is currently in another call. Please try again later.";
              break;
            case "USER_NOT_FOUND":
              errorMessage = "User not found. Please check and try again.";
              break;
            case "CALL_NOT_FOUND":
              errorMessage = "Call session expired. Please try again.";
              break;
            case "INTERNAL_ERROR":
              errorMessage = "Server error occurred. Please try again.";
              break;
          }

          toast.error(errorMessage, { duration: 5000 });
          // Temporarily disable cleanup to debug
          // errorHandlerRef.current.cleanupCall();
        }
      };

      const handleCallTimeout = (data) => {

        // Temporarily disable error handler
        toast.error("No response from the other party. Call ended.", {
          duration: 4000,
        });
        const { endCall } = useAppStore.getState();
        endCall();
      };

      const handleWebRTCError = (data) => {

        // Temporarily disable error handler
        toast.error(data.message || "WebRTC connection error occurred", {
          duration: 4000,
        });
      };

      // Handle call status response after reconnection
      const handleCallStatusResponse = (data) => {

        const { currentCall, endCall } = useAppStore.getState();

        if (data.status === "not_found" || data.status === "invalid") {
          // Call no longer exists on server, clean up local state
          if (currentCall) {
            endCall();
            toast.info("Call session has expired", { duration: 3000 });
          }
        } else if (data.status === "active" && !data.otherParticipantOnline) {
          // Other participant is offline, end the call
          if (currentCall) {
            endCall();
            toast.error("The other participant has disconnected", {
              duration: 4000,
            });
          }
        } else if (data.status === "active" && data.otherParticipantOnline) {
          // Call is still active and other participant is online
          toast.success("Call connection restored!", { duration: 2000 });
        }
      };

      // Add server error event listeners
      socket.current.on("call-error", handleCallError);
      socket.current.on("call-timeout", handleCallTimeout);
      socket.current.on("webrtc-error", handleWebRTCError);
      socket.current.on("call-status-response", handleCallStatusResponse);

      return () => {
        // Cleanup error handler - temporarily disabled
        // if (errorHandlerRef.current) {
        //   errorHandlerRef.current.cleanup();
        // }

        // Remove all event listeners before disconnecting
        socket.current.off("recieveMessage", handleRecieveMessage);
        socket.current.off(
          "receive-channel-message",
          handleRecieveChannelMessage
        );
        socket.current.off(
          VIDEO_CALL_EVENTS.INCOMING_VIDEO_CALL,
          handleIncomingVideoCall
        );
        socket.current.off(VIDEO_CALL_EVENTS.CALL_ACCEPTED, handleCallAccepted);
        socket.current.off(VIDEO_CALL_EVENTS.CALL_DECLINED, handleCallDeclined);
        socket.current.off(VIDEO_CALL_EVENTS.CALL_ENDED, handleCallEnded);
        socket.current.off(VIDEO_CALL_EVENTS.WEBRTC_OFFER, handleWebRTCOffer);
        socket.current.off(VIDEO_CALL_EVENTS.WEBRTC_ANSWER, handleWebRTCAnswer);
        socket.current.off(
          VIDEO_CALL_EVENTS.WEBRTC_ICE_CANDIDATE,
          handleWebRTCIceCandidate
        );
        socket.current.off("call-error", handleCallError);
        socket.current.off("call-timeout", handleCallTimeout);
        socket.current.off("webrtc-error", handleWebRTCError);
        socket.current.off("call-status-response", handleCallStatusResponse);

        socket.current.disconnect();
      };
    }
  }, [userInfo]);

  return (
    <SocketContext.Provider value={socket.current}>
      {children}
    </SocketContext.Provider>
  );
};
