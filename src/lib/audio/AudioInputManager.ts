/**
 * Audio Input Manager
 * 
 * Manages audio input with low-latency configuration, gain control,
 * noise gate, and real-time level monitoring for BPM detection.
 */

import {
  requestAudioPermission,
  getAudioInputDevices,
  createOptimizedAudioStream,
  activateIOSAudio,
  checkLowLatencySupport,
  type AudioDevice,
  type AudioPermissionOptions
} from '../../utils/audio-permissions';

// Re-export types for external use
export type { AudioDevice } from '../../utils/audio-permissions';

export interface AudioInputConfig {
  sampleRate: number;
  bufferSize: number;
  channelCount: number;
  latency: number;
  gain: number;
  noiseGate: {
    enabled: boolean;
    threshold: number; // dB
    attack: number; // ms
    release: number; // ms
  };
}

export interface AudioLevelData {
  peak: number;
  rms: number;
  frequency: number;
  timestamp: number;
}

export interface AudioInputState {
  isActive: boolean;
  isCalibrated: boolean;
  deviceId: string | null;
  sampleRate: number;
  latency: number;
  errorMessage: string | null;
}

export type AudioInputEventType = 
  | 'level-update'
  | 'state-change'
  | 'error'
  | 'device-change'
  | 'calibration-update';

export interface AudioInputEvent {
  type: AudioInputEventType;
  data: any;
  timestamp: number;
}

export class AudioInputManager extends EventTarget {
  private audioContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private gainNode: GainNode | null = null;
  private analyserNode: AnalyserNode | null = null;
  private workletNode: AudioWorkletNode | null = null;
  
  // Noise gate components
  private noiseGateNode: AudioWorkletNode | null = null;
  private compressorNode: DynamicsCompressorNode | null = null;
  
  // Analysis buffers
  private analyserBuffer: Float32Array | null = null;
  private frequencyData: Uint8Array | null = null;
  private levelMonitorActive = false;
  private monitoringInterval: number | null = null;
  
  // Configuration
  private config: AudioInputConfig = {
    sampleRate: 48000,
    bufferSize: 128, // Ultra low-latency
    channelCount: 1,
    latency: 0.01, // 10ms target
    gain: 1.0,
    noiseGate: {
      enabled: true,
      threshold: -40, // dB
      attack: 1, // ms
      release: 100 // ms
    }
  };
  
  // State management
  private state: AudioInputState = {
    isActive: false,
    isCalibrated: false,
    deviceId: null,
    sampleRate: 48000,
    latency: 0,
    errorMessage: null
  };
  
  // Device management
  private availableDevices: AudioDevice[] = [];
  private deviceChangeListener: (() => void) | null = null;

  constructor(config?: Partial<AudioInputConfig>) {
    super();
    
    if (config) {
      this.config = { ...this.config, ...config };
    }
    
    // Set up device change monitoring
    this.setupDeviceMonitoring();
    
    // Check for low-latency support
    const support = checkLowLatencySupport();
    if (!support.audioWorklet) {
      console.warn('AudioWorklet not supported - falling back to ScriptProcessor');
    }
  }

  /**
   * Initialize the audio input system
   */
  async initialize(): Promise<boolean> {
    try {
      // Activate iOS audio if needed
      if (!await activateIOSAudio()) {
        console.warn('iOS audio activation failed');
      }

      // Request audio permissions
      const permissionResult = await requestAudioPermission({
        sampleRate: this.config.sampleRate,
        channelCount: this.config.channelCount,
        latency: this.config.latency,
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false
      });

      if (!permissionResult.granted) {
        this.setState({ errorMessage: permissionResult.error || 'Permission denied' });
        return false;
      }

      // Get available devices
      await this.refreshDevices();
      
      // Initialize AudioContext with low-latency settings
      await this.createAudioContext();
      
      this.setState({ 
        errorMessage: null,
        sampleRate: this.audioContext?.sampleRate || this.config.sampleRate 
      });
      
      return true;
      
    } catch (error: any) {
      console.error('AudioInputManager initialization failed:', error);
      this.setState({ errorMessage: error.message });
      return false;
    }
  }

