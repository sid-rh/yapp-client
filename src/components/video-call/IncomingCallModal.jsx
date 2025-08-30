import  { useCallback, useEffect, useState, useRef } from "react";
import { Phone, PhoneOff } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { useAppStore } from "@/store";
import { useSocket } from "@/context/SocketContext";
import { VIDEO_CALL_EVENTS, CALL_TIMEOUTS } from "@/utils/video-call-constants";
import { createVideoCallErrorHandler } from "@/utils/video-call-error-handler";
import { toast } from "sonner";

const IncomingCallModal = () => {
  const socket = useSocket();
  const errorHandlerRef = useRef(null);
  const { incomingCall, setIncomingCall, setCallStatus } = useAppStore();
  const [timeLeft, setTimeLeft] = useState(
    CALL_TIMEOUTS.INCOMING_CALL_TIMEOUT / 1000
  );

  // Initialize error handler
  useEffect(() => {
    if (socket && incomingCall) {
      errorHandlerRef.current = createVideoCallErrorHandler(
        useAppStore,
        socket
      );
    }

    return () => {
      if (errorHandlerRef.current) {
        errorHandlerRef.current.cleanup();
      }
    };
  }, [socket, incomingCall]);

  const handleDecline = useCallback(() => {
    if (!socket || !incomingCall) return;

    // Emit decline event to server
    socket.emit(VIDEO_CALL_EVENTS.DECLINE_VIDEO_CALL, {
      callId: incomingCall.callId,
      callerId: incomingCall.callerInfo.id,
    });

    // Clear incoming call
    setIncomingCall(null);
    setCallStatus("idle");

    // Show user-friendly feedback
    toast.info("Call declined", { duration: 2000 });
  }, [socket, incomingCall, setIncomingCall, setCallStatus]);

  // Auto-decline timer
  useEffect(() => {
    if (!incomingCall) {
      setTimeLeft(CALL_TIMEOUTS.INCOMING_CALL_TIMEOUT / 1000);
      return;
    }
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          // Auto-decline when timer reaches 0
          if (errorHandlerRef.current) {
            errorHandlerRef.current.handleCallTimeout("incoming");
          } else {
            toast.info("Incoming call timed out");
          }
          handleDecline();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [handleDecline, incomingCall]);

  const handleAccept = async () => {
    if (!socket || !incomingCall) return;

    // Check browser compatibility first
    if (
      errorHandlerRef.current &&
      !errorHandlerRef.current.checkBrowserCompatibility()
    ) {
      handleDecline();
      return;
    }

    try {
      // Show loading state
      toast.loading("Accessing camera and microphone...", {
        id: "accept-media-access",
      });

      // Get user media first
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });

      // Dismiss loading toast
      toast.dismiss("accept-media-access");

      // Store the local stream
      const { setLocalStream } = useAppStore.getState();
      setLocalStream(stream);

      // Emit accept event to server
      socket.emit(VIDEO_CALL_EVENTS.ACCEPT_VIDEO_CALL, {
        callId: incomingCall.callId,
        callerId: incomingCall.callerInfo.id,
      });

      // Update call status
      setCallStatus("active");

      // Set up current call state for receiver (not as initiator)
      const { setCurrentCall } = useAppStore.getState();
      setCurrentCall({
        callId: incomingCall.callId,
        remoteUserId: incomingCall.callerInfo.id,
        remoteUserInfo: {
          id: incomingCall.callerInfo.id,
          firstName:
            incomingCall.callerInfo.name.split(" ")[0] ||
            incomingCall.callerInfo.name,
          lastName: incomingCall.callerInfo.name.split(" ")[1] || "",
          image: incomingCall.callerInfo.image,
        },
        isInitiator: false, // Receiver is not the initiator
      });

      // Clear incoming call
      setIncomingCall(null);

      toast.success("Call accepted!", { duration: 2000 });
    } catch (error) {
      // Dismiss loading toast
      toast.dismiss("accept-media-access");

      console.error("Failed to get user media:", error);

      // Use error handler for comprehensive error handling
      if (errorHandlerRef.current) {
        errorHandlerRef.current.handleMediaError(error);
      } else {
        // Fallback error handling
        if (error.name === "NotAllowedError") {
          toast.error(
            "Camera and microphone access is required for video calls. Please allow access and try again.",
            { duration: 6000 }
          );
        } else if (error.name === "NotFoundError") {
          toast.error(
            "No camera or microphone found. Please check your devices and try again.",
            { duration: 5000 }
          );
        } else {
          toast.error(
            "Failed to access camera and microphone. Please try again.",
            { duration: 4000 }
          );
        }
      }

      // Decline the call if media access fails
      handleDecline();
    }
  };

  const formatTime = (seconds) => {
    return `${seconds}s`;
  };

  const getInitials = (name) => {
    if (!name) return "U";
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  if (!incomingCall) return null;

  return (
    <Dialog open={!!incomingCall} onOpenChange={() => {}}>
      <DialogContent className="sm:max-w-md p-0 overflow-hidden border-0 bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 [&>button]:hidden">
        <VisuallyHidden>
          <DialogTitle>Incoming Video Call</DialogTitle>
        </VisuallyHidden>
        {/* Header with pulsing animation */}
        <div className="relative bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm p-6 text-center">
          <div className="absolute inset-0 bg-gradient-to-r from-blue-500/10 to-indigo-500/10 animate-pulse" />

          <div className="relative z-10">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-1">
              Incoming Video Call
            </h2>
            <p className="text-sm text-gray-600 dark:text-gray-300">
              Auto-decline in {formatTime(timeLeft)}
            </p>
          </div>
        </div>

        {/* Caller Information */}
        <div className="px-6 py-8 text-center">
          <div className="relative mb-6">
            {/* Pulsing ring animation */}
            <div className="absolute inset-0 rounded-full bg-blue-500/20 animate-ping" />
            <div className="absolute inset-2 rounded-full bg-blue-500/30 animate-ping-delayed" />

            <Avatar className="relative h-24 w-24 mx-auto border-4 border-white dark:border-gray-700 shadow-lg">
              <AvatarImage
                src={incomingCall.callerInfo.image}
                alt={incomingCall.callerInfo.name}
              />
              <AvatarFallback className="text-xl font-semibold bg-gradient-to-br from-blue-500 to-indigo-600 text-white">
                {getInitials(incomingCall.callerInfo.name)}
              </AvatarFallback>
            </Avatar>
          </div>

          <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
            {incomingCall.callerInfo.name || "Unknown User"}
          </h3>
          <p className="text-gray-600 dark:text-gray-300 mb-8">
            wants to start a video call
          </p>

          {/* Action Buttons */}
          <div className="flex justify-center space-x-6">
            {/* Decline Button */}
            <Button
              onClick={handleDecline}
              variant="destructive"
              size="lg"
              className="h-14 w-14 rounded-full p-0 shadow-lg hover:shadow-xl transition-all duration-200 hover:scale-105"
            >
              <PhoneOff className="h-6 w-6" />
            </Button>

            {/* Accept Button */}
            <Button
              onClick={handleAccept}
              className="h-14 w-14 rounded-full p-0 bg-green-500 hover:bg-green-600 shadow-lg hover:shadow-xl transition-all duration-200 hover:scale-105"
            >
              <Phone className="h-6 w-6" />
            </Button>
          </div>
        </div>

        {/* Bottom gradient */}
        <div className="h-2 bg-gradient-to-r from-blue-500 to-indigo-500" />
      </DialogContent>
    </Dialog>
  );
};

export default IncomingCallModal;
