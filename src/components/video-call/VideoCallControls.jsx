import  { useState } from 'react';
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
          className="w-14 h-14 rounded-full transition-all duration-200 hover:scale-105 focus:scale-105"
          onClick={onToggleAudio}
          disabled={disabled}
          aria-label={isAudioMuted ? "Unmute microphone" : "Mute microphone"}
          title={isAudioMuted ? "Unmute microphone" : "Mute microphone"}
        >
          {isAudioMuted ? (
            <MicOff className="w-6 h-6" aria-hidden="true" />
          ) : (
            <Mic className="w-6 h-6" aria-hidden="true" />
          )}
        </Button>

        {/* Video toggle button */}
        <Button
          variant={isVideoMuted ? "destructive" : "secondary"}
          size="lg"
          className="w-14 h-14 rounded-full transition-all duration-200 hover:scale-105 focus:scale-105"
          onClick={onToggleVideo}
          disabled={disabled}
          aria-label={isVideoMuted ? "Turn on camera" : "Turn off camera"}
          title={isVideoMuted ? "Turn on camera" : "Turn off camera"}
        >
          {isVideoMuted ? (
            <VideoOff className="w-6 h-6" aria-hidden="true" />
          ) : (
            <Video className="w-6 h-6" aria-hidden="true" />
          )}
        </Button>

        {/* End call button */}
        <Button
          variant="destructive"
          size="lg"
          className="w-14 h-14 rounded-full bg-red-600 hover:bg-red-700 transition-all duration-200 hover:scale-105 focus:scale-105"
          onClick={handleEndCallClick}
          disabled={disableEndCall}
          aria-label="End call"
          title="End call"
        >
          <PhoneOff className="w-6 h-6" aria-hidden="true" />
        </Button>
      </div>

      {/* End call confirmation dialog */}
      <Dialog open={showEndCallConfirmation} onOpenChange={setShowEndCallConfirmation}>
        <DialogContent className="sm:max-w-md">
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