  /**
   * Start audio input with specified device
   */
  async startInput(deviceId?: string): Promise<boolean> {
    try {
      if (!this.audioContext) {
        throw new Error('AudioContext not initialized');
      }

      // Stop any existing input
      await this.stopInput();

      // Create optimized audio stream
      const targetDeviceId = deviceId || this.availableDevices[0]?.deviceId;
      this.mediaStream = await createOptimizedAudioStream(targetDeviceId, {
        sampleRate: this.config.sampleRate,
        channelCount: this.config.channelCount,
        latency: this.config.latency,
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false
      });

      // Create audio nodes
      await this.setupAudioNodes();
      
      // Start level monitoring
      this.startLevelMonitoring();
      
      this.setState({ 
        isActive: true,
        deviceId: targetDeviceId || null,
        latency: this.measureActualLatency()
      });
      
      this.emitEvent('state-change', this.state);
      return true;
      
    } catch (error: any) {
      console.error('Failed to start audio input:', error);
      this.setState({ errorMessage: error.message });
      this.emitEvent('error', error.message);
      return false;
    }
  }

  /**
   * Stop audio input
   */
  async stopInput(): Promise<void> {
    try {
      // Stop level monitoring
      this.stopLevelMonitoring();
      
      // Disconnect and clean up audio nodes
      if (this.workletNode) {
        this.workletNode.disconnect();
        this.workletNode = null;
      }
      
      if (this.noiseGateNode) {
        this.noiseGateNode.disconnect();
        this.noiseGateNode = null;
      }
      
      if (this.compressorNode) {
        this.compressorNode.disconnect();
        this.compressorNode = null;
      }
      
      if (this.analyserNode) {
        this.analyserNode.disconnect();
        this.analyserNode = null;
      }
      
      if (this.gainNode) {
        this.gainNode.disconnect();
        this.gainNode = null;
      }
      
      if (this.sourceNode) {
        this.sourceNode.disconnect();
        this.sourceNode = null;
      }
      
      // Stop media stream
      if (this.mediaStream) {
        this.mediaStream.getTracks().forEach(track => track.stop());
        this.mediaStream = null;
      }
      
      this.setState({ 
        isActive: false,
        deviceId: null,
        latency: 0
      });
      
      this.emitEvent('state-change', this.state);
      
    } catch (error: any) {
      console.error('Error stopping audio input:', error);
      this.setState({ errorMessage: error.message });
    }
  }

  /**
   * Set input gain (0.0 to 2.0)
   */
  setGain(gain: number): void {
    const clampedGain = Math.max(0, Math.min(2, gain));
    this.config.gain = clampedGain;
    
    if (this.gainNode) {
      // Smooth gain transition to avoid clicks
      this.gainNode.gain.setTargetAtTime(
        clampedGain,
        this.audioContext!.currentTime,
        0.01 // 10ms time constant
      );
    }
  }

  /**
   * Configure noise gate
   */
  setNoiseGate(config: Partial<AudioInputConfig['noiseGate']>): void {
    this.config.noiseGate = { ...this.config.noiseGate, ...config };
    
    if (this.noiseGateNode) {
      // Update noise gate parameters
      this.noiseGateNode.parameters.get('threshold')?.setValueAtTime(
        this.dbToLinear(this.config.noiseGate.threshold),
        this.audioContext!.currentTime
      );
      
      this.noiseGateNode.parameters.get('attack')?.setValueAtTime(
        this.config.noiseGate.attack / 1000, // Convert ms to seconds
        this.audioContext!.currentTime
      );
      
      this.noiseGateNode.parameters.get('release')?.setValueAtTime(
        this.config.noiseGate.release / 1000,
        this.audioContext!.currentTime
      );
    }
  }

