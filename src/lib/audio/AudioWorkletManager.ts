/**
 * AudioWorkletManager - Complete lifecycle management for AudioWorklet processing
 * 
 * Features:
 * - AudioContext lifecycle management
 * - AudioWorklet and ScriptProcessor fallback
 * - Message passing optimization
 * - Error recovery and reconnection
 * - Performance monitoring
 * - Memory leak prevention
 */

import { getWorkletLoader, isAudioWorkletSupported, WorkletLoadOptions } from './worklets/worklet-loader';

export interface TempoDetectionConfig {
  sensitivity?: number;
  stabilityFactor?: number;
  bufferSize?: number;
  sampleRate?: number;
  latencyHint?: AudioContextLatencyCategory;
}

export interface TempoData {
  bpm: number;
  confidence: number;
  processingTime: number;
  bufferFilled: boolean;
  intervalCount: number;
  threshold?: number;
  maxPeak?: number;
}

export interface OnsetData {
  time: number;
  interval: number;
  bpm: number;
  confidence: number;
}

export interface AudioMetrics {
  latency: number;
  processingTime: number;
  bufferSize: number;
  sampleRate: number;
  droppedFrames: number;
  isWorklet: boolean;
}

export type TempoCallback = (data: TempoData) => void;
export type OnsetCallback = (data: OnsetData) => void;
export type ErrorCallback = (error: Error) => void;
export type MetricsCallback = (metrics: AudioMetrics) => void;

export class AudioWorkletManager {
  private audioContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private processorNode: AudioWorkletNode | ScriptProcessorNode | null = null;
  private analyserNode: AnalyserNode | null = null;
  
  private isRunning: boolean = false;
  private isWorkletMode: boolean = false;
  private config: Required<TempoDetectionConfig>;
  
  // Callbacks
  private onTempo: TempoCallback | null = null;
  private onOnset: OnsetCallback | null = null;
  private onError: ErrorCallback | null = null;
  private onMetrics: MetricsCallback | null = null;
  
  // Performance monitoring
  private startTime: number = 0;
  private frameCount: number = 0;
  private droppedFrames: number = 0;
  private lastFrameTime: number = 0;
  
  // ScriptProcessor fallback state
  private scriptProcessorFallback: any = null; // Will be imported dynamically
  
  // Message throttling
  private lastMetricsTime: number = 0;
  private metricsThrottleMs: number = 100;
  
  constructor(config: TempoDetectionConfig = {}) {
    this.config = {
      sensitivity: config.sensitivity ?? 0.3,
      stabilityFactor: config.stabilityFactor ?? 0.5,
      bufferSize: config.bufferSize ?? 2048,
      sampleRate: config.sampleRate ?? 48000,
      latencyHint: config.latencyHint ?? 'interactive'
    };
  }

  /**
   * Safely extract error message from any error type
   */
  private safeErrorMessage(error: unknown): string {
    try {
      // Handle Error instances
      if (error instanceof Error) {
        return error.message;
      }
      
      // Handle DOMException - use safer approach
      if (error && typeof error === 'object' && error !== null) {
        try {
          // Check for DOMException name safely
          const errorObj = error as Record<string, any>;
          const name = errorObj.name;
          
          if (typeof name === 'string') {
            switch (name) {
              case 'NotAllowedError':
                return 'Microphone access denied';
              case 'NotFoundError':
                return 'No microphone found';
              case 'NotSupportedError':
                return 'Audio capture not supported';
              case 'SecurityError':
                return 'Security error: microphone access blocked';
              case 'OverconstrainedError':
                return 'Audio constraints cannot be satisfied';
              default:
                // Try to get message safely
                const message = errorObj.message;
                if (typeof message === 'string' && message.length > 0) {
                  return message;
                }
                return `${name} error`;
            }
          }
          
          // Try to get message property directly
          const message = errorObj.message;
          if (typeof message === 'string' && message.length > 0) {
            return message;
          }
        } catch (extractError) {
          // Ignore extraction errors and fall through
          console.warn('Error extracting message from error object:', extractError);
        }
      }
      
      // Handle string errors
      if (typeof error === 'string') {
        return error;
      }
      
      // Fallback for any other type
      return 'An unknown error occurred during audio processing';
    } catch (outerError) {
      // If all else fails, return a safe default
      console.warn('Error in safeErrorMessage:', outerError);
      return 'Error details could not be extracted safely';
    }
  }
  
