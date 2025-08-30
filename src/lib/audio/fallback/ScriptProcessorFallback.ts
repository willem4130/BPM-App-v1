/**
 * ScriptProcessor Fallback for AudioWorklet
 * 
 * Provides tempo detection functionality for browsers that don't support AudioWorklet
 * or when AudioWorklet fails to load. Uses the deprecated ScriptProcessorNode with
 * optimizations to minimize performance impact.
 */

import { TempoData, OnsetData, TempoCallback, OnsetCallback } from '../AudioWorkletManager';

export interface ScriptProcessorConfig {
  audioContext: AudioContext;
  bufferSize?: number;
  sensitivity?: number;
  stabilityFactor?: number;
  inputChannels?: number;
  outputChannels?: number;
}

export class ScriptProcessorFallback {
  private audioContext: AudioContext;
  private config: Required<Omit<ScriptProcessorConfig, 'audioContext'>>;
  private scriptProcessor: ScriptProcessorNode | null = null;
  
  // Tempo detection state
  private previousEnergy: number = 0;
  private energyHistory: Float32Array;
  private energyIndex: number = 0;
  private adaptiveThreshold: number = 0.015;
  private maxPeak: number = 0;
  private peakDecay: number = 0.995;
  
  // Beat tracking
  private lastOnsetTime: number = 0;
  private beatIntervals: Float32Array;
  private intervalIndex: number = 0;
  private intervalCount: number = 0;
  private currentBPM: number = 0;
  private confidence: number = 0;
  
  // Performance optimization
  private frameCount: number = 0;
  private lastMessageTime: number = 0;
  private messageThrottleMs: number = 50;
  private processingTimes: number[] = [];
  private maxProcessingHistory: number = 20;
  
  // Constants
  private readonly MIN_INTERVAL_MS = 200;  // 300 BPM max
  private readonly MAX_INTERVAL_MS = 2000; // 30 BPM min
  private readonly OUTLIER_THRESHOLD = 0.35;
  private readonly CONFIDENCE_DECAY = 0.98;
  
  // Callbacks
  public onTempo: TempoCallback | null = null;
  public onOnset: OnsetCallback | null = null;
  public onError: ((error: Error) => void) | null = null;
  
  constructor(config: ScriptProcessorConfig) {
    this.audioContext = config.audioContext;
    
    this.config = {
      bufferSize: config.bufferSize ?? 2048,
      sensitivity: config.sensitivity ?? 0.3,
      stabilityFactor: config.stabilityFactor ?? 0.5,
      inputChannels: config.inputChannels ?? 1,
      outputChannels: config.outputChannels ?? 1
    };
    
    // Initialize fixed-size arrays for GC optimization
    this.energyHistory = new Float32Array(8);
    this.beatIntervals = new Float32Array(8);
    
    console.log('🔧 ScriptProcessorFallback initialized', {
      bufferSize: this.config.bufferSize,
      sensitivity: this.config.sensitivity,
      stabilityFactor: this.config.stabilityFactor
    });
  }
  
  /**
   * Create and return ScriptProcessor node
   */
  createProcessor(): ScriptProcessorNode {
    if (this.scriptProcessor) {
      this.scriptProcessor.disconnect();
    }
    
    // Create ScriptProcessor with specified buffer size
    this.scriptProcessor = this.audioContext.createScriptProcessor(
      this.config.bufferSize,
      this.config.inputChannels,
      this.config.outputChannels
    );
    
    // Setup audio processing callback
    this.scriptProcessor.onaudioprocess = this.processAudio.bind(this);
    
    console.log(`📡 ScriptProcessor created with buffer size: ${this.config.bufferSize}`);
    return this.scriptProcessor;
  }
  
  /**
   * Update configuration
   */
  updateConfig(newConfig: Partial<Omit<ScriptProcessorConfig, 'audioContext'>>): void {
    Object.assign(this.config, newConfig);
    console.log('⚙️ ScriptProcessor config updated:', newConfig);
  }
  
