/**
 * SpacebarTempo Component
 * 
 * Allows users to test BPM by pressing the spacebar key instead of using sound.
 * Calculates BPM based on the time intervals between spacebar presses.
 * Useful for testing the app or when microphone/audio input is not available.
 */

'use client';

import React, { useState, useRef, useCallback, useEffect } from 'react';
import type { TempoData } from '../../lib/audio/AudioWorkletManager';

export interface SpacebarTempoProps {
  /** Callback when BPM is detected */
  onTempoUpdate?: (tempoData: TempoData) => void;
  /** Whether the component is active */
  isActive?: boolean;
  /** Theme for styling */
  theme?: 'light' | 'dark' | 'stage' | 'neon' | 'contrast';
  /** Size variant */
  size?: 'small' | 'medium' | 'large';
  /** Additional CSS classes */
  className?: string;
}

interface TapRecord {
  timestamp: number;
  interval?: number;
}

export default function SpacebarTempo({
  onTempoUpdate,
  isActive = true,
  theme = 'dark',
  size = 'medium',
  className = ''
}: SpacebarTempoProps) {
  const [taps, setTaps] = useState<TapRecord[]>([]);
  const [currentBPM, setCurrentBPM] = useState<number>(0);
  const [isListening, setIsListening] = useState<boolean>(false);
  const [lastTapTime, setLastTapTime] = useState<number>(0);
  
  const tapsRef = useRef<TapRecord[]>([]);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const resetTimeoutMs = 3000; // Reset after 3 seconds of inactivity
  const maxTaps = 10; // Keep last 10 taps for accuracy

  // Calculate BPM from tap intervals
  const calculateBPM = useCallback((tapRecords: TapRecord[]): number => {
    if (tapRecords.length < 2) return 0;

    // Get intervals between taps
    const intervals = tapRecords
      .slice(1) // Skip first tap (no interval)
      .map(tap => tap.interval)
      .filter((interval): interval is number => interval !== undefined);

    if (intervals.length === 0) return 0;

    // Remove outliers (intervals that are too different from the median)
    const sortedIntervals = [...intervals].sort((a, b) => a - b);
    const median = sortedIntervals[Math.floor(sortedIntervals.length / 2)];
    
    const filteredIntervals = intervals.filter(interval => {
      const deviation = Math.abs(interval - median) / median;
      return deviation < 0.5; // Allow 50% deviation from median
    });

    if (filteredIntervals.length === 0) return 0;

    // Calculate average interval
    const averageInterval = filteredIntervals.reduce((sum, interval) => sum + interval, 0) / filteredIntervals.length;
    
    // Convert to BPM (60000ms / interval between beats)
    const bpm = 60000 / averageInterval;
    
    // Reasonable BPM range validation
    return (bpm >= 40 && bpm <= 300) ? bpm : 0;
  }, []);

  // Handle spacebar press
  const handleTap = useCallback(() => {
    if (!isActive) return;

    const now = performance.now();
    const newTap: TapRecord = { timestamp: now };
    
    // Calculate interval from last tap
    if (tapsRef.current.length > 0) {
      const lastTap = tapsRef.current[tapsRef.current.length - 1];
      newTap.interval = now - lastTap.timestamp;
    }

    // Add new tap
    tapsRef.current.push(newTap);
    
    // Keep only recent taps
    if (tapsRef.current.length > maxTaps) {
      tapsRef.current = tapsRef.current.slice(-maxTaps);
    }

    // Calculate BPM
    const bpm = calculateBPM(tapsRef.current);
    setCurrentBPM(bpm);
    setTaps([...tapsRef.current]);
    setLastTapTime(now);

    // Send tempo update if we have a valid BPM
    if (bpm > 0 && onTempoUpdate) {
      const confidence = Math.min(0.9, Math.max(0.3, tapsRef.current.length / maxTaps));
      
      onTempoUpdate({
        bpm,
        confidence,
        processingTime: 0,
        bufferFilled: true,
        intervalCount: tapsRef.current.length - 1,
        threshold: 0,
        maxPeak: 1
      });
    }

    // Reset timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    
    timeoutRef.current = setTimeout(() => {
      reset();
    }, resetTimeoutMs);

  }, [isActive, calculateBPM, onTempoUpdate]);

  // Reset taps
  const reset = useCallback(() => {
    tapsRef.current = [];
    setTaps([]);
    setCurrentBPM(0);
    setLastTapTime(0);
    
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  // Handle keyboard events
  useEffect(() => {
    if (!isActive) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      // Only handle spacebar when focused on body or when no input is focused
      if (event.code === 'Space' && !(event.target instanceof HTMLInputElement)) {
        event.preventDefault();
        handleTap();
        setIsListening(true);
        
        // Visual feedback timeout
        setTimeout(() => setIsListening(false), 100);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isActive, handleTap]);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  // Size-based styling
  const sizeStyles = {
    small: {
      container: 'p-3',
      button: 'px-4 py-2 text-sm',
      bpm: 'text-xl',
      info: 'text-xs'
    },
    medium: {
      container: 'p-4',
      button: 'px-6 py-3 text-base',
      bpm: 'text-2xl',
      info: 'text-sm'
    },
    large: {
      container: 'p-6',
      button: 'px-8 py-4 text-lg',
      bpm: 'text-3xl',
      info: 'text-base'
    }
  };

  // Theme-based styling
  const themeStyles = {
    light: {
      container: 'bg-gray-50 border-gray-200',
      button: 'bg-blue-600 hover:bg-blue-700 text-white',
      buttonActive: 'bg-blue-800 scale-95',
      text: 'text-gray-900',
      subtext: 'text-gray-600',
      accent: 'text-blue-600'
    },
    dark: {
      container: 'bg-gray-800 border-gray-700',
      button: 'bg-blue-600 hover:bg-blue-700 text-white',
      buttonActive: 'bg-blue-800 scale-95',
      text: 'text-gray-100',
      subtext: 'text-gray-400',
      accent: 'text-blue-400'
    },
    stage: {
      container: 'bg-black border-gray-600',
      button: 'bg-white hover:bg-gray-100 text-black',
      buttonActive: 'bg-gray-200 scale-95',
      text: 'text-white',
      subtext: 'text-gray-300',
      accent: 'text-white'
    },
    neon: {
      container: 'bg-black border-cyan-400',
      button: 'bg-cyan-400 hover:bg-cyan-500 text-black',
      buttonActive: 'bg-cyan-600 scale-95',
      text: 'text-cyan-400',
      subtext: 'text-cyan-200',
      accent: 'text-cyan-400'
    },
    contrast: {
      container: 'bg-black border-white',
      button: 'bg-white hover:bg-gray-100 text-black',
      buttonActive: 'bg-gray-200 scale-95',
      text: 'text-white',
      subtext: 'text-white',
      accent: 'text-yellow-400'
    }
  };

  const styles = sizeStyles[size];
  const colors = themeStyles[theme];

  return (
    <div className={`
      ${styles.container}
      ${colors.container}
      ${className}
      rounded-lg border transition-all duration-200
    `}>
      {/* Header */}
      <div className="text-center mb-4">
        <h3 className={`font-semibold ${colors.text} mb-1`}>
          Spacebar BPM Test
        </h3>
        <p className={`${styles.info} ${colors.subtext}`}>
          Press spacebar repeatedly to the beat
        </p>
      </div>

      {/* Current BPM Display */}
      <div className="text-center mb-4">
        <div className={`${styles.bpm} font-bold font-mono ${colors.accent}`}>
          {currentBPM > 0 ? currentBPM.toFixed(2) : '--'} 
          <span className={`${styles.info} ${colors.subtext} ml-2`}>BPM</span>
        </div>
      </div>

      {/* Visual Spacebar Button */}
      <div className="text-center mb-4">
        <button
          onClick={handleTap}
          disabled={!isActive}
          className={`
            ${styles.button}
            ${colors.button}
            ${isListening ? colors.buttonActive : ''}
            font-semibold rounded-lg transition-all duration-100
            disabled:opacity-50 disabled:cursor-not-allowed
            focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500
            active:scale-95
          `}
        >
          <span className="mr-2">⌨️</span>
          {isListening ? 'Tapped!' : 'Tap / Spacebar'}
        </button>
      </div>

      {/* Stats */}
      <div className="flex justify-between items-center">
        <div className="text-center">
          <div className={`${styles.info} ${colors.subtext}`}>Taps</div>
          <div className={`font-semibold ${colors.text}`}>{taps.length}</div>
        </div>
        <div className="text-center">
          <div className={`${styles.info} ${colors.subtext}`}>Confidence</div>
          <div className={`font-semibold ${colors.text}`}>
            {taps.length > 1 ? Math.min(90, Math.max(30, taps.length * 10)) : 0}%
          </div>
        </div>
        <div className="text-center">
          <button
            onClick={reset}
            disabled={!isActive || taps.length === 0}
            className={`
              ${styles.info} ${colors.subtext} hover:${colors.text}
              underline disabled:no-underline disabled:opacity-50
              transition-colors cursor-pointer disabled:cursor-not-allowed
            `}
          >
            Reset
          </button>
        </div>
      </div>

      {/* Instructions */}
      <div className={`mt-4 pt-3 border-t ${colors.container} ${styles.info} ${colors.subtext} text-center`}>
        💡 Tip: Tap consistently for 4-8 beats to get an accurate reading
      </div>
    </div>
  );
}