import { RTC_CONFIGURATION } from './video-call-constants';

/**
 * WebRTC connection optimizer for faster call setup and better performance
 */
export class WebRTCOptimizer {
  constructor() {
    this.connectionPool = new Map();
    this.iceGatheringCache = new Map();
    this.statsCollector = null;
  }

  /**
   * Create optimized peer connection with pre-gathering ICE candidates
   */
  async createOptimizedPeerConnection(callId) {
    try {
      console.log('Creating new optimized peer connection for call:', callId);
      const pc = new RTCPeerConnection(this.getOptimizedRTCConfiguration());

      // Set up connection monitoring (but skip pre-gathering for now to avoid issues)
      this.setupConnectionMonitoring(pc, callId);

      // Cache the connection
      this.connectionPool.set(callId, pc);

      return pc;
    } catch (error) {
      console.error('Failed to create optimized peer connection:', error);
      throw error;
    }
  }

  /**
   * Get optimized RTC configuration with additional STUN/TURN servers
   */
  getOptimizedRTCConfiguration() {
    return {
      ...RTC_CONFIGURATION,
      iceServers: [
        ...RTC_CONFIGURATION.iceServers,
        // Additional STUN servers for better connectivity
        { urls: 'stun:stun2.l.google.com:19302' },
        { urls: 'stun:stun3.l.google.com:19302' },
        { urls: 'stun:stun4.l.google.com:19302' }
      ],
      iceCandidatePoolSize: 10, // Pre-gather ICE candidates
      bundlePolicy: 'max-bundle', // Bundle all media on single transport
      rtcpMuxPolicy: 'require', // Multiplex RTP and RTCP
      iceTransportPolicy: 'all' // Use all available transports
    };
  }

  /**
   * Pre-gather ICE candidates to speed up connection establishment
   */
  async preGatherICECandidates(peerConnection, callId) {
    return new Promise((resolve) => {
      const candidates = [];
      let gatheringTimeout;

      const handleIceCandidate = (event) => {
        if (event.candidate) {
          candidates.push(event.candidate);
        } else {
          // ICE gathering complete
          clearTimeout(gatheringTimeout);
          this.iceGatheringCache.set(callId, candidates);
          console.log(`Pre-gathered ${candidates.length} ICE candidates for call ${callId}`);
          resolve(candidates);
        }
      };

      peerConnection.addEventListener('icecandidate', handleIceCandidate);

      // Create a dummy offer to trigger ICE gathering
      peerConnection.createOffer({ iceRestart: false })
        .then(offer => peerConnection.setLocalDescription(offer))
        .catch(error => {
          console.warn('Failed to pre-gather ICE candidates:', error);
          resolve([]);
        });

      // Timeout after 5 seconds
      gatheringTimeout = setTimeout(() => {
        console.log(`ICE gathering timeout for call ${callId}, using ${candidates.length} candidates`);
        this.iceGatheringCache.set(callId, candidates);
        resolve(candidates);
      }, 5000);
    });
  }

  /**
   * Set up connection monitoring and optimization
   */
  setupConnectionMonitoring(peerConnection, callId) {
    let lastStatsTime = 0;
    const statsInterval = 2000; // Check stats every 2 seconds

    peerConnection.addEventListener('iceconnectionstatechange', () => {
      if (peerConnection.iceConnectionState === 'connected') {
        this.startStatsCollection(peerConnection, callId);
      } else if (peerConnection.iceConnectionState === 'failed') {
        this.handleConnectionFailure(peerConnection, callId);
      }
    });

    peerConnection.addEventListener('connectionstatechange', () => {
      if (peerConnection.connectionState === 'closed') {
        this.cleanupConnection(callId);
      }
    });

    // Monitor connection quality
    const monitorConnection = async () => {
      const now = Date.now();
      if (now - lastStatsTime >= statsInterval && peerConnection.connectionState === 'connected') {
        lastStatsTime = now;
        await this.collectConnectionStats(peerConnection, callId);
      }
    };

    const monitoringInterval = setInterval(monitorConnection, 1000);
    
    // Store interval for cleanup
    peerConnection._monitoringInterval = monitoringInterval;
  }

  /**
   * Start collecting connection statistics
   */
  async startStatsCollection(peerConnection, callId) {
    try {
      const stats = await peerConnection.getStats();
      const connectionStats = this.parseConnectionStats(stats);
      
      // Optimize based on stats
      this.optimizeBasedOnStats(peerConnection, connectionStats);
    } catch (error) {
      // Silently handle stats collection errors
    }
  }

  /**
   * Collect and analyze connection statistics
   */
  async collectConnectionStats(peerConnection, callId) {
    try {
      const stats = await peerConnection.getStats();
      const parsedStats = this.parseConnectionStats(stats);
      
      // Check for quality issues
      if (parsedStats.packetsLost > 50 || parsedStats.rtt > 500) {
        console.warn(`Connection quality issues detected for ${callId}:`, parsedStats);
        // Could trigger quality adjustment here
      }
      
      return parsedStats;
    } catch (error) {
      console.warn('Failed to collect connection stats:', error);
      return null;
    }
  }