  /**
   * Main audio processing callback
   */
  private processAudio(event: AudioProcessingEvent): void {
    const startTime = performance.now();
    
    try {
      const inputBuffer = event.inputBuffer;
      const outputBuffer = event.outputBuffer;
      const inputData = inputBuffer.getChannelData(0);
      
      // Pass-through audio (copy input to output)
      const outputData = outputBuffer.getChannelData(0);
      for (let i = 0; i < inputData.length; i++) {
        outputData[i] = inputData[i];
      }
      
      // Perform onset detection
      const onset = this.detectOnset(inputData);
      
      if (onset) {
        this.processOnset();
      }
      
      // Update performance metrics
      const processingTime = performance.now() - startTime;
      this.updatePerformanceMetrics(processingTime);
      
      // Send throttled updates
      this.sendThrottledUpdate(processingTime);
      
      this.frameCount++;
      
    } catch (error) {
      const processingError = new Error(`ScriptProcessor error: ${error}`);
      console.error('🚨 ScriptProcessor processing error:', processingError);
      
      if (this.onError) {
        this.onError(processingError);
      }
    }
  }
  
  /**
   * Detect onset using energy-based method optimized for ScriptProcessor
   */
  private detectOnset(inputData: Float32Array): boolean {
    // Calculate RMS energy efficiently
    let energy = 0;
    for (let i = 0; i < inputData.length; i++) {
      const sample = inputData[i];
      energy += sample * sample;
    }
    energy = Math.sqrt(energy / inputData.length);
    
    // Update energy history (circular buffer)
    this.energyHistory[this.energyIndex] = energy;
    this.energyIndex = (this.energyIndex + 1) % this.energyHistory.length;
    
    // Calculate energy flux (positive derivative)
    const energyFlux = Math.max(0, energy - this.previousEnergy);
    
    // Update adaptive threshold
    if (energy > this.maxPeak) {
      this.maxPeak = energy;
    } else {
      this.maxPeak *= this.peakDecay;
    }
    
    // Dynamic threshold based on sensitivity
    const threshold = Math.max(
      this.adaptiveThreshold,
      this.maxPeak * this.config.sensitivity
    );
    
    // Onset detection criteria
    const isOnset = energyFlux > threshold && 
                   energy > (threshold * 0.5) &&
                   energy > this.adaptiveThreshold;
    
    // Update previous energy with decay
    this.previousEnergy = energy * 0.9;
    
    return isOnset;
  }
  
  /**
   * Process detected onset for tempo calculation
   */
  private processOnset(): void {
    const currentTime = performance.now();
    
    // Prevent too frequent onsets
    if (currentTime - this.lastOnsetTime < this.MIN_INTERVAL_MS) {
      return;
    }
    
    // Send onset notification
    if (this.onOnset) {
      const onsetData: OnsetData = {
        time: currentTime,
        interval: this.lastOnsetTime > 0 ? currentTime - this.lastOnsetTime : 0,
        bpm: this.currentBPM,
        confidence: this.confidence
      };
      this.onOnset(onsetData);
    }
    
    // Calculate interval and update BPM
    if (this.lastOnsetTime > 0) {
      const interval = currentTime - this.lastOnsetTime;
      
      // Validate interval range
      if (interval >= this.MIN_INTERVAL_MS && interval <= this.MAX_INTERVAL_MS) {
        
        // Check for outliers
        const isOutlier = this.isOutlierInterval(interval);
        
        if (!isOutlier) {
          // Add to interval history
          this.beatIntervals[this.intervalIndex] = interval;
          this.intervalIndex = (this.intervalIndex + 1) % this.beatIntervals.length;
          this.intervalCount = Math.min(this.intervalCount + 1, this.beatIntervals.length);
          
          // Calculate BPM
          this.calculateBPM();
        }
      }
    }
    
    this.lastOnsetTime = currentTime;
  }
  
  /**
   * Check if interval is an outlier based on stability factor
   */
  private isOutlierInterval(interval: number): boolean {
    if (this.intervalCount < 2) {
      return false;
    }
    
    // Calculate average of recent intervals
    let sum = 0;
    const count = Math.min(this.intervalCount, this.beatIntervals.length);
    
    for (let i = 0; i < count; i++) {
      sum += this.beatIntervals[i];
    }
    const average = sum / count;
    
    // Calculate deviation
    const deviation = Math.abs(interval - average) / average;
    
    // Stability factor affects outlier threshold
    const threshold = this.OUTLIER_THRESHOLD * (1 - this.config.stabilityFactor * 0.5);
    
    return deviation > threshold;
  }
  
