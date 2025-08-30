/**
 * useBPMSmoothing Hook
 * 
 * Provides smooth BPM updates using moving average algorithm to reduce jitter
 * while maintaining 2-decimal precision for accurate display.
 * 
 * Features:
 * - Moving average smoothing with configurable window size
 * - Outlier rejection to prevent sudden jumps
 * - Confidence-based weighting for stability
 * - 2-decimal precision throughout
 * - Performance optimized for real-time updates
 */

import { useState, useRef, useCallback } from 'react';
import type { TempoData } from '../lib/audio/AudioWorkletManager';

export interface SmoothingConfig {
  /** Moving average window size (default: 8) */
  windowSize?: number;
  /** Maximum allowed BPM change per update (default: 10) */
  maxJumpThreshold?: number;
  /** Minimum confidence to accept updates (default: 0.3) */
  minConfidence?: number;
  /** Weight factor for confidence-based smoothing (default: 0.7) */
  confidenceWeight?: number;
  /** Minimum samples before starting smoothing (default: 3) */
  minSamples?: number;
}

export interface SmoothedBPMData {
  /** Current smoothed BPM with 2-decimal precision */
  bpm: number;
  /** Raw unsmoothed BPM */
  rawBpm: number;
  /** Current confidence level (0-1) */
  confidence: number;
  /** Smoothed confidence level */
  smoothedConfidence: number;
  /** Number of samples collected */
  sampleCount: number;
  /** BPM trend: 'stable', 'increasing', 'decreasing' */
  trend: 'stable' | 'increasing' | 'decreasing';
  /** Stability score (0-1, higher is more stable) */
  stability: number;
  /** Whether enough samples have been collected for reliable smoothing */
  isStable: boolean;
}

interface BPMSample {
  bpm: number;
  confidence: number;
  timestamp: number;
}

