/**
 * Spectral Flux Onset Detection Algorithm
 * 
 * Uses spectral flux (rate of change in frequency spectrum) to detect onsets
 * and then analyzes onset intervals to determine tempo. This approach is
 * particularly effective for percussive content and drum patterns.
 * 
 * Algorithm Overview:
 * 1. Compute FFT of audio buffer
 * 2. Calculate spectral flux between consecutive frames
 * 3. Apply peak picking to find onset candidates
 * 4. Analyze onset intervals to estimate tempo
 * 5. Use median filtering and confidence scoring
 */

import { TempoDetectionAlgorithm, TempoDetectionResult, AlgorithmParameters, AlgorithmCapabilities, AlgorithmUtils } from '../algorithm-interface';

interface SpectralFluxState {
  previousSpectrum: Float32Array;
  onsetBuffer: number[];
  intervalBuffer: number[];
  spectralFluxHistory: number[];
  lastOnsetTime: number;
  frameCount: number;
}

export class SpectralFluxAlgorithm extends TempoDetectionAlgorithm {
  private fftSize: number;
  private hopSize: number;
  private state: SpectralFluxState;
  private windowFunction: Float32Array;
  private freqBins: Float32Array;
  private magnitude: Float32Array;
  
  // Algorithm parameters
  private spectralFluxThreshold: number = 0.3;
  private onsetThreshold: number = 0.5;
  private adaptiveThreshold: boolean = true;
  private medianFilterSize: number = 5;
  private minIntervalMs: number = 200; // 300 BPM max
  private maxIntervalMs: number = 2000; // 30 BPM min

  constructor(parameters: AlgorithmParameters) {
    super(parameters);
    
    // Configure FFT parameters based on buffer size
    this.fftSize = Math.max(1024, this.nearestPowerOfTwo(parameters.bufferSize * 2));
    this.hopSize = parameters.bufferSize;
    
    // Initialize arrays
    this.windowFunction = new Float32Array(this.fftSize);
    this.freqBins = new Float32Array(this.fftSize);
    this.magnitude = new Float32Array(this.fftSize / 2);
    
    // Initialize state
    this.state = {
      previousSpectrum: new Float32Array(this.fftSize / 2),
      onsetBuffer: [],
      intervalBuffer: [],
      spectralFluxHistory: [],
      lastOnsetTime: 0,
      frameCount: 0
    };
    
    this.generateHanningWindow();
  }

  async initialize(): Promise<void> {
    this.validateParameters();
    
    // Configure algorithm-specific parameters
    const config = this.parameters as any;
    this.spectralFluxThreshold = config.spectralFluxThreshold || 0.3;
    this.onsetThreshold = config.onsetThreshold || 0.5;
    this.adaptiveThreshold = config.adaptiveThreshold !== false;
    this.medianFilterSize = config.medianFilterSize || 5;
    
    // Calculate BPM-dependent parameters
    this.minIntervalMs = 60000 / this.parameters.maxBpm;
    this.maxIntervalMs = 60000 / this.parameters.minBpm;
    
    this.isInitialized = true;
  }

  async processBuffer(audioBuffer: Float32Array, timestamp: number): Promise<TempoDetectionResult> {
    const startTime = performance.now();
    
    if (!this.isInitialized) {
      throw new Error('Algorithm not initialized');
    }

    try {
      // Pad buffer to FFT size and apply window
      const paddedBuffer = new Float32Array(this.fftSize);
      paddedBuffer.set(audioBuffer);
      this.applyWindow(paddedBuffer);

      // Compute magnitude spectrum
      this.computeSpectrum(paddedBuffer);
      
      // Calculate spectral flux
      const spectralFlux = this.calculateSpectralFlux();
      this.state.spectralFluxHistory.push(spectralFlux);
      
      // Keep history bounded
      if (this.state.spectralFluxHistory.length > 100) {
        this.state.spectralFluxHistory.shift();
      }
      
      // Detect onsets using spectral flux
      const onsetDetected = this.detectOnset(spectralFlux, timestamp);
      const result = this.analyzeRhythm(timestamp, onsetDetected);
      
      // Update metrics and state
      const processingTime = performance.now() - startTime;
      this.updateMetrics(processingTime);
      this.state.frameCount++;
      
      return {
        ...result,
        latency: processingTime,
        metadata: {
          spectralFlux,
          onsetDetected,
          frameCount: this.state.frameCount,
          historyLength: this.state.onsetBuffer.length
        }
      };

    } catch (error: any) {
      throw new Error(`Spectral flux processing error: ${error?.message || 'Unknown error'}`);
    }
  }