  /**
   * Calculate BPM using weighted average
   */
  private calculateBPM(): void {
    if (this.intervalCount < 2) {
      return;
    }
    
    const count = Math.min(this.intervalCount, this.beatIntervals.length);
    let weightedSum = 0;
    let weightSum = 0;
    
    // Apply weights favoring recent intervals
    for (let i = 0; i < count; i++) {
      const weight = Math.pow(1.4, i); // Recent beats weighted higher
      weightedSum += this.beatIntervals[i] * weight;
      weightSum += weight;
    }
    
    const averageInterval = weightedSum / weightSum;
    this.currentBPM = 60000 / averageInterval; // Convert to BPM
    
    // Calculate confidence
    this.calculateConfidence(averageInterval, count);
  }
  
  /**
   * Calculate confidence based on interval consistency
   */
  private calculateConfidence(averageInterval: number, count: number): void {
    if (count < 2) {
      this.confidence = 0;
      return;
    }
    
    // Calculate variance
    let variance = 0;
    for (let i = 0; i < count; i++) {
      const diff = this.beatIntervals[i] - averageInterval;
      variance += diff * diff;
    }
    variance /= count;
    
    const stdDev = Math.sqrt(variance);
    const coefficientOfVariation = stdDev / averageInterval;
    
    // Convert to confidence percentage
    const newConfidence = Math.max(0, Math.min(100, 100 - (coefficientOfVariation * 100)));
    
    // Apply decay for smooth confidence transitions
    this.confidence = this.confidence * this.CONFIDENCE_DECAY + 
                     newConfidence * (1 - this.CONFIDENCE_DECAY);
  }
  
  /**
   * Update performance tracking
   */
  private updatePerformanceMetrics(processingTime: number): void {
    this.processingTimes.push(processingTime);
    
    // Keep only recent measurements
    if (this.processingTimes.length > this.maxProcessingHistory) {
      this.processingTimes.shift();
    }
  }
  
  /**
   * Send throttled tempo updates
   */
  private sendThrottledUpdate(processingTime: number): void {
    const currentTime = performance.now();
    
    if (currentTime - this.lastMessageTime >= this.messageThrottleMs) {
      
      if (this.onTempo && this.intervalCount > 0) {
        const tempoData: TempoData = {
          bpm: this.currentBPM,
          confidence: this.confidence,
          processingTime: processingTime,
          bufferFilled: true,
          intervalCount: this.intervalCount,
          threshold: this.adaptiveThreshold,
          maxPeak: this.maxPeak
        };
        
        this.onTempo(tempoData);
      }
      
      this.lastMessageTime = currentTime;
    }
  }
  
  /**
   * Get current tempo data
   */
  getCurrentTempo(): TempoData {
    const avgProcessingTime = this.processingTimes.length > 0 
      ? this.processingTimes.reduce((a, b) => a + b) / this.processingTimes.length 
      : 0;
    
    return {
      bpm: this.currentBPM,
      confidence: this.confidence,
      processingTime: avgProcessingTime,
      bufferFilled: true,
      intervalCount: this.intervalCount,
      threshold: this.adaptiveThreshold,
      maxPeak: this.maxPeak
    };
  }
  
  /**
   * Get performance statistics
   */
  getPerformanceStats() {
    const avgProcessingTime = this.processingTimes.length > 0 
      ? this.processingTimes.reduce((a, b) => a + b) / this.processingTimes.length 
      : 0;
    
    const maxProcessingTime = this.processingTimes.length > 0 
      ? Math.max(...this.processingTimes) 
      : 0;
    
    return {
      frameCount: this.frameCount,
      avgProcessingTime,
      maxProcessingTime,
      bufferSize: this.config.bufferSize,
      intervalCount: this.intervalCount,
      currentBPM: this.currentBPM,
      confidence: this.confidence
    };
  }
  
  /**
   * Reset tempo detection state
   */
  reset(): void {
    this.previousEnergy = 0;
    this.energyHistory.fill(0);
    this.energyIndex = 0;
    this.maxPeak = 0;
    
    this.lastOnsetTime = 0;
    this.beatIntervals.fill(0);
    this.intervalIndex = 0;
    this.intervalCount = 0;
    this.currentBPM = 0;
    this.confidence = 0;
    
    this.frameCount = 0;
    this.processingTimes.length = 0;
    
    console.log('🔄 ScriptProcessor fallback state reset');
  }
  
  /**
   * Cleanup resources
   */
  cleanup(): void {
    if (this.scriptProcessor) {
      this.scriptProcessor.disconnect();
      this.scriptProcessor.onaudioprocess = null;
      this.scriptProcessor = null;
    }
    
    // Clear callbacks
    this.onTempo = null;
    this.onOnset = null;
    this.onError = null;
    
    console.log('🧹 ScriptProcessor fallback cleaned up');
  }
}