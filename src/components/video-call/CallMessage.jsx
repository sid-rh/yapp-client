import React from "react";
import { FiPhone, FiPhoneCall, FiPhoneIncoming, FiPhoneMissed, FiPhoneOff } from "react-icons/fi";
import moment from "moment";

const CallMessage = ({ message, isOwnMessage }) => {
  const { callData } = message;
  
  const getCallIcon = () => {
    switch (callData.callType) {
      case 'initiated':
        return isOwnMessage ? <FiPhoneCall className="text-blue-500" /> : <FiPhoneIncoming className="text-green-500" />;
      case 'completed':
        return <FiPhone className="text-green-500" />;
      case 'missed':
        return <FiPhoneMissed className="text-red-500" />;
      case 'declined':
        return <FiPhoneOff className="text-red-500" />;
      default:
        return <FiPhone className="text-gray-500" />;
    }
  };
  
  const getCallText = () => {
    switch (callData.callType) {
      case 'initiated':
        return isOwnMessage ? 'Outgoing call' : 'Incoming call';
      case 'completed':
        return 'Call completed';
      case 'missed':
        return isOwnMessage ? 'Call not answered' : 'Missed call';
      case 'declined':
        return isOwnMessage ? 'Call declined' : 'Declined call';
      default:
        return 'Video call';
    }
  };
  
  const formatDuration = (seconds) => {
    if (seconds === 0) return '';
    
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };
  
  return (
    <div className={`flex items-center gap-3 p-3 rounded-lg border-l-4 ${
      callData.callType === 'completed' 
        ? 'bg-green-50 border-green-500 dark:bg-green-900/20 dark:border-green-400' 
        : callData.callType === 'missed' || callData.callType === 'declined'
        ? 'bg-red-50 border-red-500 dark:bg-red-900/20 dark:border-red-400'
        : 'bg-blue-50 border-blue-500 dark:bg-blue-900/20 dark:border-blue-400'
    } max-w-[300px]`}>
      <div className="text-xl">
        {getCallIcon()}
      </div>
      <div className="flex-1">
        <div className="text-sm font-medium text-gray-800 dark:text-gray-200">
          {getCallText()}
        </div>
        {callData.duration > 0 && (
          <div className="text-xs text-gray-600 dark:text-gray-400">
            Duration: {formatDuration(callData.duration)}
          </div>
        )}
      </div>
    </div>
  );
};

export default CallMessage;