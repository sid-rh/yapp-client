import { useAppStore } from "@/store";
import { HOST } from "@/utils/constants";
import { VIDEO_CALL_EVENTS } from "@/utils/video-call-constants";
import { createContext, useEffect, useRef, useContext } from "react";
import { io } from "socket.io-client";

const SocketContext = createContext(null);

export const useSocket = () => {
  return useContext(SocketContext);
};

export const SocketProvider = ({ children }) => {
  const socket = useRef();
  const { userInfo } = useAppStore();

  useEffect(() => {
    if (userInfo) {
      socket.current = io(HOST, {
        withCredentials: true,
        query: { userId: userInfo.id },
      });

      socket.current.on("connect", () => {
        console.log("Connected to socket server");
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
      };

      const handleCallEnded = (data) => {
        console.log("📞 CLIENT: Call ended event received:", data);
        const { endCall, setIncomingCall, incomingCall } =
          useAppStore.getState();
        console.log("📞 CLIENT: Current incoming call state:", incomingCall);

        // Clear any incoming call state
        console.log("📞 CLIENT: Calling setIncomingCall(null)");
        setIncomingCall(null);

        // Clean up all call state
        console.log("📞 CLIENT: Calling endCall()");
        endCall();

        // Check state after clearing
        const { incomingCall: newIncomingCall } = useAppStore.getState();
        console.log(
          "📞 CLIENT: Incoming call state after clearing:",
          newIncomingCall
        );
        console.log("📞 CLIENT: Call state cleared");
      };

      const handleCallAccepted = (data) => {
        const { setCallStatus, setCurrentCall, setIncomingCall } =
          useAppStore.getState();
        setCallStatus("active");
        console.log("Call accepted data:", data);

        // Clear any incoming call state
        setIncomingCall(null);

        // Handle both recipientInfo and callerInfo cases for backward compatibility
        const userInfo = data.recipientInfo || data.callerInfo;

        if (!userInfo) {
          console.error("No user info found in call-accepted event:", data);
          return;
        }

        setCurrentCall({
          callId: data.callId,
          remoteUserId: userInfo.id,
          remoteUserInfo: {
            id: userInfo.id,
            name: userInfo.name || userInfo.firstName || userInfo.email,
            image: userInfo.image,
          },
          isInitiator: true,
        });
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
            console.error("Error handling WebRTC offer:", error);
            const { endCall } = useAppStore.getState();
            endCall();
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
            console.error("Error handling WebRTC answer:", error);
            const { endCall } = useAppStore.getState();
            endCall();
          }
        }
      };

      const handleWebRTCIceCandidate = async (data) => {
        const { peerConnection } = useAppStore.getState();

        if (peerConnection && data.candidate) {
          try {
            await peerConnection.addIceCandidate(
              new RTCIceCandidate(data.candidate)
            );
          } catch (error) {
            console.error("Error handling ICE candidate:", error);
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

      return () => {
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
