import React from 'react';
import { Loader2, Video, VideoOff, Mic, MicOff, Phone, PhoneCall, Wifi, WifiOff } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

/**
 * Loading state component for video call initialization
 */
export const VideoCallInitializing = ({ message = "Initializing call..." }) => (
  <div className="flex flex-col items-center justify-center p-8 text-white">
    <div className="relative mb-4">
      <Loader2 className="w-12 h-12 animate-spin text-blue-500" />
      <div className="absolute inset-0 w-12 h-12 border-2 border-blue-500 border-opacity-20 rounded-full animate-pulse" />
    </div>
    <p className="text-lg font-medium mb-2">{message}</p>
    <div className="flex space-x-2 text-sm text-gray-300">
      <span className="animate-pulse">●</span>
      <span className="animate-pulse delay-100">●</span>
      <span className="animate-pulse delay-200">●</span>
    </div>
  </div>
);

/**
 * Loading state for media access
 */
export const MediaAccessLoading = ({ step = "camera" }) => {
  const steps = {
    camera: { icon: Video, message: "Accessing camera..." },
    microphone: { icon: Mic, message: "Accessing microphone..." },
    both: { icon: VideoOff, message: "Setting up media devices..." }
  };

  const { icon: Icon, message } = steps[step] || steps.both;

  return (
    <div className="flex flex-col items-center justify-center p-8 text-white">
      <div className="relative mb-4">
        <div className="w-16 h-16 bg-blue-500 bg-opacity-20 rounded-full flex items-center justify-center animate-pulse">
          <Icon className="w-8 h-8 text-blue-500" />
        </div>
        <div className="absolute inset-0 w-16 h-16 border-2 border-blue-500 border-opacity-30 rounded-full animate-spin" />
      </div>
      <p className="text-lg font-medium mb-2">{message}</p>
      <p className="text-sm text-gray-400 text-center max-w-xs">
        Please allow access to your camera and microphone when prompted
      </p>
    </div>
  );
};

/**
 * Connection establishing loading state
 */
export const ConnectionEstablishing = ({ remoteUser, progress = 0 }) => {
  const progressSteps = [
    "Connecting to user...",
    "Establishing secure connection...",
    "Synchronizing media streams...",
    "Finalizing connection..."
  ];

  const currentStep = Math.min(Math.floor(progress / 25), progressSteps.length - 1);

  return (
    <div className="flex flex-col items-center justify-center p-8 text-white">
      <div className="relative mb-6">
        <Avatar className="w-20 h-20 border-4 border-blue-500 border-opacity-50">
          <AvatarImage src={remoteUser?.image} />
          <AvatarFallback className="text-2xl bg-gray-600">
            {remoteUser?.firstName?.[0] || 'U'}
          </AvatarFallback>
        </Avatar>
        <div className="absolute -bottom-2 -right-2 w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center animate-bounce">
          <PhoneCall className="w-4 h-4 text-white" />
        </div>
      </div>
      
      <p className="text-xl font-medium mb-2">
        Connecting to {remoteUser?.firstName} {remoteUser?.lastName}
      </p>
      
      <div className="w-64 bg-gray-700 rounded-full h-2 mb-4">
        <div 
          className="bg-blue-500 h-2 rounded-full transition-all duration-500 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>
      
      <p className="text-sm text-gray-300 animate-pulse">
        {progressSteps[currentStep]}
      </p>
    </div>
  );
};

/**
 * Reconnecting state
 */
