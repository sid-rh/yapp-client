import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { PhoneOff, Mic, MicOff, Video, VideoOff } from 'lucide-react';

const VideoCallControls = ({
  isAudioMuted,
  isVideoMuted,
  onToggleAudio,
  onToggleVideo,
  onEndCall,
  disabled = false,
  disableEndCall = false
}) => {
  const [showEndCallConfirmation, setShowEndCallConfirmation] = useState(false);

  const handleEndCallClick = () => {
    setShowEndCallConfirmation(true);
  };

  const handleConfirmEndCall = () => {
    setShowEndCallConfirmation(false);
    onEndCall();
  };

  const handleCancelEndCall = () => {
    setShowEndCallConfirmation(false);
  };

  return (
    <>
      <div className="flex items-center justify-center space-x-4">
        {/* Audio toggle button */}
        <Button
          variant={isAudioMuted ? "destructive" : "secondary"}
          size="lg"
          className={`w-14 h-14 rounded-full transition-all duration-300 hover:scale-110 focus:scale-110 active:scale-95 ${
            isAudioMuted 
              ? 'bg-red-600 hover:bg-red-700 shadow-lg shadow-red-500/25' 
              : 'bg-gray-600 hover:bg-gray-500 shadow-lg shadow-gray-500/25'
          } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
          onClick={onToggleAudio}
          disabled={disabled}
          aria-label={isAudioMuted ? "Unmute microphone (Space)" : "Mute microphone (Space)"}
          title={isAudioMuted ? "Unmute microphone (Space)" : "Mute microphone (Space)"}
        >
          <div className="relative">
            {isAudioMuted ? (
              <MicOff className="w-6 h-6 transition-transform duration-200" aria-hidden="true" />
            ) : (
              <Mic className="w-6 h-6 transition-transform duration-200" aria-hidden="true" />
            )}
            {isAudioMuted && (
              <div className="absolute inset-0 bg-red-500 rounded-full animate-ping opacity-20" />
            )}
          </div>
        </Button>

        {/* Video toggle button */}
        <Button
          variant={isVideoMuted ? "destructive" : "secondary"}
          size="lg"
          className={`w-14 h-14 rounded-full transition-all duration-300 hover:scale-110 focus:scale-110 active:scale-95 ${
            isVideoMuted 
              ? 'bg-red-600 hover:bg-red-700 shadow-lg shadow-red-500/25' 
              : 'bg-gray-600 hover:bg-gray-500 shadow-lg shadow-gray-500/25'
          } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
          onClick={onToggleVideo}
          disabled={disabled}
          aria-label={isVideoMuted ? "Turn on camera (V)" : "Turn off camera (V)"}
          title={isVideoMuted ? "Turn on camera (V)" : "Turn off camera (V)"}
        >
          <div className="relative">
            {isVideoMuted ? (
              <VideoOff className="w-6 h-6 transition-transform duration-200" aria-hidden="true" />
            ) : (
              <Video className="w-6 h-6 transition-transform duration-200" aria-hidden="true" />
            )}
            {isVideoMuted && (
              <div className="absolute inset-0 bg-red-500 rounded-full animate-ping opacity-20" />
            )}
          </div>
        </Button>

        {/* End call button */}
        <Button
          variant="destructive"
          size="lg"
          className={`w-14 h-14 rounded-full bg-red-600 hover:bg-red-700 transition-all duration-300 hover:scale-110 focus:scale-110 active:scale-95 shadow-lg shadow-red-500/30 ${
            disableEndCall ? 'opacity-50 cursor-not-allowed animate-pulse' : ''
          }`}
          onClick={handleEndCallClick}
          disabled={disableEndCall}
          aria-label="End call (Esc)"
          title="End call (Esc)"
        >
          <div className="relative">
            <PhoneOff className="w-6 h-6 transition-transform duration-200" aria-hidden="true" />
            {disableEndCall && (
              <div className="absolute inset-0 bg-red-500 rounded-full animate-ping opacity-30" />
            )}
          </div>
        </Button>
      </div>

      {/* End call confirmation dialog */}
      <Dialog open={showEndCallConfirmation} onOpenChange={setShowEndCallConfirmation}>
        <DialogContent className="sm:max-w-md" style={{ zIndex: 9999 }}>
          <DialogHeader>
            <DialogTitle>End Call</DialogTitle>
            <DialogDescription>
              Are you sure you want to end this call? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2">
            <Button
              variant="outline"
              onClick={handleCancelEndCall}
              className="mt-2 sm:mt-0"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmEndCall}
              className="bg-red-600 hover:bg-red-700"
            >
              End Call
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default VideoCallControls;