  /**
   * Parse WebRTC statistics
   */
  parseConnectionStats(stats) {
    const parsedStats = {
      packetsLost: 0,
      packetsReceived: 0,
      bytesReceived: 0,
      bytesSent: 0,
      rtt: 0,
      jitter: 0,
      frameRate: 0,
      resolution: { width: 0, height: 0 }
    };

    stats.forEach(report => {
      if (report.type === 'inbound-rtp' && report.mediaType === 'video') {
        parsedStats.packetsLost += report.packetsLost || 0;
        parsedStats.packetsReceived += report.packetsReceived || 0;
        parsedStats.bytesReceived += report.bytesReceived || 0;
        parsedStats.jitter = report.jitter || 0;
        parsedStats.frameRate = report.framesPerSecond || 0;
        parsedStats.resolution.width = report.frameWidth || 0;
        parsedStats.resolution.height = report.frameHeight || 0;
      } else if (report.type === 'outbound-rtp' && report.mediaType === 'video') {
        parsedStats.bytesSent += report.bytesSent || 0;
      } else if (report.type === 'candidate-pair' && report.state === 'succeeded') {
        parsedStats.rtt = report.currentRoundTripTime * 1000 || 0; // Convert to ms
      }
    });

    return parsedStats;
  }

  /**
   * Optimize connection based on statistics
   */
  optimizeBasedOnStats(peerConnection, stats) {
    // Adjust bitrate based on packet loss
    if (stats.packetsLost > 20) {
      console.log('High packet loss detected, reducing bitrate');
      this.adjustBitrate(peerConnection, 'reduce');
    } else if (stats.packetsLost < 5 && stats.rtt < 100) {
      console.log('Good connection quality, increasing bitrate');
      this.adjustBitrate(peerConnection, 'increase');
    }

    // Adjust frame rate based on performance
    if (stats.frameRate < 15 && stats.rtt > 200) {
      console.log('Poor performance detected, reducing frame rate');
      this.adjustFrameRate(peerConnection, 15);
    }
  }

  /**
   * Adjust bitrate for better performance
   */
  async adjustBitrate(peerConnection, direction) {
    try {
      const senders = peerConnection.getSenders();
      
      for (const sender of senders) {
        if (sender.track && sender.track.kind === 'video') {
          const params = sender.getParameters();
          
          if (params.encodings && params.encodings.length > 0) {
            const encoding = params.encodings[0];
            const currentBitrate = encoding.maxBitrate || 1000000; // Default 1Mbps
            
            if (direction === 'reduce') {
              encoding.maxBitrate = Math.max(currentBitrate * 0.8, 200000); // Min 200kbps
            } else if (direction === 'increase') {
              encoding.maxBitrate = Math.min(currentBitrate * 1.2, 2000000); // Max 2Mbps
            }
            
            await sender.setParameters(params);
            console.log(`Adjusted bitrate to ${encoding.maxBitrate}bps`);
          }
        }
      }
    } catch (error) {
      console.warn('Failed to adjust bitrate:', error);
    }
  }

  /**
   * Adjust frame rate for better performance
   */
  async adjustFrameRate(peerConnection, targetFrameRate) {
    try {
      const senders = peerConnection.getSenders();
      
      for (const sender of senders) {
        if (sender.track && sender.track.kind === 'video') {
          const params = sender.getParameters();
          
          if (params.encodings && params.encodings.length > 0) {
            params.encodings[0].maxFramerate = targetFrameRate;
            await sender.setParameters(params);
            console.log(`Adjusted frame rate to ${targetFrameRate}fps`);
          }
        }
      }
    } catch (error) {
      console.warn('Failed to adjust frame rate:', error);
    }
  }

  /**
   * Handle connection failure with retry logic
   */
  async handleConnectionFailure(peerConnection, callId) {
    try {
      // Try ICE restart
      const offer = await peerConnection.createOffer({ iceRestart: true });
      await peerConnection.setLocalDescription(offer);
      
      console.log('ICE restart initiated for connection recovery');
    } catch (error) {
      console.error('Failed to restart ICE connection:', error);
    }
  }

  /**
   * Clean up connection resources
   */
  cleanupConnection(callId) {
    const connection = this.connectionPool.get(callId);
    
    if (connection) {
      // Clear monitoring interval
      if (connection._monitoringInterval) {
        clearInterval(connection._monitoringInterval);
      }
      
      // Remove from pool
      this.connectionPool.delete(callId);
    }
    
    // Clear ICE cache
    this.iceGatheringCache.delete(callId);
    
    console.log(`Cleaned up connection resources for ${callId}`);
  }

  /**
   * Get cached ICE candidates
   */
  getCachedICECandidates(callId) {
    return this.iceGatheringCache.get(callId) || [];
  }

  /**
   * Clean up all connections
   */
  cleanup() {
    for (const [callId, connection] of this.connectionPool.entries()) {
      if (connection._monitoringInterval) {
        clearInterval(connection._monitoringInterval);
      }
      
      if (connection.connectionState !== 'closed') {
        connection.close();
      }
    }
    
    this.connectionPool.clear();
    this.iceGatheringCache.clear();
    
    if (this.statsCollector) {
      clearInterval(this.statsCollector);
      this.statsCollector = null;
    }
  }
}

// Create singleton instance
export const webrtcOptimizer = new WebRTCOptimizer();

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
  webrtcOptimizer.cleanup();
});