export function useBPMSmoothing(config: SmoothingConfig = {}) {
  const {
    windowSize = 8,
    maxJumpThreshold = 10,
    minConfidence = 0.3,
    confidenceWeight = 0.7,
    minSamples = 3
  } = config;

  // Moving window of BPM samples
  const samplesRef = useRef<BPMSample[]>([]);
  const confidenceSamplesRef = useRef<number[]>([]);
  
  // State for smoothed data
  const [smoothedData, setSmoothedData] = useState<SmoothedBPMData>({
    bpm: 0,
    rawBpm: 0,
    confidence: 0,
    smoothedConfidence: 0,
    sampleCount: 0,
    trend: 'stable',
    stability: 0,
    isStable: false
  });

  // Calculate weighted moving average
  const calculateWeightedAverage = useCallback((samples: BPMSample[]): number => {
    if (samples.length === 0) return 0;

    let weightedSum = 0;
    let totalWeight = 0;

    samples.forEach((sample, index) => {
      // Recent samples get higher weight
      const recencyWeight = (index + 1) / samples.length;
      // Confidence-based weight
      const confidenceWeightValue = Math.pow(sample.confidence, confidenceWeight);
      // Combined weight
      const weight = recencyWeight * confidenceWeightValue;

      weightedSum += sample.bpm * weight;
      totalWeight += weight;
    });

    return totalWeight > 0 ? weightedSum / totalWeight : 0;
  }, [confidenceWeight]);

  // Calculate trend and stability
  const calculateTrendAndStability = useCallback((samples: BPMSample[]): {
    trend: 'stable' | 'increasing' | 'decreasing';
    stability: number;
  } => {
    if (samples.length < 3) {
      return { trend: 'stable', stability: 0 };
    }

    // Calculate trend using linear regression over recent samples
    const recentSamples = samples.slice(-Math.min(5, samples.length));
    const n = recentSamples.length;
    
    let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
    
    recentSamples.forEach((sample, i) => {
      sumX += i;
      sumY += sample.bpm;
      sumXY += i * sample.bpm;
      sumXX += i * i;
    });
    
    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    
    // Determine trend
    let trend: 'stable' | 'increasing' | 'decreasing' = 'stable';
    if (Math.abs(slope) > 0.5) { // Threshold for significant change
      trend = slope > 0 ? 'increasing' : 'decreasing';
    }
    
    // Calculate stability as inverse of variance
    const mean = sumY / n;
    const variance = recentSamples.reduce((acc, sample) => 
      acc + Math.pow(sample.bpm - mean, 2), 0) / n;
    
    // Stability score: lower variance = higher stability
    const stability = Math.max(0, 1 - (variance / 100)); // Normalize to 0-1
    
    return { trend, stability };
  }, []);

  // Process new tempo data
  const updateBPM = useCallback((tempoData: TempoData) => {
    const { bpm: rawBpm, confidence } = tempoData;
    
    // Input validation
    if (!rawBpm || rawBpm <= 0 || rawBpm > 300 || confidence < minConfidence) {
      return; // Skip invalid or low-confidence data
    }

    const currentTime = performance.now();
    const samples = samplesRef.current;
    
    // Outlier rejection: check for sudden jumps
    if (samples.length > 0) {
      const lastSample = samples[samples.length - 1];
      const jumpSize = Math.abs(rawBpm - lastSample.bpm);
      
      // Skip outliers unless confidence is very high
      if (jumpSize > maxJumpThreshold && confidence < 0.8) {
        return;
      }
    }
    
    // Add new sample
    const newSample: BPMSample = {
      bpm: rawBpm,
      confidence,
      timestamp: currentTime
    };
    
    samples.push(newSample);
    
    // Maintain window size
    if (samples.length > windowSize) {
      samples.shift();
    }
    
    // Update confidence samples for smoothing
    const confidenceSamples = confidenceSamplesRef.current;
    confidenceSamples.push(confidence);
    if (confidenceSamples.length > windowSize) {
      confidenceSamples.shift();
    }
    
    // Calculate smoothed values
    const smoothedBPM = calculateWeightedAverage(samples);
    const smoothedConfidence = confidenceSamples.reduce((a, b) => a + b, 0) / confidenceSamples.length;
    
    // Calculate trend and stability
    const { trend, stability } = calculateTrendAndStability(samples);
    
    // Round to 2 decimal places for display precision
    const finalBPM = Math.round(smoothedBPM * 100) / 100;
    const finalConfidence = Math.round(smoothedConfidence * 100) / 100;
    
    // Update state
    setSmoothedData({
      bpm: finalBPM,
      rawBpm: Math.round(rawBpm * 100) / 100,
      confidence: finalConfidence,
      smoothedConfidence: finalConfidence,
      sampleCount: samples.length,
      trend,
      stability: Math.round(stability * 100) / 100,
      isStable: samples.length >= minSamples && stability > 0.7
    });
  }, [
    windowSize,
    maxJumpThreshold,
    minConfidence,
    confidenceWeight,
    minSamples,
    calculateWeightedAverage,
    calculateTrendAndStability
  ]);

  // Reset smoothing state
  const reset = useCallback(() => {
    samplesRef.current = [];
    confidenceSamplesRef.current = [];
    setSmoothedData({
      bpm: 0,
      rawBpm: 0,
      confidence: 0,
      smoothedConfidence: 0,
      sampleCount: 0,
      trend: 'stable',
      stability: 0,
      isStable: false
    });
  }, []);

  // Update configuration
  const updateConfig = useCallback((newConfig: Partial<SmoothingConfig>) => {
    // Configuration updates are handled via hook re-initialization
    // This is a placeholder for potential future dynamic config updates
  }, []);

  return {
    /** Current smoothed BPM data */
    data: smoothedData,
    /** Update with new tempo data */
    updateBPM,
    /** Reset smoothing state */
    reset,
    /** Update configuration (placeholder) */
    updateConfig,
    /** Get current sample count */
    getSampleCount: () => samplesRef.current.length,
    /** Get raw samples for debugging */
    getRawSamples: () => [...samplesRef.current]
  };
}

export default useBPMSmoothing;