import { renderHook, act } from '@testing-library/react';
import { useTapTempo } from './useTapTempo';

describe('useTapTempo', () => {
  beforeEach(() => {
    jest.clearAllTimers();
    jest.useFakeTimers();
  });

  afterEach(() => {
    act(() => {
      jest.runOnlyPendingTimers();
    });
    jest.useRealTimers();
  });

  it('should initialize with default values', () => {
    const { result } = renderHook(() => useTapTempo());
    
    expect(result.current.data.bpm).toBe(0);
    expect(result.current.data.tapCount).toBe(0);
    expect(result.current.data.isValid).toBe(false);
    expect(result.current.isActive).toBe(false);
  });

  it('should calculate BPM after minimum taps', () => {
    const { result } = renderHook(() => useTapTempo());
    
    // Simulate 3 taps at 500ms intervals (120 BPM)
    act(() => {
      result.current.tap();
    });
    
    act(() => {
      jest.advanceTimersByTime(500);
      result.current.tap();
    });
    
    act(() => {
      jest.advanceTimersByTime(500);
      result.current.tap();
    });
    
    expect(result.current.data.tapCount).toBe(3);
    expect(result.current.data.isValid).toBe(true);
    // BPM should be approximately 120 (60000ms / 500ms)
    expect(result.current.data.bpm).toBeCloseTo(120, 0);
  });

  it('should reset after timeout', () => {
    const { result } = renderHook(() => useTapTempo({ resetTimeout: 2000 }));
    
    // Add some taps
    act(() => {
      result.current.tap();
      jest.advanceTimersByTime(500);
      result.current.tap();
      jest.advanceTimersByTime(500);
      result.current.tap();
    });
    
    expect(result.current.data.isValid).toBe(true);
    expect(result.current.isActive).toBe(true);
    
    // Wait for timeout
    act(() => {
      jest.advanceTimersByTime(2001);
    });
    
    // Should be reset after timeout
    expect(result.current.data.tapCount).toBe(0);
    expect(result.current.data.bpm).toBe(0);
    expect(result.current.data.isValid).toBe(false);
    expect(result.current.isActive).toBe(false);
  });

  it('should manually reset', () => {
    const { result } = renderHook(() => useTapTempo());
    
    // Add some taps
    act(() => {
      result.current.tap();
      jest.advanceTimersByTime(500);
      result.current.tap();
      jest.advanceTimersByTime(500);
      result.current.tap();
    });
    
    expect(result.current.data.isValid).toBe(true);
    
    // Manual reset
    act(() => {
      result.current.reset();
    });
    
    expect(result.current.data.tapCount).toBe(0);
    expect(result.current.data.bpm).toBe(0);
    expect(result.current.data.isValid).toBe(false);
  });

  it('should maintain 2-decimal precision', () => {
    const { result } = renderHook(() => useTapTempo());
    
    // Simulate taps with slightly irregular intervals
    act(() => {
      result.current.tap();
    });
    
    act(() => {
      jest.advanceTimersByTime(495); // Slightly faster
      result.current.tap();
    });
    
    act(() => {
      jest.advanceTimersByTime(505); // Slightly slower
      result.current.tap();
    });
    
    // Check that BPM has at most 2 decimal places
    const bpmString = result.current.data.bpm.toString();
    if (bpmString.includes('.')) {
      const decimals = bpmString.split('.')[1].length;
      expect(decimals).toBeLessThanOrEqual(2);
    }
    // Verify it's not exactly 120 (should have some decimal precision)
    expect(result.current.data.bpm).not.toBe(120);
  });

  it('should enforce BPM range limits', () => {
    const { result } = renderHook(() => useTapTempo({
      minBPM: 60,
      maxBPM: 180
    }));
    
    // Test too fast (>180 BPM = <333ms intervals)
    act(() => {
      result.current.tap();
      jest.advanceTimersByTime(200);
      result.current.tap();
      jest.advanceTimersByTime(200);
      result.current.tap();
    });
    
    // Should be clamped or invalid
    if (result.current.data.isValid) {
      expect(result.current.data.bpm).toBeLessThanOrEqual(180);
    }
    
    // Reset and test too slow (<60 BPM = >1000ms intervals)
    act(() => {
      result.current.reset();
    });
    
    act(() => {
      result.current.tap();
      jest.advanceTimersByTime(1200);
      result.current.tap();
      jest.advanceTimersByTime(1200);
      result.current.tap();
    });
    
    // Should be clamped or invalid
    if (result.current.data.isValid) {
      expect(result.current.data.bpm).toBeGreaterThanOrEqual(60);
    }
  });

  it('should calculate average interval correctly', () => {
    const { result } = renderHook(() => useTapTempo());
    
    // Tap at regular 500ms intervals
    act(() => {
      result.current.tap();
      jest.advanceTimersByTime(500);
      result.current.tap();
      jest.advanceTimersByTime(500);
      result.current.tap();
      jest.advanceTimersByTime(500);
      result.current.tap();
    });
    
    // Average interval should be around 500ms
    expect(result.current.data.averageInterval).toBeCloseTo(500, -1);
  });

  it('should limit tap history to maxTaps', () => {
    const { result } = renderHook(() => useTapTempo({ maxTaps: 5 }));
    
    // Add more taps than maxTaps
    act(() => {
      for (let i = 0; i < 10; i++) {
        result.current.tap();
        jest.advanceTimersByTime(500);
      }
    });
    
    // Should only keep last 5 taps in history
    expect(result.current.data.tapTimestamps.length).toBeLessThanOrEqual(5);
  });

  it('should use smoothing factor for BPM calculation', () => {
    const { result } = renderHook(() => useTapTempo({ smoothingFactor: 0.5 }));
    
    // First set of taps at 120 BPM (500ms)
    act(() => {
      result.current.tap();
      jest.advanceTimersByTime(500);
      result.current.tap();
      jest.advanceTimersByTime(500);
      result.current.tap();
    });
    
    const firstBPM = result.current.data.bpm;
    
    // Add tap at different tempo (faster - 300ms = 200 BPM)
    act(() => {
      jest.advanceTimersByTime(300);
      result.current.tap();
    });
    
    // With smoothing, BPM shouldn't jump immediately to 200
    expect(result.current.data.bpm).toBeLessThan(200);
    expect(result.current.data.bpm).toBeGreaterThan(firstBPM);
  });
});