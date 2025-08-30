/**
 * Tempo Detection Algorithm Interface
 * 
 * Provides a standardized interface for tempo detection algorithms to enable
 * easy swapping and comparison. Each algorithm must implement this interface
 * to participate in benchmarking and production use.
 */

export interface TempoDetectionResult {
  /** Detected tempo in BPM */
  bpm: number;
  /** Confidence score (0-1) */
  confidence: number;
  /** Processing latency in milliseconds */
  latency: number;
  /** Onset timestamps in seconds */
  onsets: number[];
  /** Beat intervals in seconds */
  intervals: number[];
  /** Additional algorithm-specific metadata */
  metadata?: Record<string, any>;
}

export interface AlgorithmParameters {
  /** Sample rate of the audio */
  sampleRate: number;
  /** Buffer size for processing */
  bufferSize: number;
  /** Minimum BPM to detect */
  minBpm: number;
  /** Maximum BPM to detect */
  maxBpm: number;
  /** Onset detection sensitivity (0-1) */
  sensitivity: number;
  /** Algorithm-specific parameters */
  [key: string]: any;
}

export interface PerformanceMetrics {
  /** Average processing time per buffer in milliseconds */
  avgProcessingTime: number;
  /** Maximum processing time in milliseconds */
  maxProcessingTime: number;
  /** CPU usage percentage estimate */
  cpuUsage: number;
  /** Memory usage in bytes */
  memoryUsage: number;
  /** Number of buffers processed */
  buffersProcessed: number;
}

export interface AlgorithmCapabilities {
  /** Algorithm name */
  name: string;
  /** Algorithm version */
  version: string;
  /** Supported sample rates */
  supportedSampleRates: number[];
  /** Optimal buffer sizes */
  optimalBufferSizes: number[];
  /** BPM detection range */
  bpmRange: [number, number];
  /** Supports real-time processing */
  realTimeCapable: boolean;
  /** Noise resilience level (0-10) */
  noiseResilience: number;
  /** Polyrhythm support level (0-10) */
  polyrhythmSupport: number;
}

/**
 * Base interface for tempo detection algorithms
 */
export abstract class TempoDetectionAlgorithm {
  protected parameters: AlgorithmParameters;
  protected metrics: PerformanceMetrics;
  protected isInitialized: boolean = false;

  constructor(parameters: AlgorithmParameters) {
    this.parameters = parameters;
    this.metrics = {
      avgProcessingTime: 0,
      maxProcessingTime: 0,
      cpuUsage: 0,
      memoryUsage: 0,
      buffersProcessed: 0
    };
  }

  /**
   * Initialize the algorithm with given parameters
   */
  abstract initialize(): Promise<void>;

  /**
   * Process audio buffer and return tempo detection result
   * @param audioBuffer Audio samples (mono)
   * @param timestamp Current timestamp in seconds
   */
  abstract processBuffer(audioBuffer: Float32Array, timestamp: number): Promise<TempoDetectionResult>;

  /**
   * Reset algorithm state (useful for live processing)
   */
  abstract reset(): void;

  /**
   * Get algorithm capabilities and metadata
   */
  abstract getCapabilities(): AlgorithmCapabilities;

  /**
   * Get current performance metrics
   */
  getMetrics(): PerformanceMetrics {
    return { ...this.metrics };
  }

  /**
   * Update algorithm parameters dynamically
   */
  updateParameters(newParameters: Partial<AlgorithmParameters>): void {
    this.parameters = { ...this.parameters, ...newParameters };
  }

  /**
   * Validate input parameters
   */
  protected validateParameters(): void {
    const { sampleRate, bufferSize, minBpm, maxBpm, sensitivity } = this.parameters;

    if (!sampleRate || sampleRate < 8000 || sampleRate > 192000) {
      throw new Error(`Invalid sample rate: ${sampleRate}. Must be between 8000-192000 Hz`);
    }

    if (!bufferSize || bufferSize < 64 || bufferSize > 8192) {
      throw new Error(`Invalid buffer size: ${bufferSize}. Must be between 64-8192 samples`);
    }

    if (minBpm >= maxBpm || minBpm < 30 || maxBpm > 300) {
      throw new Error(`Invalid BPM range: ${minBpm}-${maxBpm}. Must be 30-300 BPM with minBpm < maxBpm`);
    }

    if (sensitivity < 0 || sensitivity > 1) {
      throw new Error(`Invalid sensitivity: ${sensitivity}. Must be between 0-1`);
    }
  }

