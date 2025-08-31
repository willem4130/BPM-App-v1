import { renderHook, act } from '@testing-library/react';
import { useBPMSmoothing } from './useBPMSmoothing';

describe('useBPMSmoothing', () => {
  it('should initialize with default values', () => {
    const { result } = renderHook(() => useBPMSmoothing());
    
    expect(result.current.data.bpm).toBe(0);
    expect(result.current.data.trend).toBe('stable');
    expect(result.current.data.stability).toBe(0);
    expect(result.current.data.confidence).toBe(0);
  });

  it('should smooth BPM values with moving average', () => {
    const { result } = renderHook(() => useBPMSmoothing({ windowSize: 3 }));
    
    // Add BPM samples
    act(() => {
      result.current.updateBPM({
        bpm: 120,
        confidence: 0.8,
        time: Date.now(),
        onsets: []
      });
    });
    
    expect(result.current.data.bpm).toBe(120);
    
    act(() => {
      result.current.updateBPM({
        bpm: 122,
        confidence: 0.9,
        time: Date.now(),
        onsets: []
      });
    });
    
    // Should be weighted average (with confidence weighting)
    // The actual calculation uses weighted averages, not simple averages
    expect(result.current.data.bpm).toBeGreaterThan(120);
    expect(result.current.data.bpm).toBeLessThan(123);
    
    act(() => {
      result.current.updateBPM({
        bpm: 121,
        confidence: 0.85,
        time: Date.now(),
        onsets: []
      });
    });
    
    // Should be weighted average of the samples
    expect(result.current.data.bpm).toBeGreaterThan(119);
    expect(result.current.data.bpm).toBeLessThan(123);
  });

  it('should maintain 2-decimal precision', () => {
    const { result } = renderHook(() => useBPMSmoothing());
    
    act(() => {
      result.current.updateBPM({
        bpm: 120.456789,
        confidence: 0.9,
        time: Date.now(),
        onsets: []
      });
    });
    
    // Should be rounded to 2 decimals
    const bpmStr = result.current.data.bpm.toString();
    if (bpmStr.includes('.')) {
      const decimals = bpmStr.split('.')[1].length;
      expect(decimals).toBeLessThanOrEqual(2);
    }
  });

  it('should detect trend correctly', () => {
    const { result } = renderHook(() => useBPMSmoothing({ windowSize: 5 }));
    
    // Add increasing BPM values
    act(() => {
      for (let i = 0; i < 5; i++) {
        result.current.updateBPM({
          bpm: 120 + i,
          confidence: 0.8,
          time: Date.now() + i * 100,
          onsets: []
        });
      }
    });
    
    expect(result.current.data.trend).toBe('increasing');
    
    // Reset and add decreasing values
    act(() => {
      result.current.reset();
      for (let i = 0; i < 5; i++) {
        result.current.updateBPM({
          bpm: 130 - i,
          confidence: 0.8,
          time: Date.now() + i * 100,
          onsets: []
        });
      }
    });
    
    expect(result.current.data.trend).toBe('decreasing');
    
    // Reset and add stable values
    act(() => {
      result.current.reset();
      for (let i = 0; i < 5; i++) {
        result.current.updateBPM({
          bpm: 120 + (Math.random() * 0.2 - 0.1), // Small variations
          confidence: 0.8,
          time: Date.now() + i * 100,
          onsets: []
        });
      }
    });
    
    expect(result.current.data.trend).toBe('stable');
  });

  it('should calculate stability correctly', () => {
    const { result } = renderHook(() => useBPMSmoothing());
    
    // Add very stable values
    act(() => {
      for (let i = 0; i < 4; i++) {
        result.current.updateBPM({
          bpm: 120,
          confidence: 0.9,
          time: Date.now() + i * 100,
          onsets: []
        });
      }
    });
    
    // Stability should be high (close to 1)
    expect(result.current.data.stability).toBeGreaterThan(0.9);
    
    // Reset and add unstable values
    act(() => {
      result.current.reset();
      const unstableValues = [100, 140, 110, 130];
      unstableValues.forEach((bpm, i) => {
        result.current.updateBPM({
          bpm,
          confidence: 0.9,
          time: Date.now() + i * 100,
          onsets: []
        });
      });
    });
    
    // Stability should be low
    expect(result.current.data.stability).toBeLessThan(0.5);
  });

  it('should reject outliers based on confidence', () => {
    const { result } = renderHook(() => useBPMSmoothing({
      windowSize: 5,
      maxJumpThreshold: 10,
      minConfidence: 0.3
    }));
    
    // Add normal values
    act(() => {
      [120, 121, 119].forEach((bpm, i) => {
        result.current.updateBPM({
          bpm,
          confidence: 0.9,
          time: Date.now() + i * 100,
          onsets: []
        });
      });
    });
    
    const normalBPM = result.current.data.bpm;
    
    // Add outlier with low confidence - should be rejected
    act(() => {
      result.current.updateBPM({
        bpm: 200, // Way off
        confidence: 0.1, // Below minConfidence
        time: Date.now(),
        onsets: []
      });
    });
    
    // BPM shouldn't change (outlier rejected)
    expect(result.current.data.bpm).toBe(normalBPM);
  });

  it('should weight samples by confidence', () => {
    const { result } = renderHook(() => useBPMSmoothing());
    
    // Add samples with different confidence levels
    act(() => {
      result.current.updateBPM({
        bpm: 100,
        confidence: 0.2, // Low confidence
        time: Date.now(),
        onsets: []
      });
      
      result.current.updateBPM({
        bpm: 120,
        confidence: 0.9, // High confidence
        time: Date.now() + 100,
        onsets: []
      });
    });
    
    // Result should be closer to high confidence value
    expect(result.current.data.bpm).toBeGreaterThan(110); // Closer to 120 than 100
  });

  it('should reset properly', () => {
    const { result } = renderHook(() => useBPMSmoothing());
    
    // Add some samples
    act(() => {
      [120, 122, 121].forEach((bpm, i) => {
        result.current.updateBPM({
          bpm,
          confidence: 0.85,
          time: Date.now() + i * 100,
          onsets: []
        });
      });
    });
    
    expect(result.current.data.bpm).not.toBe(0);
    expect(result.current.data.sampleCount).toBeGreaterThan(0);
    
    // Reset
    act(() => {
      result.current.reset();
    });
    
    expect(result.current.data.bpm).toBe(0);
    expect(result.current.data.trend).toBe('stable');
    expect(result.current.data.stability).toBe(0);
    expect(result.current.data.confidence).toBe(0);
    expect(result.current.data.sampleCount).toBe(0);
  });
});