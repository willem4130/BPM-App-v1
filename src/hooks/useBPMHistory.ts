/**
 * useBPMHistory Hook
 * 
 * Tracks BPM values over time with multiple smoothing algorithms for visualization.
 * Maintains a rolling buffer of the last 30 seconds of data for graph display.
 * 
 * Features:
 * - Raw BPM (no smoothing) for instant feedback
 * - Moving Average (5-point smoothing) for medium stability
 * - Exponential Smoothing (alpha=0.2) for heavy smoothing
 * - 30-second rolling buffer with 10Hz update rate
 * - Timestamp tracking for accurate time-based visualization
 */

import { useState, useRef, useCallback, useEffect } from 'react';
import type { TempoData } from '../lib/audio/AudioWorkletManager';

export interface BPMDataPoint {
  /** Timestamp in milliseconds */
  timestamp: number;
  /** Raw unsmoothed BPM value */
  raw: number;
  /** Moving average smoothed BPM (5-point window) */
  movingAverage: number;
  /** Exponentially smoothed BPM (alpha=0.2) */
  exponentialSmooth: number;
  /** Original confidence from detection */
  confidence: number;
}

export interface BPMHistoryData {
  /** Array of data points for the last 30 seconds */
  dataPoints: BPMDataPoint[];
  /** Current values for each smoothing method */
  current: {
    raw: number;
    movingAverage: number;
    exponentialSmooth: number;
    confidence: number;
  };
  /** Statistics for each smoothing method */
  stats: {
    raw: { min: number; max: number; avg: number };
    movingAverage: { min: number; max: number; avg: number };
    exponentialSmooth: { min: number; max: number; avg: number };
  };
  /** Number of data points currently stored */
  length: number;
}

interface HistoryConfig {
  /** Buffer duration in seconds (default: 30) */
  bufferDuration?: number;
  /** Update rate in Hz (default: 10) */
  updateRate?: number;
  /** Moving average window size (default: 5) */
  movingAverageWindow?: number;
  /** Exponential smoothing alpha factor (default: 0.2) */
  exponentialAlpha?: number;
}

const DEFAULT_CONFIG: Required<HistoryConfig> = {
  bufferDuration: 30,
  updateRate: 10,
  movingAverageWindow: 5,
  exponentialAlpha: 0.2
};