  /**
   * Update performance metrics
   */
  protected updateMetrics(processingTime: number): void {
    this.metrics.buffersProcessed++;
    
    // Update processing time metrics
    const totalTime = this.metrics.avgProcessingTime * (this.metrics.buffersProcessed - 1) + processingTime;
    this.metrics.avgProcessingTime = totalTime / this.metrics.buffersProcessed;
    this.metrics.maxProcessingTime = Math.max(this.metrics.maxProcessingTime, processingTime);

    // Estimate CPU usage (rough approximation)
    const bufferDurationMs = (this.parameters.bufferSize / this.parameters.sampleRate) * 1000;
    this.metrics.cpuUsage = Math.min(100, (processingTime / bufferDurationMs) * 100);

    // Memory usage would need to be measured externally or estimated based on algorithm
    // For now, provide a rough estimate based on buffer sizes and internal state
    this.metrics.memoryUsage = this.estimateMemoryUsage();
  }

  /**
   * Estimate memory usage (override in subclasses for accuracy)
   */
  protected estimateMemoryUsage(): number {
    // Base memory estimate: buffers + basic state
    return this.parameters.bufferSize * 4 + 1024; // 4 bytes per sample + 1KB overhead
  }
}

/**
 * Algorithm factory for creating and comparing different algorithms
 */
export class AlgorithmFactory {
  private static algorithms = new Map<string, new (parameters: AlgorithmParameters) => TempoDetectionAlgorithm>();

  static register(name: string, algorithmClass: new (parameters: AlgorithmParameters) => TempoDetectionAlgorithm): void {
    this.algorithms.set(name, algorithmClass);
  }

  static create(name: string, parameters: AlgorithmParameters): TempoDetectionAlgorithm {
    const AlgorithmClass = this.algorithms.get(name);
    if (!AlgorithmClass) {
      throw new Error(`Algorithm not found: ${name}. Available: ${Array.from(this.algorithms.keys()).join(', ')}`);
    }
    return new AlgorithmClass(parameters);
  }

  static getAvailableAlgorithms(): string[] {
    return Array.from(this.algorithms.keys());
  }
}

/**
 * Utility functions for algorithm development and testing
 */
export class AlgorithmUtils {
  /**
   * Convert frequency to BPM
   */
  static frequencyToBpm(frequency: number): number {
    return frequency * 60;
  }

  /**
   * Convert BPM to frequency
   */
  static bpmToFrequency(bpm: number): number {
    return bpm / 60;
  }

  /**
   * Calculate RMS energy of audio buffer
   */
  static calculateRMS(buffer: Float32Array): number {
    let sum = 0;
    for (let i = 0; i < buffer.length; i++) {
      sum += buffer[i] * buffer[i];
    }
    return Math.sqrt(sum / buffer.length);
  }

  /**
   * Apply Hanning window to buffer
   */
  static applyHanningWindow(buffer: Float32Array): Float32Array {
    const windowed = new Float32Array(buffer.length);
    const N = buffer.length;
    
    for (let i = 0; i < N; i++) {
      const window = 0.5 * (1 - Math.cos(2 * Math.PI * i / (N - 1)));
      windowed[i] = buffer[i] * window;
    }
    
    return windowed;
  }

  /**
   * Find peaks in an array
   */
  static findPeaks(data: number[], threshold: number = 0.5, minDistance: number = 1): number[] {
    const peaks: number[] = [];
    
    for (let i = minDistance; i < data.length - minDistance; i++) {
      if (data[i] > threshold) {
        let isPeak = true;
        
        // Check if it's higher than neighbors
        for (let j = i - minDistance; j <= i + minDistance; j++) {
          if (j !== i && data[j] >= data[i]) {
            isPeak = false;
            break;
          }
        }
        
        if (isPeak) {
          peaks.push(i);
        }
      }
    }
    
    return peaks;
  }

  /**
   * Calculate median of array
   */
  static median(values: number[]): number {
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 0 
      ? (sorted[mid - 1] + sorted[mid]) / 2 
      : sorted[mid];
  }

  /**
   * Calculate standard deviation
   */
  static standardDeviation(values: number[]): number {
    const mean = values.reduce((sum, val) => sum + val, 0) / values.length;
    const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
    return Math.sqrt(variance);
  }
}