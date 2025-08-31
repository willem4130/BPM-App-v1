import { useState, useCallback, useRef, useEffect } from 'react';

export interface BPMDataPoint {
  timestamp: number;
  rawBPM: number;
  movingAverage: number;
  exponentialSmoothing: number;
  fiveSecondAverage: number;
  confidence: number;
  beatOnset: boolean;
  tempoStability: number;
}

export interface TimeSeriesData {
  points: BPMDataPoint[];
  startTime: number;
  endTime: number;
}

export type ZoomLevel = '1min' | '5min' | '15min' | '1hour';

const ZOOM_DURATIONS: Record<ZoomLevel, number> = {
  '1min': 60 * 1000,
  '5min': 5 * 60 * 1000,
  '15min': 15 * 60 * 1000,
  '1hour': 60 * 60 * 1000,
};

const MAX_DATA_POINTS = 3600; // 1 hour at 1 second intervals
const MOVING_AVERAGE_WINDOW = 5;
const FIVE_SECOND_WINDOW_MS = 5000; // 5 seconds for time-based averaging
const EXPONENTIAL_SMOOTHING_ALPHA = 0.3; // Smoothing factor (0.1-0.5 typical range)

export const useTimeSeriesData = () => {
  const [data, setData] = useState<BPMDataPoint[]>([]);
  const [currentZoom, setCurrentZoom] = useState<ZoomLevel>('5min');
  const [viewportStart, setViewportStart] = useState<number>(Date.now() - ZOOM_DURATIONS['5min']);
  
  const movingAverageBuffer = useRef<number[]>([]);
  const exponentialSmoothingValue = useRef<number | null>(null);
  const fiveSecondBuffer = useRef<{bpm: number, timestamp: number}[]>([]);
  const lastBeatTime = useRef<number>(0);
  const stabilityBuffer = useRef<number[]>([]);

  // Add new BPM data point
  const addDataPoint = useCallback((rawBPM: number, confidence: number = 0.8) => {
    const timestamp = Date.now();
    
    // Calculate moving average
    movingAverageBuffer.current.push(rawBPM);
    if (movingAverageBuffer.current.length > MOVING_AVERAGE_WINDOW) {
      movingAverageBuffer.current.shift();
    }
    const movingAverage = movingAverageBuffer.current.reduce((sum, val) => sum + val, 0) / movingAverageBuffer.current.length;

    // Calculate exponential smoothing
    if (exponentialSmoothingValue.current === null) {
      // Initialize with first value
      exponentialSmoothingValue.current = rawBPM;
    } else {
      // Apply exponential smoothing formula: S_t = α * X_t + (1-α) * S_{t-1}
      exponentialSmoothingValue.current = 
        EXPONENTIAL_SMOOTHING_ALPHA * rawBPM + 
        (1 - EXPONENTIAL_SMOOTHING_ALPHA) * exponentialSmoothingValue.current;
    }
    const exponentialSmoothing = exponentialSmoothingValue.current;

    // Calculate 5-second time-based average
    fiveSecondBuffer.current.push({ bpm: rawBPM, timestamp });
    
    // Remove data points older than 5 seconds
    const cutoffTime = timestamp - FIVE_SECOND_WINDOW_MS;
    fiveSecondBuffer.current = fiveSecondBuffer.current.filter(
      point => point.timestamp > cutoffTime
    );
    
    // Calculate weighted average (more recent samples get higher weight)
    let fiveSecondAverage = rawBPM;
    if (fiveSecondBuffer.current.length > 1) {
      const totalWeight = fiveSecondBuffer.current.reduce((sum, point, index) => {
        const weight = (index + 1) / fiveSecondBuffer.current.length; // Linear weighting
        return sum + weight;
      }, 0);
      
      fiveSecondAverage = fiveSecondBuffer.current.reduce((sum, point, index) => {
        const weight = (index + 1) / fiveSecondBuffer.current.length;
        return sum + (point.bpm * weight);
      }, 0) / totalWeight;
    }

    // Detect beat onset (simplified - based on significant BPM change)
    const beatOnset = data.length > 0 && Math.abs(rawBPM - data[data.length - 1].rawBPM) > 5;
    if (beatOnset) {
      lastBeatTime.current = timestamp;
    }

    // Calculate tempo stability (variance over last 10 readings)
    stabilityBuffer.current.push(rawBPM);
    if (stabilityBuffer.current.length > 10) {
      stabilityBuffer.current.shift();
    }
    
    let tempoStability = 1.0;
    if (stabilityBuffer.current.length >= 3) {
      const mean = stabilityBuffer.current.reduce((sum, val) => sum + val, 0) / stabilityBuffer.current.length;
      const variance = stabilityBuffer.current.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / stabilityBuffer.current.length;
      const stdDev = Math.sqrt(variance);
      // Stability decreases with higher standard deviation
      tempoStability = Math.max(0, 1 - (stdDev / 20)); // Normalize against expected tempo variance
    }

    const newPoint: BPMDataPoint = {
      timestamp,
      rawBPM: Math.round(rawBPM * 100) / 100, // 2-decimal precision
      movingAverage: Math.round(movingAverage * 100) / 100, // 2-decimal precision
      exponentialSmoothing: Math.round(exponentialSmoothing * 100) / 100, // 2-decimal precision
      fiveSecondAverage: Math.round(fiveSecondAverage * 100) / 100, // 2-decimal precision
      confidence: Math.round(confidence * 10000) / 10000, // 4-decimal precision for confidence
      beatOnset,
      tempoStability: Math.round(tempoStability * 10000) / 10000, // 4-decimal precision for stability
    };

    setData(prevData => {
      const newData = [...prevData, newPoint];
      
      // Clean up old data to prevent memory issues
      const cutoffTime = timestamp - ZOOM_DURATIONS['1hour'];
      const filteredData = newData.filter(point => point.timestamp > cutoffTime);
      
      // Keep only the most recent MAX_DATA_POINTS
      if (filteredData.length > MAX_DATA_POINTS) {
        return filteredData.slice(-MAX_DATA_POINTS);
      }
      
      return filteredData;
    });
  }, [data]);

  // Get data for current viewport
  const getViewportData = useCallback((): TimeSeriesData => {
    const endTime = viewportStart + ZOOM_DURATIONS[currentZoom];
    const filteredPoints = data.filter(
      point => point.timestamp >= viewportStart && point.timestamp <= endTime
    );

    return {
      points: filteredPoints,
      startTime: viewportStart,
      endTime,
    };
  }, [data, viewportStart, currentZoom]);

  // Get data for specific time range
  const getDataForRange = useCallback((startTime: number, endTime: number): BPMDataPoint[] => {
    return data.filter(point => point.timestamp >= startTime && point.timestamp <= endTime);
  }, [data]);

  // Set zoom level and adjust viewport
  const setZoom = useCallback((zoom: ZoomLevel) => {
    setCurrentZoom(zoom);
    
    // Adjust viewport to show the most recent data
    const now = Date.now();
    const duration = ZOOM_DURATIONS[zoom];
    setViewportStart(now - duration);
  }, []);

  // Pan the viewport
  const panViewport = useCallback((deltaMs: number) => {
    setViewportStart(prev => {
      const newStart = prev + deltaMs;
      const now = Date.now();
      const maxStart = now - 1000; // Don't go beyond current time
      const minStart = Math.min(...data.map(p => p.timestamp)) || now - ZOOM_DURATIONS['1hour'];
      
      return Math.max(minStart, Math.min(maxStart, newStart));
    });
  }, [data]);

  // Auto-scroll to follow real-time data
  const enableAutoScroll = useCallback(() => {
    const now = Date.now();
    setViewportStart(now - ZOOM_DURATIONS[currentZoom]);
  }, [currentZoom]);

  // Clear all data
  const clearData = useCallback(() => {
    setData([]);
    movingAverageBuffer.current = [];
    exponentialSmoothingValue.current = null;
    fiveSecondBuffer.current = [];
    stabilityBuffer.current = [];
    lastBeatTime.current = 0;
  }, []);

  // Get statistics for current viewport
  const getStatistics = useCallback(() => {
    const viewportData = getViewportData();
    const points = viewportData.points;
    
    if (points.length === 0) {
      return {
        avgBPM: 0,
        minBPM: 0,
        maxBPM: 0,
        avgConfidence: 0,
        avgStability: 0,
        beatCount: 0,
      };
    }

    const rawBPMs = points.map(p => p.rawBPM);
    const avgBPM = rawBPMs.reduce((sum, bpm) => sum + bpm, 0) / rawBPMs.length;
    const minBPM = Math.min(...rawBPMs);
    const maxBPM = Math.max(...rawBPMs);
    const avgConfidence = points.reduce((sum, p) => sum + p.confidence, 0) / points.length;
    const avgStability = points.reduce((sum, p) => sum + p.tempoStability, 0) / points.length;
    const beatCount = points.filter(p => p.beatOnset).length;

    return {
      avgBPM: Math.round(avgBPM * 100) / 100, // 2-decimal precision
      minBPM: Math.round(minBPM * 100) / 100, // 2-decimal precision
      maxBPM: Math.round(maxBPM * 100) / 100, // 2-decimal precision
      avgConfidence: Math.round(avgConfidence * 10000) / 100, // 2-decimal precision as percentage
      avgStability: Math.round(avgStability * 10000) / 100, // 2-decimal precision as percentage
      beatCount,
    };
  }, [getViewportData]);

  // Auto-scroll effect when new data comes in
  useEffect(() => {
    if (data.length > 0) {
      const lastPoint = data[data.length - 1];
      const viewportEnd = viewportStart + ZOOM_DURATIONS[currentZoom];
      
      // Auto-scroll if we're close to real-time
      if (lastPoint.timestamp > viewportEnd - 5000) { // Within 5 seconds
        enableAutoScroll();
      }
    }
  }, [data, enableAutoScroll, viewportStart, currentZoom]);

  return {
    data,
    currentZoom,
    viewportStart,
    addDataPoint,
    getViewportData,
    getDataForRange,
    setZoom,
    panViewport,
    enableAutoScroll,
    clearData,
    getStatistics,
  };
};