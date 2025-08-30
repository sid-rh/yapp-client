import { MEDIA_CONSTRAINTS } from './video-call-constants';

/**
 * Optimized media stream management utility
 * Provides efficient media stream acquisition, management, and cleanup
 */
export class MediaStreamOptimizer {
  constructor() {
    this.streamCache = new Map();
    this.deviceCache = new Map();
    this.lastDeviceCheck = 0;
    this.deviceCheckInterval = 5000; // 5 seconds
  }

  /**
   * Get optimized media stream with caching and device detection
   */
  async getOptimizedMediaStream(constraints = MEDIA_CONSTRAINTS) {
    try {
      console.log('Getting optimized media stream with constraints:', constraints);
      
      // For now, disable caching to avoid issues - use simple approach
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      
      console.log('Successfully acquired media stream:', stream);
      return stream;
    } catch (error) {
      console.error('Failed to get optimized media stream:', error);
      throw this.handleMediaError(error);
    }
  }

  /**
   * Get available media devices with caching
   */
  async getAvailableDevices() {
    const now = Date.now();
    
    // Use cached devices if recent
    if (this.deviceCache.has('devices') && (now - this.lastDeviceCheck) < this.deviceCheckInterval) {
      return this.deviceCache.get('devices');
    }

    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      this.deviceCache.set('devices', devices);
      this.lastDeviceCheck = now;
      return devices;
    } catch (error) {
      console.warn('Failed to enumerate devices:', error);
      return [];
    }
  }

  /**
   * Optimize media constraints based on available devices and performance
   */
  optimizeConstraints(baseConstraints, devices) {
    const optimized = { ...baseConstraints };

    // Check available video devices
    const videoDevices = devices.filter(device => device.kind === 'videoinput');
    const audioDevices = devices.filter(device => device.kind === 'audioinput');

    // Optimize video constraints
    if (videoDevices.length > 0 && optimized.video) {
      // Prefer higher quality devices if available
      const hasHighQualityCamera = videoDevices.some(device => 
        device.label.toLowerCase().includes('hd') || 
        device.label.toLowerCase().includes('4k')
      );

      if (hasHighQualityCamera) {
        optimized.video = {
          ...optimized.video,
          width: { ideal: 1920, max: 1920 },
          height: { ideal: 1080, max: 1080 },
          frameRate: { ideal: 30, max: 60 }
        };
      } else {
        // Use conservative settings for lower-end cameras
        optimized.video = {
          ...optimized.video,
          width: { ideal: 1280, max: 1280 },
          height: { ideal: 720, max: 720 },
          frameRate: { ideal: 24, max: 30 }
        };
      }
    }

    // Optimize audio constraints
    if (audioDevices.length > 0 && optimized.audio) {
      optimized.audio = {
        ...optimized.audio,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        sampleRate: { ideal: 48000 },
        channelCount: { ideal: 1 }, // Mono for better performance
        latency: { ideal: 0.01 } // Low latency
      };
    }

    return optimized;
  }

  /**
   * Efficiently clean up media stream
   */
  cleanupStream(stream) {
    if (!stream) return;

    try {
      stream.getTracks().forEach(track => {
        track.stop();
        
        // Remove from any peer connections
        if (track.peerConnection) {
          const sender = track.peerConnection.getSenders().find(s => s.track === track);
          if (sender) {
            track.peerConnection.removeTrack(sender);
          }
        }
      });

      // Remove from cache
      for (const [key, cachedStream] of this.streamCache.entries()) {
        if (cachedStream === stream) {
          this.streamCache.delete(key);
          break;
        }
      }
    } catch (error) {
      console.warn('Error during stream cleanup:', error);
    }
  }

  /**
   * Check if stream is still active
   */
  isStreamActive(stream) {
    if (!stream) return false;
    return stream.getTracks().some(track => track.readyState === 'live');
  }

  /**
   * Generate cache key for constraints
   */
  generateCacheKey(constraints) {
    return JSON.stringify(constraints);
  }

  /**
   * Handle media acquisition errors with user-friendly messages
   */
  handleMediaError(error) {
    const errorMap = {
      'NotAllowedError': 'Camera and microphone access denied. Please allow access and try again.',
      'NotFoundError': 'Camera or microphone not found. Please check your devices.',
      'NotReadableError': 'Camera or microphone is already in use by another application.',
      'OverconstrainedError': 'Camera or microphone settings not supported by your device.',
      'SecurityError': 'Media access blocked due to security restrictions.',
      'AbortError': 'Media access was interrupted.',
      'TypeError': 'Invalid media constraints specified.'
    };

    const userMessage = errorMap[error.name] || 'Failed to access camera or microphone.';
    
    return {
      ...error,
      userMessage,
      originalError: error
    };
  }

  /**
   * Clear all caches
   */
  clearCache() {
    // Clean up any cached streams
    for (const stream of this.streamCache.values()) {
      this.cleanupStream(stream);
    }
    
    this.streamCache.clear();
    this.deviceCache.clear();
    this.lastDeviceCheck = 0;
  }

  /**
   * Get stream statistics for monitoring
   */
  getStreamStats(stream) {
    if (!stream) return null;

    const stats = {
      id: stream.id,
      active: stream.active,
      tracks: stream.getTracks().map(track => ({
        kind: track.kind,
        label: track.label,
        enabled: track.enabled,
        muted: track.muted,
        readyState: track.readyState,
        settings: track.getSettings ? track.getSettings() : null
      }))
    };

    return stats;
  }
}

// Create singleton instance
export const mediaStreamOptimizer = new MediaStreamOptimizer();

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
  mediaStreamOptimizer.clearCache();
});