export const ReconnectingState = ({ attempt = 1, maxAttempts = 3 }) => (
  <div className="flex flex-col items-center justify-center p-6 text-white bg-yellow-900 bg-opacity-50 rounded-lg">
    <div className="relative mb-4">
      <WifiOff className="w-10 h-10 text-yellow-500 animate-pulse" />
      <div className="absolute -top-1 -right-1 w-4 h-4 bg-yellow-500 rounded-full animate-ping" />
    </div>
    <p className="text-lg font-medium mb-2">Reconnecting...</p>
    <p className="text-sm text-gray-300 text-center">
      Connection lost. Attempting to reconnect ({attempt}/{maxAttempts})
    </p>
    <div className="flex space-x-1 mt-3">
      {Array.from({ length: maxAttempts }, (_, i) => (
        <div
          key={i}
          className={`w-2 h-2 rounded-full ${
            i < attempt ? 'bg-yellow-500' : 'bg-gray-600'
          } ${i === attempt - 1 ? 'animate-pulse' : ''}`}
        />
      ))}
    </div>
  </div>
);

/**
 * Call ending state
 */
export const CallEndingState = ({ message = "Ending call..." }) => (
  <div className="flex flex-col items-center justify-center p-8 text-white">
    <div className="relative mb-4">
      <div className="w-16 h-16 bg-red-500 bg-opacity-20 rounded-full flex items-center justify-center">
        <Phone className="w-8 h-8 text-red-500" />
      </div>
      <div className="absolute inset-0 w-16 h-16 border-2 border-red-500 border-opacity-30 rounded-full animate-ping" />
    </div>
    <p className="text-lg font-medium mb-2">{message}</p>
    <div className="flex space-x-2 text-sm text-gray-300">
      <span className="animate-pulse">●</span>
      <span className="animate-pulse delay-100">●</span>
      <span className="animate-pulse delay-200">●</span>
    </div>
  </div>
);

/**
 * Smooth transition wrapper for loading states
 */
export const LoadingStateTransition = ({ children, isVisible, duration = 300 }) => (
  <div
    className={`transition-all duration-${duration} ease-in-out ${
      isVisible 
        ? 'opacity-100 scale-100 translate-y-0' 
        : 'opacity-0 scale-95 translate-y-2 pointer-events-none'
    }`}
  >
    {children}
  </div>
);

/**
 * Progress indicator for multi-step processes
 */
export const StepProgress = ({ currentStep, totalSteps, steps }) => (
  <div className="w-full max-w-md mx-auto">
    <div className="flex justify-between mb-2">
      {steps.map((step, index) => (
        <div
          key={index}
          className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-medium transition-all duration-300 ${
            index < currentStep
              ? 'bg-green-500 text-white'
              : index === currentStep
              ? 'bg-blue-500 text-white animate-pulse'
              : 'bg-gray-600 text-gray-400'
          }`}
        >
          {index + 1}
        </div>
      ))}
    </div>
    <div className="flex justify-between text-xs text-gray-400">
      {steps.map((step, index) => (
        <span
          key={index}
          className={`transition-colors duration-300 ${
            index <= currentStep ? 'text-white' : 'text-gray-500'
          }`}
        >
          {step}
        </span>
      ))}
    </div>
  </div>
);

/**
 * Animated connection quality indicator
 */
export const ConnectionQualityIndicator = ({ quality = 'good', isVisible = true }) => {
  const qualityConfig = {
    excellent: { color: 'text-green-500', bars: 4, label: 'Excellent' },
    good: { color: 'text-green-400', bars: 3, label: 'Good' },
    fair: { color: 'text-yellow-500', bars: 2, label: 'Fair' },
    poor: { color: 'text-red-500', bars: 1, label: 'Poor' }
  };

  const config = qualityConfig[quality] || qualityConfig.good;

  if (!isVisible) return null;

  return (
    <div className="flex items-center space-x-2 text-sm">
      <Wifi className={`w-4 h-4 ${config.color}`} />
      <div className="flex space-x-1">
        {Array.from({ length: 4 }, (_, i) => (
          <div
            key={i}
            className={`w-1 h-3 rounded-full transition-all duration-300 ${
              i < config.bars
                ? `${config.color.replace('text-', 'bg-')} animate-pulse`
                : 'bg-gray-600'
            }`}
            style={{
              animationDelay: `${i * 100}ms`
            }}
          />
        ))}
      </div>
      <span className={`${config.color} font-medium`}>{config.label}</span>
    </div>
  );
};