  reset(): void {
    this.state = {
      previousSpectrum: new Float32Array(this.fftSize / 2),
      onsetBuffer: [],
      intervalBuffer: [],
      spectralFluxHistory: [],
      lastOnsetTime: 0,
      frameCount: 0
    };
  }

  getCapabilities(): AlgorithmCapabilities {
    return {
      name: 'Spectral Flux Onset Detection',
      version: '1.0.0',
      supportedSampleRates: [22050, 44100, 48000, 96000],
      optimalBufferSizes: [512, 1024, 2048],
      bpmRange: [30, 300],
      realTimeCapable: true,
      noiseResilience: 7, // Good noise resilience due to spectral analysis
      polyrhythmSupport: 6 // Moderate polyrhythm support
    };
  }

  private nearestPowerOfTwo(value: number): number {
    return Math.pow(2, Math.ceil(Math.log2(value)));
  }

  private generateHanningWindow(): void {
    for (let i = 0; i < this.fftSize; i++) {
      this.windowFunction[i] = 0.5 * (1 - Math.cos(2 * Math.PI * i / (this.fftSize - 1)));
    }
  }

  private applyWindow(buffer: Float32Array): void {
    for (let i = 0; i < this.fftSize; i++) {
      buffer[i] *= this.windowFunction[i];
    }
  }

  private computeSpectrum(buffer: Float32Array): void {
    // Simple DFT implementation for magnitude spectrum
    // In production, use a proper FFT library like kiss-fft-js or fft.js
    const N = this.fftSize;
    
    for (let k = 0; k < N / 2; k++) {
      let real = 0;
      let imag = 0;
      
      for (let n = 0; n < N; n++) {
        const angle = -2 * Math.PI * k * n / N;
        real += buffer[n] * Math.cos(angle);
        imag += buffer[n] * Math.sin(angle);
      }
      
      this.magnitude[k] = Math.sqrt(real * real + imag * imag);
    }
  }

  private calculateSpectralFlux(): number {
    let flux = 0;
    const numBins = this.magnitude.length;
    
    // Focus on mid to high frequencies for percussive content (skip DC and very low freq)
    const startBin = Math.floor(numBins * 0.05); // Skip bottom 5%
    const endBin = Math.floor(numBins * 0.8);    // Skip top 20%
    
    for (let i = startBin; i < endBin; i++) {
      const diff = this.magnitude[i] - this.state.previousSpectrum[i];
      // Only sum positive differences (energy increases)
      if (diff > 0) {
        flux += diff;
      }
    }
    
    // Update previous spectrum
    this.state.previousSpectrum.set(this.magnitude);
    
    // Normalize flux
    return flux / (endBin - startBin);
  }

  private detectOnset(spectralFlux: number, timestamp: number): boolean {
    // Adaptive threshold based on recent history
    let threshold = this.onsetThreshold;
    
    if (this.adaptiveThreshold && this.state.spectralFluxHistory.length > 10) {
      const recentHistory = this.state.spectralFluxHistory.slice(-10);
      const mean = recentHistory.reduce((sum, val) => sum + val, 0) / recentHistory.length;
      const stdDev = AlgorithmUtils.standardDeviation(recentHistory);
      threshold = Math.max(this.onsetThreshold, mean + stdDev * 0.5);
    }
    
    // Check for onset with minimum interval constraint
    const timeSinceLastOnset = timestamp - this.state.lastOnsetTime;
    const isAboveThreshold = spectralFlux > threshold;
    const minIntervalMet = timeSinceLastOnset > (this.minIntervalMs / 1000);
    
    if (isAboveThreshold && minIntervalMet) {
      // Check if this is a local maximum (simple peak picking)
      const historyLength = Math.min(3, this.state.spectralFluxHistory.length);
      if (historyLength > 0) {
        const recentMax = Math.max(...this.state.spectralFluxHistory.slice(-historyLength));
        if (spectralFlux < recentMax * 0.9) {
          return false; // Not a local maximum
        }
      }
      
      this.state.onsetBuffer.push(timestamp);
      this.state.lastOnsetTime = timestamp;
      
      // Keep onset buffer bounded
      if (this.state.onsetBuffer.length > 50) {
        this.state.onsetBuffer.shift();
      }
      
      return true;
    }
    
    return false;
  }

