import { useEffect, useRef } from 'react';
import { useAppStore } from '@/store';
import { useSocket } from '@/context/SocketContext';
import { VIDEO_CALL_EVENTS } from '@/utils/video-call-constants';

/**
 * Custom hook to handle video call cleanup on component unmount and page refresh
 */
export const useVideoCallCleanup = () => {
  const socket = useSocket();
  const cleanupExecutedRef = useRef(false);
  
  const {
    isInCall,
    currentCall,
    emergencyCleanup,
    resetCallState
  } = useAppStore();

  // Handle page refresh/beforeunload
  useEffect(() => {
    const handleBeforeUnload = (event) => {
      if (isInCall && currentCall && socket && !cleanupExecutedRef.current) {
        cleanupExecutedRef.current = true;
        
        // Notify the other party that we're leaving
        try {
          socket.emit(VIDEO_CALL_EVENTS.END_VIDEO_CALL, {
            callId: currentCall.callId,
            reason: 'page_refresh'
          });
        } catch (error) {
          console.warn('Failed to notify other party of page refresh:', error);
        }
        
        // Perform emergency cleanup
        emergencyCleanup();
        
        // Show browser confirmation dialog
        event.preventDefault();
        event.returnValue = 'You are currently in a video call. Are you sure you want to leave?';
        return event.returnValue;
      }
    };

    // Handle page visibility change (tab switching, minimizing)
    const handleVisibilityChange = () => {
      if (document.hidden && isInCall && currentCall) {
        console.log('Page hidden during video call - maintaining connection');
        // Don't end the call, just log for debugging
        // The call should continue in the background
      }
    };

    // Add event listeners
    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isInCall, currentCall, socket, emergencyCleanup]);

  // Handle component unmount cleanup - only for actual unmount, not re-renders
  useEffect(() => {
    return () => {
      // Only cleanup if we're actually unmounting and have been in a call for a reasonable time
      if (isInCall && currentCall && socket && !cleanupExecutedRef.current) {
        // Add a small delay to avoid cleaning up during normal re-renders
        setTimeout(() => {
          if (isInCall && currentCall && !cleanupExecutedRef.current) {
            cleanupExecutedRef.current = true;
            
            console.log('Component unmounting during call, cleaning up...');
            
            // Notify the other party
            try {
              socket.emit(VIDEO_CALL_EVENTS.END_VIDEO_CALL, {
                callId: currentCall.callId,
                reason: 'component_unmount'
              });
            } catch (error) {
              console.warn('Failed to notify other party of component unmount:', error);
            }
            
            // Clean up call state
            resetCallState();
          }
        }, 100);
      }
    };
  }, []); // Remove dependencies to avoid triggering on every render

  // Return cleanup function for manual use
  const manualCleanup = () => {
    if (!cleanupExecutedRef.current) {
      cleanupExecutedRef.current = true;
      
      if (isInCall && currentCall && socket) {
        try {
          socket.emit(VIDEO_CALL_EVENTS.END_VIDEO_CALL, {
            callId: currentCall.callId,
            reason: 'manual_cleanup'
          });
        } catch (error) {
          console.warn('Failed to notify other party of manual cleanup:', error);
        }
      }
      
      resetCallState();
    }
  };

  return { manualCleanup };
};