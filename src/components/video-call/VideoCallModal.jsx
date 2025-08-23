import { useEffect, useRef } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { Loader2 } from 'lucide-react';
import { useAppStore } from '@/store';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import VideoCallControls from './VideoCallControls';
import { useSocket } from '@/context/SocketContext';
import { VIDEO_CALL_EVENTS } from '@/utils/video-call-constants';

const VideoCallModal = () => {
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const socket = useSocket();
  
  const {
    userInfo,
    isInCall,
    callStatus,
    currentCall,
    localStream,
    remoteStream,
    isAudioMuted,
    isVideoMuted,
    toggleAudio,
    toggleVideo,
    endCall
  } = useAppStore();

  // Set up local video stream
  useEffect(() => {
    if (localStream && localVideoRef.current) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  // Set up remote video stream
  useEffect(() => {
    if (remoteStream && remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  const handleEndCall = () => {
    console.log("📞 Ending call, currentCall:", currentCall);
    
    // Test socket connection first
    if (socket) {
      console.log("📞 Testing socket connection...");
      socket.emit("test-connection", { message: "testing" });
    }
    
    // Emit socket event to notify the other party
    if (socket && currentCall) {
      console.log("📞 Emitting END_VIDEO_CALL event with callId:", currentCall.callId);
      console.log("📞 Event name being emitted:", VIDEO_CALL_EVENTS.END_VIDEO_CALL);
      socket.emit(VIDEO_CALL_EVENTS.END_VIDEO_CALL, {
        callId: currentCall.callId,
      });
    } else {
      console.log("📞 Cannot emit END_VIDEO_CALL - socket:", !!socket, "currentCall:", !!currentCall);
    }
    
    // Clean up local state
    endCall();
    console.log("📞 Local call state cleared");
  };

  const isOpen = isInCall && currentCall;
  const isConnecting = callStatus === 'calling' || callStatus === 'ringing';
  const isActive = callStatus === 'active';

  if (!isOpen) return null;

  return (
    <Dialog open={isOpen} onOpenChange={() => {}}>
      <DialogContent className="max-w-4xl h-[80vh] p-0 bg-gray-900 border-gray-700">
        <VisuallyHidden>
          <DialogTitle>Video Call</DialogTitle>
        </VisuallyHidden>
        <div className="relative w-full h-full flex flex-col">
          {/* Main video area */}
          <div className="flex-1 relative bg-black rounded-t-lg overflow-hidden">
            {/* Remote video (main view) */}
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className={`w-full h-full object-cover ${!remoteStream ? 'hidden' : ''}`}
            />
            
            {/* Remote user placeholder when no video */}
            {!remoteStream && (
              <div className="w-full h-full flex items-center justify-center bg-gray-800">
                <div className="text-center">
                  <Avatar className="w-24 h-24 mx-auto mb-4">
                    <AvatarImage src={currentCall?.remoteUserInfo?.image} />
                    <AvatarFallback className="text-2xl bg-gray-600">
                      {currentCall?.remoteUserInfo?.firstName?.[0] || 'U'}
                    </AvatarFallback>
                  </Avatar>
                  <p className="text-white text-lg font-medium">
                    {currentCall?.remoteUserInfo?.firstName} {currentCall?.remoteUserInfo?.lastName}
                  </p>
                  {isConnecting && (
                    <div className="flex items-center justify-center mt-4">
                      <Loader2 className="w-5 h-5 animate-spin text-blue-500 mr-2" />
                      <span className="text-gray-300">
                        {callStatus === 'calling' ? 'Calling...' : 'Connecting...'}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Local video (picture-in-picture) */}
            <div className="absolute top-4 right-4 w-48 h-36 bg-gray-800 rounded-lg overflow-hidden border-2 border-gray-600">
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-cover ${!localStream || isVideoMuted ? 'hidden' : ''}`}
              />
              {(!localStream || isVideoMuted) && (
                <div className="w-full h-full flex items-center justify-center bg-gray-700">
                  <div className="text-center">
                    <Avatar className="w-12 h-12 mx-auto mb-2">
                      <AvatarFallback className="text-sm bg-gray-600">
                        You
                      </AvatarFallback>
                    </Avatar>
                    <p className="text-gray-300 text-xs">
                      {isVideoMuted ? 'Video off' : 'No camera'}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Connection status indicator */}
            {isConnecting && (
              <div className="absolute top-4 left-4 bg-black bg-opacity-50 px-3 py-2 rounded-lg">
                <div className="flex items-center">
                  <Loader2 className="w-4 h-4 animate-spin text-blue-500 mr-2" />
                  <span className="text-white text-sm">
                    {callStatus === 'calling' ? 'Calling...' : 'Connecting...'}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Controls */}
          <div className="p-6 bg-gray-900 rounded-b-lg">
            <VideoCallControls
              isAudioMuted={isAudioMuted}
              isVideoMuted={isVideoMuted}
              onToggleAudio={toggleAudio}
              onToggleVideo={toggleVideo}
              onEndCall={handleEndCall}
              disabled={!localStream}
              disableEndCall={false}
            />
            {/* Call info */}
            <div className="text-center mt-4">
              <p className="text-gray-300 text-sm">
                {isActive ? 'Connected' : isConnecting ? 'Connecting...' : 'Call ended'}
              </p>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default VideoCallModal;