  private analyzeRhythm(timestamp: number, onsetDetected: boolean): TempoDetectionResult {
    const onsets = [...this.state.onsetBuffer];
    
    if (onsets.length < 3) {
      return {
        bpm: 0,
        confidence: 0,
        latency: 0,
        onsets,
        intervals: [],
        metadata: { reason: 'insufficient_onsets', onsetCount: onsets.length }
      };
    }

    // Calculate intervals between consecutive onsets
    const intervals: number[] = [];
    for (let i = 1; i < onsets.length; i++) {
      const interval = onsets[i] - onsets[i - 1];
      if (interval >= this.minIntervalMs / 1000 && interval <= this.maxIntervalMs / 1000) {
        intervals.push(interval);
        this.state.intervalBuffer.push(interval);
      }
    }

    // Keep interval buffer bounded
    if (this.state.intervalBuffer.length > 20) {
      this.state.intervalBuffer.shift();
    }

    if (intervals.length < 2) {
      return {
        bpm: 0,
        confidence: 0,
        latency: 0,
        onsets,
        intervals,
        metadata: { reason: 'insufficient_intervals', intervalCount: intervals.length }
      };
    }

    // Use recent intervals for tempo estimation
    const recentIntervals = this.state.intervalBuffer.slice(-10);
    const tempoEstimate = this.estimateTempo(recentIntervals);
    const confidence = this.calculateConfidence(recentIntervals, tempoEstimate);

    return {
      bpm: Math.round(tempoEstimate),
      confidence,
      latency: 0, // Will be set by caller
      onsets,
      intervals: recentIntervals,
      metadata: {
        rawTempo: tempoEstimate,
        intervalCount: recentIntervals.length,
        medianInterval: AlgorithmUtils.median(recentIntervals),
        intervalStdDev: AlgorithmUtils.standardDeviation(recentIntervals)
      }
    };
  }

  private estimateTempo(intervals: number[]): number {
    if (intervals.length === 0) return 0;

    // Use median interval to avoid outlier influence
    const medianInterval = AlgorithmUtils.median(intervals);
    let baseTempo = 60 / medianInterval;

    // Check for common tempo relationships (half-time, double-time)
    const tempoVariants = [
      baseTempo,
      baseTempo * 2,    // Double time
      baseTempo / 2,    // Half time
      baseTempo * 1.5,  // 3/2 relationship
      baseTempo / 1.5   // 2/3 relationship
    ];

    // Find the variant that best fits our BPM range and has most support
    let bestTempo = baseTempo;
    let bestScore = 0;

    for (const tempo of tempoVariants) {
      if (tempo >= this.parameters.minBpm && tempo <= this.parameters.maxBpm) {
        // Score based on how many intervals are close to this tempo
        const expectedInterval = 60 / tempo;
        const tolerance = expectedInterval * 0.15; // 15% tolerance
        
        let score = 0;
        for (const interval of intervals) {
          if (Math.abs(interval - expectedInterval) <= tolerance) {
            score++;
          }
        }

        if (score > bestScore) {
          bestScore = score;
          bestTempo = tempo;
        }
      }
    }

    return bestTempo;
  }

  private calculateConfidence(intervals: number[], estimatedTempo: number): number {
    if (intervals.length < 2 || estimatedTempo === 0) return 0;

    const expectedInterval = 60 / estimatedTempo;
    const tolerance = expectedInterval * 0.1; // 10% tolerance for high confidence
    
    // Calculate how many intervals match the expected tempo
    let matchingIntervals = 0;
    let totalDeviation = 0;
    
    for (const interval of intervals) {
      const deviation = Math.abs(interval - expectedInterval);
      totalDeviation += deviation;
      
      if (deviation <= tolerance) {
        matchingIntervals++;
      }
    }

    // Base confidence on matching intervals
    const matchRatio = matchingIntervals / intervals.length;
    
    // Penalty for high deviation
    const avgDeviation = totalDeviation / intervals.length;
    const deviationPenalty = Math.min(1, avgDeviation / (expectedInterval * 0.2));
    
    // Confidence based on consistency
    const stdDev = AlgorithmUtils.standardDeviation(intervals);
    const consistencyScore = Math.max(0, 1 - (stdDev / expectedInterval));
    
    // Combine factors
    const confidence = matchRatio * consistencyScore * (1 - deviationPenalty * 0.5);
    
    return Math.max(0, Math.min(1, confidence));
  }

  protected estimateMemoryUsage(): number {
    const baseMemory = super.estimateMemoryUsage();
    
    // FFT buffers
    const fftMemory = this.fftSize * 4 * 4; // 4 arrays of floats
    
    // History buffers
    const historyMemory = (
      this.state.onsetBuffer.length * 8 + // onsets (numbers)
      this.state.intervalBuffer.length * 8 + // intervals (numbers) 
      this.state.spectralFluxHistory.length * 8 // flux history (numbers)
    );

    return baseMemory + fftMemory + historyMemory;
  }
}