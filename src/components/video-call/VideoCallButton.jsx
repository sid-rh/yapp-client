import React, { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useAppStore } from "@/store";
import { useSocket } from "@/context/SocketContext";
import { VIDEO_CALL_EVENTS, CALL_STATUS } from "@/utils/video-call-constants";
import { MdVideoCall } from "react-icons/md";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createVideoCallErrorHandler } from "@/utils/video-call-error-handler";
import { mediaStreamOptimizer } from "@/utils/media-stream-optimizer";

const VideoCallButton = ({ recipientId, disabled = false }) => {
  const socket = useSocket();
  const errorHandlerRef = useRef(null);
  const [isInitiating, setIsInitiating] = useState(false);
  
  const { 
    selectedChatData, 
    selectedChatType, 
    userInfo,
    isInCall,
    callStatus,
    setCallStatus,
    setCurrentCall,
    setLocalStream
  } = useAppStore();

  // Initialize error handler - temporarily disabled for debugging
  // useEffect(() => {
  //   if (socket) {
  //     errorHandlerRef.current = createVideoCallErrorHandler(useAppStore, socket);
  //   }
    
  //   return () => {
  //     if (errorHandlerRef.current) {
  //       errorHandlerRef.current.cleanup();
  //     }
  //   };
  // }, [socket]);

  const handleVideoCall = async () => {
    // Temporarily disable error handler for debugging
    // const errorHandler = errorHandlerRef.current;
    
    // Check browser compatibility first
    // if (errorHandler && !errorHandler.checkBrowserCompatibility()) {
    //   return;
    // }

    // Validate that we have a socket connection
    if (!socket) {
      toast.error("Connection error. Please try again.");
      return;
    }

    // Validate that we have recipient information
    if (!recipientId || !selectedChatData) {
      toast.error("Unable to initiate call. Please try again.");
      return;
    }

    // Check if user is already in a call
    if (isInCall || callStatus !== CALL_STATUS.IDLE) {
      toast.error("You are already in a call.");
      return;
    }

    // Only allow video calls in one-on-one conversations
    if (selectedChatType !== "contact") {
      toast.error("Video calls are only available in direct messages.");
      return;
    }

    try {
      setIsInitiating(true);
      
      // Show loading state with progress
      toast.loading("Accessing camera and microphone...", { id: 'media-access' });

      // Get basic media stream
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true
      });

      // Update loading message
      toast.loading("Setting up call...", { id: 'media-access' });

      // Store the local stream
      const { setLocalStream } = useAppStore.getState();
      setLocalStream(stream);

      // Generate a unique call ID
      const callId = `call_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      // Set calling state
      setCallStatus(CALL_STATUS.CALLING);
      setCurrentCall({
        callId,
        remoteUserId: recipientId,
        remoteUserInfo: selectedChatData,
        isInitiator: true
      });

      // Emit the video call initiation event
      socket.emit(VIDEO_CALL_EVENTS.INITIATE_VIDEO_CALL, {
        callId,
        recipientId,
        callerInfo: {
          id: userInfo.id,
          firstName: userInfo.firstName,
          lastName: userInfo.lastName,
          email: userInfo.email,
          image: userInfo.image
        }
      });

      // Dismiss loading toast
      toast.dismiss('media-access');
      toast.success("Calling...", { duration: 2000 });
      
    } catch (error) {
      // Dismiss loading toast
      toast.dismiss('media-access');
      
      // Fallback error handling - error handler disabled for debugging
      console.error("Failed to get media:", error);
      toast.error("Failed to access camera and microphone. Please try again.");
    } finally {
      setIsInitiating(false);
    }
  };

  // Determine if button should be disabled
  const isDisabled = disabled || 
    !socket || 
    !recipientId || 
    !selectedChatData || 
    selectedChatType !== "contact" ||
    isInCall ||
    callStatus !== CALL_STATUS.IDLE ||
    isInitiating;

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={handleVideoCall}
      disabled={isDisabled}
      className={`text-neutral-500 hover:text-white hover:bg-[#ffffff22] focus:border-none focus:outline-none focus:text-white duration-300 transition-all ${
        isInitiating ? 'animate-pulse' : ''
      }`}
      title={
        isInitiating ? "Initializing call..." :
        isDisabled ? "Video call unavailable" : 
        "Start video call"
      }
    >
      {isInitiating ? (
        <Loader2 className="text-2xl animate-spin" />
      ) : (
        <MdVideoCall className="text-2xl" />
      )}
    </Button>
  );
};

export default VideoCallButton;