import { renderHook, act } from '@testing-library/react';
import { useTimeSeriesData, BPMDataPoint } from './useTimeSeriesData';

// Mock Date.now() for consistent testing
const mockNow = 1640995200000; // 2022-01-01 00:00:00
jest.spyOn(Date, 'now').mockReturnValue(mockNow);

describe('useTimeSeriesData', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Reset Date.now mock
    (Date.now as jest.Mock).mockReturnValue(mockNow);
  });

  it('should initialize with default values', () => {
    const { result } = renderHook(() => useTimeSeriesData());
    
    expect(result.current.data).toEqual([]);
    expect(result.current.currentZoom).toBe('5min');
    
    const viewportData = result.current.getViewportData();
    expect(viewportData.points).toEqual([]);
  });

  it('should add data points with all smoothing calculations', () => {
    const { result } = renderHook(() => useTimeSeriesData());
    
    act(() => {
      result.current.addDataPoint(120, 0.8);
    });
    
    const data = result.current.data;
    expect(data).toHaveLength(1);
    
    const point = data[0];
    expect(point.timestamp).toBe(mockNow);
    expect(point.rawBPM).toBe(120);
    expect(point.movingAverage).toBe(120); // First point = raw value
    expect(point.exponentialSmoothing).toBe(120); // First point = raw value
    expect(point.fiveSecondAverage).toBe(120); // First point = raw value
    expect(point.confidence).toBe(0.8);
    expect(point.tempoStability).toBe(1.0); // Single point = stable
    expect(point.beatOnset).toBe(false); // No previous point to compare
  });

  it('should calculate exponential smoothing correctly', () => {
    const { result } = renderHook(() => useTimeSeriesData());
    
    // Add first point
    act(() => {
      result.current.addDataPoint(100, 0.9);
    });
    
    // Add second point - should use exponential smoothing formula
    // S_t = α * X_t + (1-α) * S_{t-1}
    // With α = 0.3: S_2 = 0.3 * 120 + 0.7 * 100 = 36 + 70 = 106
    (Date.now as jest.Mock).mockReturnValue(mockNow + 1000);
    act(() => {
      result.current.addDataPoint(120, 0.9);
    });
    
    const data = result.current.data;
    expect(data).toHaveLength(2);
    
    const secondPoint = data[1];
    expect(secondPoint.rawBPM).toBe(120);
    expect(secondPoint.exponentialSmoothing).toBe(106); // 0.3 * 120 + 0.7 * 100
  });

  it('should maintain moving average window', () => {
    const { result } = renderHook(() => useTimeSeriesData());
    
    // Add 6 points to test window size of 5
    const bpmValues = [100, 110, 120, 130, 140, 150];
    
    act(() => {
      bpmValues.forEach((bpm, index) => {
        (Date.now as jest.Mock).mockReturnValue(mockNow + index * 1000);
        result.current.addDataPoint(bpm, 0.9);
      });
    });
    
    const data = result.current.data;
    const lastPoint = data[data.length - 1];
    
    // Moving average should be average of last 5 values: (110+120+130+140+150)/5 = 130
    expect(lastPoint.movingAverage).toBe(130);
  });

  it('should calculate 5-second weighted average', () => {
    const { result } = renderHook(() => useTimeSeriesData());
    
    // Add points within 5-second window with different timestamps
    act(() => {
      result.current.addDataPoint(100, 0.9);
      
      (Date.now as jest.Mock).mockReturnValue(mockNow + 2000);
      result.current.addDataPoint(120, 0.9);
      
      (Date.now as jest.Mock).mockReturnValue(mockNow + 4000);
      result.current.addDataPoint(140, 0.9);
    });
    
    const data = result.current.data;
    const lastPoint = data[data.length - 1];
    
    // Should use weighted average based on position in array
    expect(lastPoint.fiveSecondAverage).toBeGreaterThan(120); // Should be weighted toward more recent values
    expect(lastPoint.fiveSecondAverage).toBeLessThanOrEqual(140);
  });

  it('should detect beat onsets on significant BPM changes', () => {
    const { result } = renderHook(() => useTimeSeriesData());
    
    act(() => {
      result.current.addDataPoint(120, 0.9);
      
      (Date.now as jest.Mock).mockReturnValue(mockNow + 1000);
      // Change by more than 5 BPM should trigger beat onset
      result.current.addDataPoint(126, 0.9); // 120 + 6 > 5 difference
    });
    
    const data = result.current.data;
    expect(data[1].beatOnset).toBe(true);
    
    act(() => {
      (Date.now as jest.Mock).mockReturnValue(mockNow + 2000);
      // Small change should not trigger beat onset
      result.current.addDataPoint(128, 0.9); // 126 + 2 < 5 difference
    });
    
    const latestData = result.current.data;
    expect(latestData[2].beatOnset).toBe(false);
  });

  it('should calculate tempo stability based on variance', () => {
    const { result } = renderHook(() => useTimeSeriesData());
    
    // Add stable values
    act(() => {
      for (let i = 0; i < 5; i++) {
        (Date.now as jest.Mock).mockReturnValue(mockNow + i * 1000);
        result.current.addDataPoint(120 + Math.random() * 0.1, 0.9); // Very small variation
      }
    });
    
    const data = result.current.data;
    const lastPoint = data[data.length - 1];
    
    // Should have high stability (close to 1.0)
    expect(lastPoint.tempoStability).toBeGreaterThan(0.9);
    
    // Clear and add unstable values
    act(() => {
      result.current.clearData();
      const unstableValues = [100, 140, 110, 130, 95];
      unstableValues.forEach((bpm, index) => {
        (Date.now as jest.Mock).mockReturnValue(mockNow + index * 1000);
        result.current.addDataPoint(bpm, 0.9);
      });
    });
    
    const unstableData = result.current.data;
    const lastUnstablePoint = unstableData[unstableData.length - 1];
    
    // Should have low stability
    expect(lastUnstablePoint.tempoStability).toBeLessThan(0.5);
  });

  it('should maintain 2-decimal precision for all BPM values', () => {
    const { result } = renderHook(() => useTimeSeriesData());
    
    act(() => {
      result.current.addDataPoint(120.456789, 0.876543);
    });
    
    const point = result.current.data[0];
    
    // Check BPM values have at most 2 decimal places
    expect(point.rawBPM.toString().split('.')[1]?.length || 0).toBeLessThanOrEqual(2);
    expect(point.movingAverage.toString().split('.')[1]?.length || 0).toBeLessThanOrEqual(2);
    expect(point.exponentialSmoothing.toString().split('.')[1]?.length || 0).toBeLessThanOrEqual(2);
    expect(point.fiveSecondAverage.toString().split('.')[1]?.length || 0).toBeLessThanOrEqual(2);
    
    // Check confidence and stability have 4 decimal places
    expect(point.confidence.toString().split('.')[1]?.length || 0).toBeLessThanOrEqual(4);
    expect(point.tempoStability.toString().split('.')[1]?.length || 0).toBeLessThanOrEqual(4);
  });

  it('should handle zoom level changes correctly', () => {
    const { result } = renderHook(() => useTimeSeriesData());
    
    expect(result.current.currentZoom).toBe('5min');
    
    act(() => {
      result.current.setZoom('1hour');
    });
    
    expect(result.current.currentZoom).toBe('1hour');
    
    // Viewport should be adjusted
    const viewportData = result.current.getViewportData();
    expect(viewportData.endTime - viewportData.startTime).toBe(60 * 60 * 1000); // 1 hour in ms
  });

  it('should support all required zoom levels', () => {
    const { result } = renderHook(() => useTimeSeriesData());
    
    const zoomLevels: Array<'1min' | '5min' | '15min' | '1hour'> = ['1min', '5min', '15min', '1hour'];
    
    zoomLevels.forEach(zoom => {
      act(() => {
        result.current.setZoom(zoom);
      });
      expect(result.current.currentZoom).toBe(zoom);
    });
  });

  it('should pan viewport correctly', () => {
    const { result } = renderHook(() => useTimeSeriesData());
    
    // Add some data first to establish proper bounds
    act(() => {
      result.current.addDataPoint(120, 0.9);
      (Date.now as jest.Mock).mockReturnValue(mockNow + 60000);
      result.current.addDataPoint(125, 0.9);
    });
    
    const initialViewport = result.current.getViewportData();
    const initialStart = initialViewport.startTime;
    
    act(() => {
      result.current.panViewport(30000); // Pan by 30 seconds
    });
    
    const newViewport = result.current.getViewportData();
    // Pan should move viewport, but within bounds
    expect(newViewport.startTime).not.toBe(initialStart);
  });

  it('should auto-scroll to follow real-time data', () => {
    const { result } = renderHook(() => useTimeSeriesData());
    
    // Add some data points and advance time
    act(() => {
      result.current.addDataPoint(120, 0.9);
      (Date.now as jest.Mock).mockReturnValue(mockNow + 300000); // Advance 5 minutes
      result.current.addDataPoint(125, 0.9);
    });
    
    const beforeAutoScroll = result.current.getViewportData();
    
    act(() => {
      result.current.enableAutoScroll();
    });
    
    const afterAutoScroll = result.current.getViewportData();
    
    // Viewport should be adjusted to show most recent data
    // The start time should be recalculated based on current zoom and time
    expect(afterAutoScroll.startTime).toBeGreaterThanOrEqual(beforeAutoScroll.startTime);
  });

  it('should clean up old data to prevent memory issues', () => {
    const { result } = renderHook(() => useTimeSeriesData());
    
    // Add data points spanning more than 1 hour
    act(() => {
      for (let i = 0; i < 100; i++) {
        (Date.now as jest.Mock).mockReturnValue(mockNow + i * 60000); // Every minute
        result.current.addDataPoint(120 + Math.random() * 10, 0.9);
      }
    });
    
    // Data should be limited to prevent memory issues
    expect(result.current.data.length).toBeLessThanOrEqual(3600); // MAX_DATA_POINTS
    
    // Old data outside 1-hour window should be cleaned up
    const oldestPoint = result.current.data[0];
    const newestPoint = result.current.data[result.current.data.length - 1];
    expect(newestPoint.timestamp - oldestPoint.timestamp).toBeLessThanOrEqual(60 * 60 * 1000); // 1 hour
  });

  it('should calculate viewport statistics correctly', () => {
    const { result } = renderHook(() => useTimeSeriesData());
    
    const bpmValues = [100, 110, 120, 130, 140];
    
    act(() => {
      bpmValues.forEach((bpm, index) => {
        (Date.now as jest.Mock).mockReturnValue(mockNow + index * 1000);
        result.current.addDataPoint(bpm, 0.8 + index * 0.05); // Increasing confidence
      });
      
      // Add a beat onset (need >5 BPM change from previous)
      (Date.now as jest.Mock).mockReturnValue(mockNow + 5000);
      result.current.addDataPoint(146, 0.9); // 140 -> 146 = 6 BPM change triggers beat onset
    });
    
    const stats = result.current.getStatistics();
    
    expect(stats.avgBPM).toBeCloseTo(125.5, 0); // Average of 100,110,120,130,140,146
    expect(stats.minBPM).toBe(100);
    expect(stats.maxBPM).toBe(146);
    expect(stats.avgConfidence).toBeGreaterThan(80); // Should be > 80%
    expect(stats.avgStability).toBeGreaterThan(0);
    expect(stats.beatCount).toBe(1); // Only one beat onset
  });

  it('should clear data completely', () => {
    const { result } = renderHook(() => useTimeSeriesData());
    
    // Add some data
    act(() => {
      result.current.addDataPoint(120, 0.9);
      result.current.addDataPoint(125, 0.8);
    });
    
    expect(result.current.data).toHaveLength(2);
    
    act(() => {
      result.current.clearData();
    });
    
    expect(result.current.data).toHaveLength(0);
    
    const stats = result.current.getStatistics();
    expect(stats.avgBPM).toBe(0);
    expect(stats.beatCount).toBe(0);
  });

  it('should filter data for specific time ranges', () => {
    const { result } = renderHook(() => useTimeSeriesData());
    
    // Add data points over time
    act(() => {
      for (let i = 0; i < 10; i++) {
        (Date.now as jest.Mock).mockReturnValue(mockNow + i * 10000); // Every 10 seconds
        result.current.addDataPoint(120 + i, 0.9);
      }
    });
    
    const startTime = mockNow + 20000;
    const endTime = mockNow + 50000;
    const rangeData = result.current.getDataForRange(startTime, endTime);
    
    // Should only include points between 20s and 50s (indices 2, 3, 4, 5)
    expect(rangeData).toHaveLength(4);
    expect(rangeData[0].rawBPM).toBe(122); // 120 + 2
    expect(rangeData[3].rawBPM).toBe(125); // 120 + 5
  });
});