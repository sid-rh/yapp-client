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

      const handleCallEnded = () => {
        const { endCall } = useAppStore.getState();
        endCall();
      };

      socket.current.on("recieveMessage", handleRecieveMessage);
      socket.current.on("receive-channel-message", handleRecieveChannelMessage);
      socket.current.on(
        VIDEO_CALL_EVENTS.INCOMING_VIDEO_CALL,
        handleIncomingVideoCall
      );
      socket.current.on(VIDEO_CALL_EVENTS.CALL_DECLINED, handleCallDeclined);
      socket.current.on(VIDEO_CALL_EVENTS.CALL_ENDED, handleCallEnded);

      return () => {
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