  /**
   * Get current audio levels
   */
  getCurrentLevels(): AudioLevelData | null {
    if (!this.analyserNode || !this.analyserBuffer || !this.frequencyData) {
      return null;
    }

    // Get time domain data for level analysis
    const tempBuffer = new Float32Array(this.analyserNode.fftSize);
    this.analyserNode.getFloatTimeDomainData(tempBuffer);
    
    // Calculate peak and RMS
    let peak = 0;
    let sum = 0;
    
    for (let i = 0; i < tempBuffer.length; i++) {
      const sample = Math.abs(tempBuffer[i]);
      peak = Math.max(peak, sample);
      sum += sample * sample;
    }
    
    const rms = Math.sqrt(sum / tempBuffer.length);
    
    // Get frequency data for spectral analysis
    const tempFreqBuffer = new Uint8Array(this.analyserNode.frequencyBinCount);
    this.analyserNode.getByteFrequencyData(tempFreqBuffer);
    
    // Find dominant frequency (simplified)
    let maxBin = 0;
    let maxMagnitude = 0;
    
    for (let i = 1; i < tempFreqBuffer.length / 2; i++) {
      if (tempFreqBuffer[i] > maxMagnitude) {
        maxMagnitude = tempFreqBuffer[i];
        maxBin = i;
      }
    }
    
    const frequency = (maxBin * this.audioContext!.sampleRate) / (2 * tempFreqBuffer.length);
    
    return {
      peak,
      rms,
      frequency,
      timestamp: Date.now()
    };
  }

  /**
   * Get available audio devices
   */
  async refreshDevices(): Promise<AudioDevice[]> {
    try {
      this.availableDevices = await getAudioInputDevices();
      this.emitEvent('device-change', this.availableDevices);
      return this.availableDevices;
    } catch (error: any) {
      console.error('Failed to refresh devices:', error);
      this.setState({ errorMessage: error.message });
      return [];
    }
  }

  /**
   * Get current state
   */
  getState(): AudioInputState {
    return { ...this.state };
  }

  /**
   * Get current configuration
   */
  getConfig(): AudioInputConfig {
    return { ...this.config };
  }

  /**
   * Get available devices
   */
  getDevices(): AudioDevice[] {
    return [...this.availableDevices];
  }

  /**
   * Clean up resources
   */
  async destroy(): Promise<void> {
    await this.stopInput();
    
    if (this.deviceChangeListener) {
      navigator.mediaDevices?.removeEventListener('devicechange', this.deviceChangeListener);
      this.deviceChangeListener = null;
    }
    
    if (this.audioContext && this.audioContext.state !== 'closed') {
      await this.audioContext.close();
    }
    
    this.audioContext = null;
  }

  // Private methods

  private async createAudioContext(): Promise<void> {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    
    if (!AudioContextClass) {
      throw new Error('Web Audio API not supported');
    }

    // Create AudioContext with low-latency configuration
    const contextOptions: AudioContextOptions = {
      sampleRate: this.config.sampleRate,
      latencyHint: 'interactive' // Prioritize low latency
    };

    this.audioContext = new AudioContextClass(contextOptions);
    
    // Resume context if suspended (required on some browsers)
    if (this.audioContext.state === 'suspended') {
      await this.audioContext.resume();
    }

    console.log(`AudioContext initialized: ${this.audioContext.sampleRate}Hz, latency hint: interactive`);
  }

