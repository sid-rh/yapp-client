import { Button } from "@/components/ui/button";
import { useAppStore } from "@/store";
import { useSocket } from "@/context/SocketContext";
import { VIDEO_CALL_EVENTS, CALL_STATUS } from "@/utils/video-call-constants";
import { MdVideoCall } from "react-icons/md";
import { toast } from "sonner";

const VideoCallButton = ({ recipientId, disabled = false }) => {
  const socket = useSocket();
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

  const handleVideoCall = async () => {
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
      // Get user media first
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true
      });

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

      toast.success("Calling...");
    } catch (error) {
      console.error("Failed to get user media:", error);
      
      // Handle permission denied or device not found
      if (error.name === 'NotAllowedError') {
        toast.error("Camera and microphone access is required for video calls. Please allow access and try again.");
      } else if (error.name === 'NotFoundError') {
        toast.error("No camera or microphone found. Please check your devices and try again.");
      } else {
        toast.error("Failed to access camera and microphone. Please try again.");
      }
    }
  };

  // Determine if button should be disabled
  const isDisabled = disabled || 
    !socket || 
    !recipientId || 
    !selectedChatData || 
    selectedChatType !== "contact" ||
    isInCall ||
    callStatus !== CALL_STATUS.IDLE;

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={handleVideoCall}
      disabled={isDisabled}
      className="text-neutral-500 hover:text-white hover:bg-[#ffffff22] focus:border-none focus:outline-none focus:text-white duration-300 transition-all"
      title={isDisabled ? "Video call unavailable" : "Start video call"}
    >
      <MdVideoCall className="text-2xl" />
    </Button>
  );
};

export default VideoCallButton;