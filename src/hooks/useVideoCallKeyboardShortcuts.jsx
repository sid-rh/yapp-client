import { useEffect, useCallback } from "react";
import { useAppStore } from "@/store";
import { toast } from "sonner";

/**
 * Custom hook for video call keyboard shortcuts
 * Provides keyboard controls for mute, video toggle, and call end
 */
export const useVideoCallKeyboardShortcuts = () => {
  const {
    isInCall,
    callStatus,
    isAudioMuted,
    isVideoMuted,
    toggleAudio,
    toggleVideo,
    endCall,
  } = useAppStore();

  // Keyboard shortcut handlers
  const handleKeyPress = useCallback(
    (event) => {
      // Only handle shortcuts when in an active call
      if (!isInCall || callStatus !== "active") {
        return;
      }

      // Prevent shortcuts when user is typing in input fields
      const activeElement = document.activeElement;
      const isInputActive =
        activeElement &&
        (activeElement.tagName === "INPUT" ||
          activeElement.tagName === "TEXTAREA" ||
          activeElement.contentEditable === "true");

      if (isInputActive) {
        return;
      }

      // Handle different key combinations
      const { key, ctrlKey, altKey, shiftKey, metaKey } = event;

      // Space bar - Toggle audio mute
      if (key === " " && !ctrlKey && !altKey && !shiftKey && !metaKey) {
        event.preventDefault();
        toggleAudio();
        toast.success(
          isAudioMuted ? "Microphone unmuted" : "Microphone muted",
          {
            duration: 1500,
            position: "top-center",
          }
        );
        return;
      }

      // Ctrl/Cmd + D - Toggle video
      if (
        key.toLowerCase() === "d" &&
        (ctrlKey || metaKey) &&
        !altKey &&
        !shiftKey
      ) {
        event.preventDefault();
        toggleVideo();
        toast.success(isVideoMuted ? "Camera turned on" : "Camera turned off", {
          duration: 1500,
          position: "top-center",
        });
        return;
      }

      // Ctrl/Cmd + Shift + H - End call
      if (
        key.toLowerCase() === "h" &&
        (ctrlKey || metaKey) &&
        shiftKey &&
        !altKey
      ) {
        event.preventDefault();
        endCall();
        toast.info("Call ended", {
          duration: 2000,
          position: "top-center",
        });
        return;
      }

      // M - Toggle audio mute (alternative)
      if (
        key.toLowerCase() === "m" &&
        !ctrlKey &&
        !altKey &&
        !shiftKey &&
        !metaKey
      ) {
        event.preventDefault();
        toggleAudio();
        toast.success(
          isAudioMuted ? "Microphone unmuted" : "Microphone muted",
          {
            duration: 1500,
            position: "top-center",
          }
        );
        return;
      }

      // V - Toggle video (alternative)
      if (
        key.toLowerCase() === "v" &&
        !ctrlKey &&
        !altKey &&
        !shiftKey &&
        !metaKey
      ) {
        event.preventDefault();
        toggleVideo();
        toast.success(isVideoMuted ? "Camera turned on" : "Camera turned off", {
          duration: 1500,
          position: "top-center",
        });
        return;
      }

      // Escape - End call
      if (key === "Escape" && !ctrlKey && !altKey && !shiftKey && !metaKey) {
        event.preventDefault();

        // Show confirmation for escape key
        const confirmEnd = window.confirm(
          "Are you sure you want to end the call?"
        );
        if (confirmEnd) {
          endCall();
          toast.info("Call ended", {
            duration: 2000,
            position: "top-center",
          });
        }
        return;
      }
    },
    [
      isInCall,
      callStatus,
      isAudioMuted,
      isVideoMuted,
      toggleAudio,
      toggleVideo,
      endCall,
    ]
  );

  // Set up keyboard event listeners
  useEffect(() => {
    if (isInCall) {
      document.addEventListener("keydown", handleKeyPress);

      // Show keyboard shortcuts help on call start
      if (callStatus === "active") {
        setTimeout(() => {
          toast.info(
            "Keyboard shortcuts: Space (mute), V (video), M (mute), Esc (end call)",
            {
              duration: 4000,
              position: "bottom-center",
            }
          );
        }, 2000);
      }
    }

    return () => {
      document.removeEventListener("keydown", handleKeyPress);
    };
  }, [isInCall, callStatus, handleKeyPress]);

  // Return shortcut information for UI display
  const shortcuts = {
    toggleAudio: [
      { keys: ["Space"], description: "Toggle microphone" },
      { keys: ["M"], description: "Toggle microphone" },
    ],
    toggleVideo: [
      { keys: ["V"], description: "Toggle camera" },
      { keys: ["Ctrl", "D"], description: "Toggle camera" },
    ],
    endCall: [
      { keys: ["Esc"], description: "End call (with confirmation)" },
      { keys: ["Ctrl", "Shift", "H"], description: "End call" },
    ],
  };

  return {
    shortcuts,
    isShortcutsActive: isInCall && callStatus === "active",
  };
};

/**
 * Component to display keyboard shortcuts help
 */
export const KeyboardShortcutsHelp = ({ isVisible = false }) => {
  const { shortcuts } = useVideoCallKeyboardShortcuts();

  if (!isVisible) return null;

  return (
    <div className="fixed bottom-4 left-4 bg-black bg-opacity-80 text-white p-4 rounded-lg text-sm max-w-xs z-50">
      <h4 className="font-semibold mb-2">Keyboard Shortcuts</h4>
      <div className="space-y-1">
        {Object.entries(shortcuts).map(([action, shortcutList]) => (
          <div key={action}>
            {shortcutList.map((shortcut, index) => (
              <div key={index} className="flex justify-between items-center">
                <span className="text-gray-300">
                  {shortcut.keys.map((key, keyIndex) => (
                    <span key={keyIndex}>
                      <kbd className="bg-gray-700 px-1 py-0.5 rounded text-xs">
                        {key}
                      </kbd>
                      {keyIndex < shortcut.keys.length - 1 && " + "}
                    </span>
                  ))}
                </span>
                <span className="ml-2 text-xs">{shortcut.description}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};