  private async setupAudioNodes(): Promise<void> {
    if (!this.audioContext || !this.mediaStream) {
      throw new Error('AudioContext or MediaStream not available');
    }

    // Create source node
    this.sourceNode = this.audioContext.createMediaStreamSource(this.mediaStream);
    
    // Create gain node for volume control
    this.gainNode = this.audioContext.createGain();
    this.gainNode.gain.value = this.config.gain;
    
    // Create analyser for level monitoring
    this.analyserNode = this.audioContext.createAnalyser();
    this.analyserNode.fftSize = 2048;
    this.analyserNode.smoothingTimeConstant = 0.3;
    
    // Prepare analysis buffers
    const fftSize = this.analyserNode.fftSize;
    const frequencyBinCount = this.analyserNode.frequencyBinCount;
    this.analyserBuffer = new Float32Array(new ArrayBuffer(fftSize * 4));
    this.frequencyData = new Uint8Array(new ArrayBuffer(frequencyBinCount));
    
    // Create compressor for dynamics control
    this.compressorNode = this.audioContext.createDynamicsCompressor();
    this.compressorNode.threshold.value = -24;
    this.compressorNode.knee.value = 30;
    this.compressorNode.ratio.value = 12;
    this.compressorNode.attack.value = 0.003; // 3ms
    this.compressorNode.release.value = 0.25; // 250ms
    
    // Connect nodes: source -> gain -> compressor -> analyser
    this.sourceNode.connect(this.gainNode);
    this.gainNode.connect(this.compressorNode);
    this.compressorNode.connect(this.analyserNode);
    
    // Try to load and connect noise gate worklet
    await this.setupNoiseGateWorklet();
    
    console.log('Audio nodes setup completed');
  }

  private async setupNoiseGateWorklet(): Promise<void> {
    if (!this.audioContext || !checkLowLatencySupport().audioWorklet) {
      return; // Skip worklet setup if not supported
    }

    try {
      // Load noise gate worklet (would need to be implemented)
      // For now, we'll skip this advanced feature
      console.log('Noise gate worklet setup skipped - not implemented yet');
      
    } catch (error) {
      console.warn('Failed to setup noise gate worklet:', error);
    }
  }

  private startLevelMonitoring(): void {
    if (this.levelMonitorActive || !this.analyserNode) {
      return;
    }

    this.levelMonitorActive = true;
    
    const updateLevels = () => {
      if (!this.levelMonitorActive) {
        return;
      }

      const levels = this.getCurrentLevels();
      if (levels) {
        this.emitEvent('level-update', levels);
      }

      // Schedule next update (targeting ~60fps for UI updates)
      this.monitoringInterval = requestAnimationFrame(updateLevels);
    };

    updateLevels();
  }

  private stopLevelMonitoring(): void {
    this.levelMonitorActive = false;
    
    if (this.monitoringInterval) {
      cancelAnimationFrame(this.monitoringInterval);
      this.monitoringInterval = null;
    }
  }

  private setupDeviceMonitoring(): void {
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.addEventListener !== 'function') {
      return;
    }

    this.deviceChangeListener = () => {
      this.refreshDevices().catch(error => {
        console.error('Error refreshing devices on change:', error);
      });
    };

    navigator.mediaDevices.addEventListener('devicechange', this.deviceChangeListener);
  }

  private measureActualLatency(): number {
    // Simplified latency estimation based on buffer size and sample rate
    // In a real implementation, this would use more sophisticated measurement
    if (!this.audioContext) {
      return 0;
    }

    const bufferLatency = (this.config.bufferSize / this.audioContext.sampleRate) * 1000;
    const outputLatency = this.audioContext.outputLatency || 0;
    const baseLatency = this.audioContext.baseLatency || 0;
    
    return bufferLatency + (outputLatency * 1000) + (baseLatency * 1000);
  }

  private setState(updates: Partial<AudioInputState>): void {
    this.state = { ...this.state, ...updates };
  }

  private emitEvent(type: AudioInputEventType, data: any): void {
    const event = new CustomEvent('audioinput', {
      detail: {
        type,
        data,
        timestamp: Date.now()
      }
    });
    
    this.dispatchEvent(event);
  }

  private dbToLinear(db: number): number {
    return Math.pow(10, db / 20);
  }

  private linearToDb(linear: number): number {
    return 20 * Math.log10(Math.max(linear, 1e-10));
  }
}