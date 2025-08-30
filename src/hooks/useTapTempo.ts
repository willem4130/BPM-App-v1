/**
 * useTapTempo Hook
 * 
 * Calculates BPM from tap intervals with high precision.
 * Supports minimum tap requirements, automatic reset, and smooth averaging.
 * 
 * Features:
 * - Accurate interval-based BPM calculation
 * - Minimum 3 taps for reliable BPM detection
 * - Automatic reset after 2 seconds of inactivity
 * - BPM range validation (30-300)
 * - Smooth averaging of tap intervals
 * - Visual feedback state management
 * - Performance optimized with minimal re-renders
 */

import { useState, useCallback, useRef, useEffect } from 'react';

export interface TapTempoData {
  /** Current calculated BPM (0 if not enough taps) */
  bpm: number;
  /** Number of taps recorded */
  tapCount: number;
  /** Whether BPM calculation is valid (>= 3 taps) */
  isValid: boolean;
  /** Time since last tap in milliseconds */
  timeSinceLastTap: number;
  /** Average interval between taps in milliseconds */
  averageInterval: number;
  /** Array of recent tap timestamps for debugging */
  tapTimestamps: number[];
}

export interface TapTempoOptions {
  /** Minimum number of taps required for BPM calculation (default: 3) */
  minTaps?: number;
  /** Maximum number of taps to keep in history (default: 8) */
  maxTaps?: number;
  /** Reset timeout in milliseconds (default: 2000) */
  resetTimeout?: number;
  /** Minimum BPM allowed (default: 30) */
  minBPM?: number;
  /** Maximum BPM allowed (default: 300) */
  maxBPM?: number;
  /** Smoothing factor for interval averaging (default: 0.7) */
  smoothingFactor?: number;
}

const DEFAULT_OPTIONS: Required<TapTempoOptions> = {
  minTaps: 3,
  maxTaps: 8,
  resetTimeout: 2000,
  minBPM: 30,
  maxBPM: 300,
  smoothingFactor: 0.7
};

export function useTapTempo(options: TapTempoOptions = {}): {
  data: TapTempoData;
  tap: () => void;
  reset: () => void;
  isActive: boolean;
} {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  
  // State for tap data
  const [data, setData] = useState<TapTempoData>({
    bpm: 0,
    tapCount: 0,
    isValid: false,
    timeSinceLastTap: 0,
    averageInterval: 0,
    tapTimestamps: []
  });

  // Refs for performance
  const tapTimestampsRef = useRef<number[]>([]);
  const resetTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastTapTimeRef = useRef<number>(0);
  const intervalUpdateRef = useRef<NodeJS.Timeout | null>(null);

  // Calculate BPM from intervals
  const calculateBPM = useCallback((timestamps: number[]): number => {
    if (timestamps.length < opts.minTaps) return 0;

    // Calculate intervals between consecutive taps
    const intervals: number[] = [];
    for (let i = 1; i < timestamps.length; i++) {
      const interval = timestamps[i] - timestamps[i - 1];
      intervals.push(interval);
    }

    if (intervals.length === 0) return 0;

    // Apply smoothing - give more weight to recent intervals
    let weightedSum = 0;
    let weightSum = 0;
    
    for (let i = 0; i < intervals.length; i++) {
      // More recent intervals get higher weight
      const weight = Math.pow(opts.smoothingFactor, intervals.length - i - 1);
      weightedSum += intervals[i] * weight;
      weightSum += weight;
    }

    const averageInterval = weightSum > 0 ? weightedSum / weightSum : intervals[0];
    
    // Convert to BPM: 60000ms per minute divided by interval in ms
    const bpm = 60000 / averageInterval;
    
    // Validate BPM range
    if (bpm < opts.minBPM || bpm > opts.maxBPM) {
      return 0; // Invalid BPM, probably too fast/slow tapping
    }
    
    return bpm;
  }, [opts.minTaps, opts.minBPM, opts.maxBPM, opts.smoothingFactor]);

  // Update time since last tap
  useEffect(() => {
    const updateTimeSinceLastTap = () => {
      if (lastTapTimeRef.current > 0) {
        const timeSince = Date.now() - lastTapTimeRef.current;
        setData(prev => ({ ...prev, timeSinceLastTap: timeSince }));
      }
    };

    intervalUpdateRef.current = setInterval(updateTimeSinceLastTap, 50);
    
    return () => {
      if (intervalUpdateRef.current) {
        clearInterval(intervalUpdateRef.current);
      }
    };
  }, []);

  // Reset function
  const reset = useCallback(() => {
    if (resetTimeoutRef.current) {
      clearTimeout(resetTimeoutRef.current);
      resetTimeoutRef.current = null;
    }

    tapTimestampsRef.current = [];
    lastTapTimeRef.current = 0;

    setData({
      bpm: 0,
      tapCount: 0,
      isValid: false,
      timeSinceLastTap: 0,
      averageInterval: 0,
      tapTimestamps: []
    });
  }, []);

  // Tap function
  const tap = useCallback(() => {
    const now = Date.now();
    
    // Clear existing reset timeout
    if (resetTimeoutRef.current) {
      clearTimeout(resetTimeoutRef.current);
    }

    // Add new tap timestamp
    tapTimestampsRef.current.push(now);
    
    // Limit history size
    if (tapTimestampsRef.current.length > opts.maxTaps) {
      tapTimestampsRef.current.shift();
    }

    lastTapTimeRef.current = now;
    
    // Calculate BPM from current timestamps
    const bpm = calculateBPM(tapTimestampsRef.current);
    
    // Calculate average interval for display
    let averageInterval = 0;
    if (tapTimestampsRef.current.length >= 2) {
      const intervals = [];
      for (let i = 1; i < tapTimestampsRef.current.length; i++) {
        intervals.push(tapTimestampsRef.current[i] - tapTimestampsRef.current[i - 1]);
      }
      averageInterval = intervals.reduce((sum, interval) => sum + interval, 0) / intervals.length;
    }

    // Update state
    setData({
      bpm: Math.round(bpm * 100) / 100, // Round to 2 decimal places
      tapCount: tapTimestampsRef.current.length,
      isValid: tapTimestampsRef.current.length >= opts.minTaps && bpm > 0,
      timeSinceLastTap: 0,
      averageInterval,
      tapTimestamps: [...tapTimestampsRef.current]
    });

    // Set reset timeout
    resetTimeoutRef.current = setTimeout(reset, opts.resetTimeout);
  }, [calculateBPM, reset, opts.maxTaps, opts.minTaps, opts.resetTimeout]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (resetTimeoutRef.current) {
        clearTimeout(resetTimeoutRef.current);
      }
      if (intervalUpdateRef.current) {
        clearInterval(intervalUpdateRef.current);
      }
    };
  }, []);

  return {
    data,
    tap,
    reset,
    isActive: data.tapCount > 0 && data.timeSinceLastTap < opts.resetTimeout
  };
}