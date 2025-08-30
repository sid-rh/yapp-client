import React, { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { Loader2, WifiOff, AlertTriangle, VideoOff } from 'lucide-react';
import { useAppStore } from '@/store';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import VideoCallControls from './VideoCallControls';
import { useSocket } from '@/context/SocketContext';
import { VIDEO_CALL_EVENTS, RTC_CONFIGURATION } from '@/utils/video-call-constants';
import { createVideoCallErrorHandler } from '@/utils/video-call-error-handler';
import { useVideoCallCleanup } from '@/hooks/useVideoCallCleanup';
import { useVideoCallKeyboardShortcuts, KeyboardShortcutsHelp } from '@/hooks/useVideoCallKeyboardShortcuts';
import { mediaStreamOptimizer } from '@/utils/media-stream-optimizer';
import { webrtcOptimizer } from '@/utils/webrtc-optimizer';
import { 
  VideoCallInitializing, 
  MediaAccessLoading, 
  ConnectionEstablishing, 
  ReconnectingState,
  CallEndingState,
  LoadingStateTransition,
  ConnectionQualityIndicator
} from './VideoCallLoadingStates';
import { toast } from 'sonner';

const VideoCallModal = () => {
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const errorHandlerRef = useRef(null);
  const connectionTimeoutRef = useRef(null);
  const connectionProgressRef = useRef(0);
  const socket = useSocket();
  
  // Local state for UI transitions
  const [isInitializing, setIsInitializing] = useState(false);
  const [mediaAccessStep, setMediaAccessStep] = useState(null);
  const [connectionProgress, setConnectionProgress] = useState(0);
  const [showShortcutsHelp, setShowShortcutsHelp] = useState(false);
  const [connectionQuality, setConnectionQuality] = useState('good');
  const [isEnding, setIsEnding] = useState(false);
  
  // Initialize cleanup handlers and keyboard shortcuts
  // Temporarily disable cleanup to debug
  // const { manualCleanup } = useVideoCallCleanup();
  // const { isShortcutsActive } = useVideoCallKeyboardShortcuts();
  
  const {
    userInfo,
    isInCall,
    callStatus,
    currentCall,
    localStream,
    remoteStream,
    isAudioMuted,
    isVideoMuted,
    connectionState,
    peerConnection,
    toggleAudio,
    toggleVideo,
    endCall,
    setPeerConnection,
    setConnectionState
  } = useAppStore();

  // Initialize error handler - temporarily disabled for debugging
  // useEffect(() => {
  //   if (socket && isInCall) {
  //     errorHandlerRef.current = createVideoCallErrorHandler(useAppStore, socket);
  //   }
    
  //   return () => {
  //     if (errorHandlerRef.current) {
  //       errorHandlerRef.current.cleanup();
  //     }
  //   };
  // }, [socket, isInCall]);

  // Component unmount cleanup
  useEffect(() => {
    return () => {
      // Clean up any remaining timeouts
      if (connectionTimeoutRef.current) {
        clearTimeout(connectionTimeoutRef.current);
      }
      
      // Don't trigger cleanup on unmount as it might be a re-render
      // Let the useVideoCallCleanup hook handle actual cleanup
    };
  }, []);

  // Set up connection timeout
  useEffect(() => {
    if (callStatus === 'calling' || callStatus === 'ringing') {
      connectionTimeoutRef.current = setTimeout(() => {
        // Temporarily disable error handler
        toast.error("Call connection timed out. Please try again.");
        endCall();
      }, 30000); // 30 second timeout
    } else {
      if (connectionTimeoutRef.current) {
        clearTimeout(connectionTimeoutRef.current);
        connectionTimeoutRef.current = null;
      }
    }

    return () => {
      if (connectionTimeoutRef.current) {
        clearTimeout(connectionTimeoutRef.current);
      }
    };
  }, [callStatus, endCall]);

  // Set up optimized WebRTC peer connection
  useEffect(() => {
    if (currentCall && !peerConnection && socket) {
      const setupOptimizedPeerConnection = async () => {
        try {
          setIsInitializing(true);
          setConnectionState('connecting');
          setConnectionProgress(10);
          
          // Use standard peer connection for now to avoid issues
          const pc = new RTCPeerConnection(RTC_CONFIGURATION);
          setConnectionProgress(30);
          
          // Set up peer connection event handlers with progress tracking
          pc.oniceconnectionstatechange = () => {
            console.log('ICE connection state:', pc.iceConnectionState);
            
            // Update connection progress and quality
            switch (pc.iceConnectionState) {
              case 'checking':
                setConnectionProgress(50);
                setConnectionState('connecting');
                break;
              case 'connected':
                setConnectionProgress(80);
                setConnectionQuality('good');
                setConnectionState('connected');
                break;
              case 'completed':
                setConnectionProgress(100);
                setConnectionQuality('excellent');
                setConnectionState('connected');
                setIsInitializing(false);
                break;
              case 'failed':
                setConnectionQuality('poor');
                setConnectionState('failed');
                break;
              case 'disconnected':
                setConnectionQuality('fair');
                setConnectionState('reconnecting');
                break;
            }
            
            // Temporarily disable error handler
            // if (errorHandlerRef.current) {
            //   errorHandlerRef.current.handleIceConnectionStateChange(pc.iceConnectionState);
            // }
          };

          pc.ontrack = (event) => {
            const { setRemoteStream } = useAppStore.getState();
            if (event.streams && event.streams[0]) {
              setRemoteStream(event.streams[0]);
              setConnectionProgress(90);
            }
          };

          pc.onicecandidate = (event) => {
            if (event.candidate && socket) {
              socket.emit(VIDEO_CALL_EVENTS.WEBRTC_ICE_CANDIDATE, {
                callId: currentCall.callId,
                candidate: event.candidate
              });
            }
          };

          pc.onerror = (error) => {
            console.error('Peer connection error:', error);
            setConnectionQuality('poor');
            // Temporarily disable error handler
            // if (errorHandlerRef.current) {
            //   errorHandlerRef.current.handleWebRTCError(error, 'peer connection');
            // }
          };

          // Add local stream to peer connection with optimization
          if (localStream) {
            localStream.getTracks().forEach(track => {
              pc.addTrack(track, localStream);
            });
            setConnectionProgress(40);
          }

          setPeerConnection(pc);
          setConnectionProgress(60);

          // Don't create offer here - wait for call to be accepted
          // The offer will be created when we receive call-accepted event
          console.log('Peer connection set up, waiting for call acceptance...');

        } catch (error) {
          console.error('Failed to set up peer connection:', error);
          setIsInitializing(false);
          // Temporarily disable error handler
          // if (errorHandlerRef.current) {
          //   errorHandlerRef.current.handleWebRTCError(error, 'peer connection setup');
          // }
        }
      };

      setupOptimizedPeerConnection();
    }
  }, [currentCall, peerConnection, localStream, socket, setPeerConnection, setConnectionState]);

  // Set up local video stream
  useEffect(() => {
    if (localVideoRef.current) {
      if (localStream) {
        // Set the stream
        localVideoRef.current.srcObject = localStream;
        
        // Ensure video plays
        localVideoRef.current.play().catch(error => {
          console.warn('Failed to play local video:', error);
        });
      } else {
        localVideoRef.current.srcObject = null;
      }
    }
  }, [localStream, isVideoMuted, currentCall]);
  
  // Also run setup immediately when component renders
  if (localStream && localVideoRef.current && !localVideoRef.current.srcObject) {
    localVideoRef.current.srcObject = localStream;
    localVideoRef.current.play().catch(console.warn);
  }

  // Force isInitializing to false when call becomes active
  useEffect(() => {
    if (callStatus === 'active' && isInitializing) {
      setIsInitializing(false);
    }
  }, [callStatus, isInitializing]);

  // Force connection state to connected when call is active and we have streams
  useEffect(() => {
    if (callStatus === 'active' && (localStream || remoteStream) && connectionState !== 'connected') {
      setConnectionState('connected');
    }
  }, [callStatus, localStream, remoteStream, connectionState, setConnectionState]);

  // Set up remote video stream
  useEffect(() => {
    if (remoteStream && remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = remoteStream;
      
      // Ensure video plays
      remoteVideoRef.current.play().catch(error => {
        console.warn('Failed to play remote video:', error);
      });
    }
  }, [remoteStream]);

  // Show keyboard shortcuts help after call is established
  useEffect(() => {
    if (callStatus === 'active' && connectionProgress >= 100) {
      const timer = setTimeout(() => {
        setShowShortcutsHelp(true);
        setTimeout(() => setShowShortcutsHelp(false), 5000);
      }, 3000);
      
      return () => clearTimeout(timer);
    }
  }, [callStatus, connectionProgress]);

  const handleEndCall = async () => {
    // Show ending state
    setIsEnding(true);
    
    try {
      // Emit socket event to notify the other party
      if (socket && currentCall) {
        socket.emit(VIDEO_CALL_EVENTS.END_VIDEO_CALL, {
          callId: currentCall.callId,
        });
      }
      
      // Add delay for smooth transition
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Clean up local state
      endCall();
      
    } catch (error) {
      console.error('Error during call cleanup:', error);
      endCall(); // Fallback cleanup
    } finally {
      setIsEnding(false);
    }
  };

  const isOpen = isInCall && currentCall;
  const isConnecting = callStatus === 'calling' || callStatus === 'ringing';
  const isActive = callStatus === 'active';
  const isReconnecting = connectionState === 'reconnecting';
  const hasConnectionIssues = connectionState === 'failed' || isReconnecting;

  if (!isOpen) return null;

  return (
    <>
      <Dialog open={isOpen} onOpenChange={() => {}} modal={true}>
        <DialogContent className="max-w-3xl w-[90vw] h-[600px] p-0 bg-gray-900 border-gray-700 transition-all duration-300 overflow-hidden">
          <VisuallyHidden>
            <DialogTitle>Video Call</DialogTitle>
          </VisuallyHidden>
          <div className="relative w-full h-full flex flex-col">
            {/* Loading States Overlay */}
            <LoadingStateTransition isVisible={isEnding}>
              <div className="absolute inset-0 z-50 bg-gray-900 bg-opacity-95 flex items-center justify-center">
                <CallEndingState />
              </div>
            </LoadingStateTransition>

            <LoadingStateTransition isVisible={isInitializing && !isEnding}>
              <div className="absolute inset-0 z-40 bg-gray-900 bg-opacity-95 flex items-center justify-center">
                {mediaAccessStep ? (
                  <MediaAccessLoading step={mediaAccessStep} />
                ) : connectionProgress > 0 ? (
                  <ConnectionEstablishing 
                    remoteUser={currentCall?.remoteUserInfo} 
                    progress={connectionProgress} 
                  />
                ) : (
                  <VideoCallInitializing />
                )}
              </div>
            </LoadingStateTransition>

            <LoadingStateTransition isVisible={isReconnecting && !isEnding && !isInitializing}>
              <div className="absolute inset-0 z-30 bg-gray-900 bg-opacity-90 flex items-center justify-center">
                <ReconnectingState />
              </div>
            </LoadingStateTransition>

            {/* Main video area */}
            <div className="relative bg-black rounded-t-lg overflow-hidden" style={{ height: '460px' }}>
              {/* Remote video (main view) */}
              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                muted={false}
                className={`w-full h-full object-cover transition-opacity duration-500 ${!remoteStream ? 'hidden' : ''}`}
              />
              
              {/* Remote user placeholder when no video */}
              {!remoteStream && !isInitializing && (
                <div className="w-full h-full flex items-center justify-center bg-gray-800 transition-all duration-300">
                  <div className="text-center">
                    <Avatar className="w-24 h-24 mx-auto mb-4 transition-transform duration-300 hover:scale-105">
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
              <div className="absolute top-4 right-4 w-32 h-24 sm:w-40 sm:h-32 bg-gray-800 rounded-lg overflow-hidden border-2 border-gray-600 transition-all duration-300 hover:scale-105 hover:border-blue-500 group">
                {/* Toggle camera button */}
                <button
                  onClick={toggleVideo}
                  className="absolute top-1 right-1 z-30 bg-black bg-opacity-50 hover:bg-opacity-70 rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                  title={isVideoMuted ? "Turn on camera" : "Turn off camera"}
                >
                  <VideoOff className="w-3 h-3 text-white" />
                </button>
                
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted={true}
                  className={`w-full h-full object-cover transition-opacity duration-300 ${!localStream || isVideoMuted ? 'hidden' : ''}`}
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

              {/* Connection quality indicator */}
              <div className="absolute top-4 left-4 transition-all duration-300">
                <ConnectionQualityIndicator 
                  quality={connectionQuality} 
                  isVisible={isActive && !isInitializing} 
                />
              </div>

              {/* Connection status indicator */}
              {(isConnecting || hasConnectionIssues) && !isInitializing && (
                <div className="absolute bottom-4 left-4 bg-black bg-opacity-70 px-3 py-2 rounded-lg transition-all duration-300">
                  <div className="flex items-center">
                    {isReconnecting ? (
                      <>
                        <WifiOff className="w-4 h-4 text-yellow-500 mr-2 animate-pulse" />
                        <span className="text-white text-sm">Reconnecting...</span>
                      </>
                    ) : connectionState === 'failed' ? (
                      <>
                        <AlertTriangle className="w-4 h-4 text-red-500 mr-2" />
                        <span className="text-white text-sm">Connection failed</span>
                      </>
                    ) : (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-blue-500 mr-2" />
                        <span className="text-white text-sm">
                          {callStatus === 'calling' ? 'Calling...' : 'Connecting...'}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Controls */}
            <div className="bg-gray-900 rounded-b-lg transition-all duration-300 relative z-20 p-4" style={{ height: '140px', flexShrink: 0 }}>
              <VideoCallControls
                isAudioMuted={isAudioMuted}
                isVideoMuted={isVideoMuted}
                onToggleAudio={toggleAudio}
                onToggleVideo={toggleVideo}
                onEndCall={handleEndCall}
                disabled={callStatus !== 'active'} // Enable when call is active
                disableEndCall={isEnding}
              />
              {/* Call info */}
              <div className="text-center mt-4">
                <p className="text-gray-300 text-sm transition-colors duration-300">
                  {isActive && connectionState === 'connected' && !isInitializing ? 'Connected' : 
                   isReconnecting ? 'Reconnecting...' :
                   connectionState === 'failed' ? 'Connection failed' :
                   isConnecting || isInitializing ? 'Connecting...' : 'Call ended'}
                </p>
                {hasConnectionIssues && !isInitializing && (
                  <p className="text-yellow-400 text-xs mt-1 animate-pulse">
                    {isReconnecting ? 'Attempting to restore connection...' : 'Please check your internet connection'}
                  </p>
                )}
                {/* Temporarily disabled shortcuts help */}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Keyboard shortcuts help overlay - temporarily disabled */}
    </>
  );
};

export default VideoCallModal;