  /**
   * Initialize the audio system
   */
  async initialize(): Promise<void> {
    try {
      // Get the appropriate AudioContext constructor (handle vendor prefixes)
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      
      if (!AudioContextClass) {
        throw new Error('AudioContext is not supported in this browser');
      }
      
      // Create audio context with low latency configuration
      this.audioContext = new AudioContextClass({
        latencyHint: this.config.latencyHint,
        sampleRate: this.config.sampleRate
      });
      
      // Resume context if suspended (required by some browsers)
      if (this.audioContext.state === 'suspended') {
        await this.audioContext.resume();
      }
      
      console.log('🎵 AudioContext initialized:', {
        sampleRate: this.audioContext.sampleRate,
        baseLatency: this.audioContext.baseLatency,
        outputLatency: this.audioContext.outputLatency,
        state: this.audioContext.state
      });
      
    } catch (error) {
      const errorMessage = this.safeErrorMessage(error);
      const audioError = new Error(`Failed to initialize audio context: ${errorMessage}`);
      this.handleError(audioError);
      throw audioError;
    }
  }
  
  /**
   * Start audio processing
   */
  async start(
    onTempo?: TempoCallback,
    onOnset?: OnsetCallback,
    onError?: ErrorCallback,
    onMetrics?: MetricsCallback
  ): Promise<void> {
    if (this.isRunning) {
      throw new Error('Audio processing is already running');
    }
    
    // Store callbacks
    this.onTempo = onTempo || null;
    this.onOnset = onOnset || null;
    this.onError = onError || null;
    this.onMetrics = onMetrics || null;
    
    try {
      // Initialize if not done yet
      if (!this.audioContext) {
        await this.initialize();
      }
      
      // Ensure AudioContext is initialized
      if (!this.audioContext) {
        throw new Error('AudioContext failed to initialize');
      }
      
      // Request microphone access
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          sampleRate: this.config.sampleRate
        }
      });
      
      // Create source node
      this.sourceNode = this.audioContext.createMediaStreamSource(this.mediaStream);
      
      // Create analyser for additional audio analysis
      this.analyserNode = this.audioContext.createAnalyser();
      this.analyserNode.fftSize = 2048;
      this.analyserNode.smoothingTimeConstant = 0;
      
      // Try AudioWorklet first, fallback to ScriptProcessor
      const useWorklet = isAudioWorkletSupported();
      
      if (useWorklet) {
        await this.setupAudioWorklet();
      } else {
        await this.setupScriptProcessor();
      }
      
      // Connect audio graph
      this.sourceNode.connect(this.analyserNode);
      
      this.isRunning = true;
      this.startTime = performance.now();
      
      // Start metrics monitoring
      this.startMetricsMonitoring();
      
      console.log(`✅ Audio processing started (${this.isWorkletMode ? 'AudioWorklet' : 'ScriptProcessor'})`);
      
    } catch (error) {
      await this.cleanup();
      const errorMessage = this.safeErrorMessage(error);
      const startError = new Error(`Failed to start audio processing: ${errorMessage}`);
      this.handleError(startError);
      throw startError;
    }
  }
  
  /**
   * Stop audio processing
   */
  async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }
    
    this.isRunning = false;
    await this.cleanup();
    
    console.log('⏹️ Audio processing stopped');
  }
  
  /**
   * Update configuration
   */
  updateConfig(newConfig: Partial<TempoDetectionConfig>): void {
    Object.assign(this.config, newConfig);
    
    // Update processor parameters if running
    if (this.processorNode && this.isWorkletMode) {
      const workletNode = this.processorNode as AudioWorkletNode;
      
      if (newConfig.sensitivity !== undefined) {
        const sensitivityParam = workletNode.parameters.get('sensitivity');
        if (sensitivityParam && this.audioContext) {
          sensitivityParam.setValueAtTime(
            newConfig.sensitivity,
            this.audioContext.currentTime
          );
        }
      }
      
      if (newConfig.stabilityFactor !== undefined) {
        const stabilityParam = workletNode.parameters.get('stabilityFactor');
        if (stabilityParam && this.audioContext) {
          stabilityParam.setValueAtTime(
            newConfig.stabilityFactor,
            this.audioContext.currentTime
          );
        }
      }
    }
    
    console.log('⚙️ Configuration updated:', newConfig);
  }
  
  /**
   * Get current audio metrics
   */
  getMetrics(): AudioMetrics | null {
    if (!this.audioContext || !this.isRunning) {
      return null;
    }
    
    return {
      latency: (this.audioContext.baseLatency + this.audioContext.outputLatency) * 1000,
      processingTime: this.frameCount > 0 ? (performance.now() - this.startTime) / this.frameCount : 0,
      bufferSize: this.config.bufferSize,
      sampleRate: this.audioContext.sampleRate,
      droppedFrames: this.droppedFrames,
      isWorklet: this.isWorkletMode
    };
  }
  
  /**
   * Setup AudioWorklet processing
   */
  private async setupAudioWorklet(): Promise<void> {
    if (!this.audioContext) {
      throw new Error('AudioContext not initialized');
    }
    
    try {
      // Load tempo processor
      const workletLoader = getWorkletLoader();
      await workletLoader.loadTempoProcessor(this.audioContext, {
        maxRetries: 3,
        retryDelayMs: 500,
        timeoutMs: 10000
      });
      
      // Create AudioWorklet node
      this.processorNode = new AudioWorkletNode(this.audioContext, 'tempo-processor');
      const workletNode = this.processorNode as AudioWorkletNode;
      
      // Set initial parameters
      const sensitivityParam = workletNode.parameters.get('sensitivity');
      if (sensitivityParam) {
        sensitivityParam.setValueAtTime(
          this.config.sensitivity,
          this.audioContext.currentTime
        );
      }
      
      const stabilityParam = workletNode.parameters.get('stabilityFactor');
      if (stabilityParam) {
        stabilityParam.setValueAtTime(
          this.config.stabilityFactor,
          this.audioContext.currentTime
        );
      }
      
      // Setup message handling
      workletNode.port.onmessage = this.handleWorkletMessage.bind(this);
      
      // Connect audio graph
      if (!this.sourceNode) {
        throw new Error('Source node not initialized');
      }
      this.sourceNode.connect(workletNode);
      workletNode.connect(this.audioContext.destination);
      
      this.isWorkletMode = true;
      console.log('🚀 AudioWorklet processor setup complete');
      
    } catch (error) {
      console.warn('⚠️ AudioWorklet setup failed, falling back to ScriptProcessor:', error);
      await this.setupScriptProcessor();
    }
  }
  
  /**
   * Setup ScriptProcessor fallback
   */
  private async setupScriptProcessor(): Promise<void> {
    if (!this.audioContext) {
      throw new Error('AudioContext not initialized');
    }
    
    try {
      // Dynamically import ScriptProcessor fallback
      const { ScriptProcessorFallback } = await import('./fallback/ScriptProcessorFallback');
      
      this.scriptProcessorFallback = new ScriptProcessorFallback({
        audioContext: this.audioContext,
        bufferSize: this.config.bufferSize,
        sensitivity: this.config.sensitivity,
        stabilityFactor: this.config.stabilityFactor
      });
      
      // Setup callbacks
      this.scriptProcessorFallback.onTempo = this.onTempo;
      this.scriptProcessorFallback.onOnset = this.onOnset;
      this.scriptProcessorFallback.onError = this.handleError.bind(this);
      
      // Create and connect ScriptProcessor node
      this.processorNode = this.scriptProcessorFallback.createProcessor();
      if (!this.sourceNode) {
        throw new Error('Source node not initialized');
      }
      if (this.processorNode) {
        this.sourceNode.connect(this.processorNode);
        this.processorNode.connect(this.audioContext.destination);
      }
      
      this.isWorkletMode = false;
      console.log('🔧 ScriptProcessor fallback setup complete');
      
    } catch (error) {
      const errorMessage = this.safeErrorMessage(error);
      throw new Error(`ScriptProcessor fallback failed: ${errorMessage}`);
    }
  }
  
  /**
   * Handle messages from AudioWorklet
   */
  private handleWorkletMessage(event: MessageEvent): void {
    const { type, data } = event.data;
    
    switch (type) {
      case 'update':
        if (this.onTempo) {
          this.onTempo(data as TempoData);
        }
        break;
        
      case 'onset':
        if (this.onOnset) {
          this.onOnset(data as OnsetData);
        }
        break;
        
      case 'error':
        this.handleError(new Error(data.message || 'AudioWorklet error'));
        break;
        
      case 'status':
        console.log('📡 AudioWorklet status:', data.message);
        break;
        
      default:
        console.warn('Unknown message type from AudioWorklet:', type);
    }
    
    this.frameCount++;
  }
  
  /**
   * Start performance metrics monitoring
   */
  private startMetricsMonitoring(): void {
    const monitorMetrics = () => {
      if (!this.isRunning) return;
      
      const currentTime = performance.now();
      
      // Check for frame drops (simplified)
      if (this.lastFrameTime > 0) {
        const expectedInterval = 1000 / 60; // Assume 60fps
        const actualInterval = currentTime - this.lastFrameTime;
        if (actualInterval > expectedInterval * 1.5) {
          this.droppedFrames++;
        }
      }
      this.lastFrameTime = currentTime;
      
      // Send metrics update (throttled)
      if (currentTime - this.lastMetricsTime >= this.metricsThrottleMs && this.onMetrics) {
        const metrics = this.getMetrics();
        if (metrics) {
          this.onMetrics(metrics);
          this.lastMetricsTime = currentTime;
        }
      }
      
      // Schedule next monitoring cycle using requestAnimationFrame for better performance
      if (this.isRunning) {
        requestAnimationFrame(monitorMetrics);
      }
    };
    
    // Start monitoring on next animation frame
    requestAnimationFrame(monitorMetrics);
  }
  
  /**
   * Handle errors with recovery attempts
   */
  private handleError(error: Error): void {
    console.error('🚨 AudioWorkletManager error:', error);
    
    if (this.onError) {
      this.onError(error);
    }
    
    // Attempt recovery for recoverable errors
    if (this.isRunning && error.message.includes('context')) {
      setTimeout(async () => {
        try {
          console.log('🔄 Attempting audio context recovery...');
          await this.stop();
          await this.start(this.onTempo!, this.onOnset!, this.onError!, this.onMetrics!);
          console.log('✅ Audio context recovered successfully');
        } catch (recoveryError) {
          console.error('❌ Recovery failed:', recoveryError);
        }
      }, 1000);
    }
  }
  
  /**
   * Cleanup all resources
   */
  private async cleanup(): Promise<void> {
    // Disconnect and cleanup nodes
    if (this.processorNode) {
      this.processorNode.disconnect();
      this.processorNode = null;
    }
    
    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }
    
    if (this.analyserNode) {
      this.analyserNode.disconnect();
      this.analyserNode = null;
    }
    
    // Stop media stream
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(track => {
        track.stop();
      });
      this.mediaStream = null;
    }
    
    // Close audio context
    if (this.audioContext && this.audioContext.state !== 'closed') {
      await this.audioContext.close();
      this.audioContext = null;
    }
    
    // Cleanup fallback
    if (this.scriptProcessorFallback && this.scriptProcessorFallback.cleanup) {
      this.scriptProcessorFallback.cleanup();
      this.scriptProcessorFallback = null;
    }
    
    // Reset state
    this.isWorkletMode = false;
    this.frameCount = 0;
    this.droppedFrames = 0;
    this.lastFrameTime = 0;
    
    console.log('🧹 Audio resources cleaned up');
  }
  
  /**
   * Get current status
   */
  getStatus() {
    return {
      isRunning: this.isRunning,
      isWorkletMode: this.isWorkletMode,
      hasAudioContext: !!this.audioContext,
      hasMediaStream: !!this.mediaStream,
      contextState: this.audioContext?.state,
      frameCount: this.frameCount,
      droppedFrames: this.droppedFrames
    };
  }
}

/**
 * Convenience function to create manager instance
 */
export function createAudioWorkletManager(config?: TempoDetectionConfig): AudioWorkletManager {
  return new AudioWorkletManager(config);
}