export function useBPMHistory(config: HistoryConfig = {}) {
  const {
    bufferDuration,
    updateRate,
    movingAverageWindow,
    exponentialAlpha
  } = { ...DEFAULT_CONFIG, ...config };

  // Data buffer for storing history
  const dataPointsRef = useRef<BPMDataPoint[]>([]);
  
  // Moving average buffer for calculating 5-point smoothing
  const movingAverageBufferRef = useRef<number[]>([]);
  
  // Last exponentially smoothed value for incremental calculation
  const lastExponentialValueRef = useRef<number>(0);
  const hasInitialExponentialValueRef = useRef<boolean>(false);
  
  // Throttling for update rate control
  const lastUpdateTimeRef = useRef<number>(0);
  const updateIntervalMs = 1000 / updateRate; // Convert Hz to milliseconds

  // State for the current history data
  const [historyData, setHistoryData] = useState<BPMHistoryData>({
    dataPoints: [],
    current: {
      raw: 0,
      movingAverage: 0,
      exponentialSmooth: 0,
      confidence: 0
    },
    stats: {
      raw: { min: 0, max: 0, avg: 0 },
      movingAverage: { min: 0, max: 0, avg: 0 },
      exponentialSmooth: { min: 0, max: 0, avg: 0 }
    },
    length: 0
  });

  // Calculate moving average from buffer
  const calculateMovingAverage = useCallback((buffer: number[]): number => {
    if (buffer.length === 0) return 0;
    const sum = buffer.reduce((acc, val) => acc + val, 0);
    return sum / buffer.length;
  }, []);

  // Calculate exponential smoothing
  const calculateExponentialSmooth = useCallback((newValue: number): number => {
    if (!hasInitialExponentialValueRef.current) {
      hasInitialExponentialValueRef.current = true;
      lastExponentialValueRef.current = newValue;
      return newValue;
    }
    
    const smoothedValue = exponentialAlpha * newValue + (1 - exponentialAlpha) * lastExponentialValueRef.current;
    lastExponentialValueRef.current = smoothedValue;
    return smoothedValue;
  }, [exponentialAlpha]);

  // Calculate statistics for a set of values
  const calculateStats = useCallback((values: number[]) => {
    if (values.length === 0) {
      return { min: 0, max: 0, avg: 0 };
    }
    
    const min = Math.min(...values);
    const max = Math.max(...values);
    const avg = values.reduce((acc, val) => acc + val, 0) / values.length;
    
    return {
      min: Math.round(min * 100) / 100,
      max: Math.round(max * 100) / 100,
      avg: Math.round(avg * 100) / 100
    };
  }, []);

  // Update history with new BPM data
  const updateHistory = useCallback((tempoData: TempoData) => {
    const { bpm: rawBpm, confidence } = tempoData;
    
    // Input validation
    if (!rawBpm || rawBpm <= 0 || rawBpm > 300) {
      return; // Skip invalid data
    }

    const currentTime = performance.now();
    
    // Throttle updates to maintain the desired update rate
    if (currentTime - lastUpdateTimeRef.current < updateIntervalMs) {
      return;
    }
    lastUpdateTimeRef.current = currentTime;

    // Update moving average buffer
    const movingBuffer = movingAverageBufferRef.current;
    movingBuffer.push(rawBpm);
    if (movingBuffer.length > movingAverageWindow) {
      movingBuffer.shift();
    }
    
    // Calculate smoothed values
    const movingAverage = calculateMovingAverage(movingBuffer);
    const exponentialSmooth = calculateExponentialSmooth(rawBpm);
    
    // Create new data point
    const newDataPoint: BPMDataPoint = {
      timestamp: currentTime,
      raw: Math.round(rawBpm * 100) / 100,
      movingAverage: Math.round(movingAverage * 100) / 100,
      exponentialSmooth: Math.round(exponentialSmooth * 100) / 100,
      confidence: Math.round(confidence * 100) / 100
    };

    // Update data points buffer
    const dataPoints = dataPointsRef.current;
    dataPoints.push(newDataPoint);
    
    // Remove old data points (older than buffer duration)
    const cutoffTime = currentTime - (bufferDuration * 1000);
    while (dataPoints.length > 0 && dataPoints[0].timestamp < cutoffTime) {
      dataPoints.shift();
    }

    // Calculate statistics
    const rawValues = dataPoints.map(p => p.raw);
    const movingAvgValues = dataPoints.map(p => p.movingAverage);
    const exponentialValues = dataPoints.map(p => p.exponentialSmooth);

    // Update state with new history data
    setHistoryData({
      dataPoints: [...dataPoints], // Create new array for React state update
      current: {
        raw: newDataPoint.raw,
        movingAverage: newDataPoint.movingAverage,
        exponentialSmooth: newDataPoint.exponentialSmooth,
        confidence: newDataPoint.confidence
      },
      stats: {
        raw: calculateStats(rawValues),
        movingAverage: calculateStats(movingAvgValues),
        exponentialSmooth: calculateStats(exponentialValues)
      },
      length: dataPoints.length
    });
  }, [
    updateIntervalMs,
    bufferDuration,
    movingAverageWindow,
    calculateMovingAverage,
    calculateExponentialSmooth,
    calculateStats
  ]);

  // Reset history
  const reset = useCallback(() => {
    dataPointsRef.current = [];
    movingAverageBufferRef.current = [];
    lastExponentialValueRef.current = 0;
    hasInitialExponentialValueRef.current = false;
    lastUpdateTimeRef.current = 0;
    
    setHistoryData({
      dataPoints: [],
      current: {
        raw: 0,
        movingAverage: 0,
        exponentialSmooth: 0,
        confidence: 0
      },
      stats: {
        raw: { min: 0, max: 0, avg: 0 },
        movingAverage: { min: 0, max: 0, avg: 0 },
        exponentialSmooth: { min: 0, max: 0, avg: 0 }
      },
      length: 0
    });
  }, []);

  // Get data points for a specific time range
  const getDataInRange = useCallback((startTime: number, endTime: number): BPMDataPoint[] => {
    return dataPointsRef.current.filter(
      point => point.timestamp >= startTime && point.timestamp <= endTime
    );
  }, []);

  // Get current smoothed values with specific algorithm
  const getCurrentValue = useCallback((algorithm: 'raw' | 'movingAverage' | 'exponentialSmooth'): number => {
    const dataPoints = dataPointsRef.current;
    if (dataPoints.length === 0) return 0;
    
    const latest = dataPoints[dataPoints.length - 1];
    return latest[algorithm];
  }, []);

  return {
    /** Current history data including all data points and statistics */
    data: historyData,
    /** Update history with new tempo data */
    updateHistory,
    /** Reset all history data */
    reset,
    /** Get data points within a specific time range */
    getDataInRange,
    /** Get current value for a specific smoothing algorithm */
    getCurrentValue,
    /** Get the time range of current data */
    getTimeRange: () => {
      const dataPoints = dataPointsRef.current;
      if (dataPoints.length === 0) return { start: 0, end: 0 };
      return {
        start: dataPoints[0].timestamp,
        end: dataPoints[dataPoints.length - 1].timestamp
      };
    },
    /** Configuration currently in use */
    config: {
      bufferDuration,
      updateRate,
      movingAverageWindow,
      exponentialAlpha
    }
  };
}

export default useBPMHistory;