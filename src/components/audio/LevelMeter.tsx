/**
 * Level Meter Component
 * 
 * Real-time audio level visualization with peak and RMS meters,
 * frequency spectrum display, and visual feedback for BPM detection.
 */

'use client';

import React, { useRef, useEffect, useState, useCallback } from 'react';
import type { AudioLevelData } from '../../lib/audio/AudioInputManager';

export interface LevelMeterProps {
  /** Current audio level data */
  levels: AudioLevelData | null;
  /** Meter width in pixels */
  width?: number;
  /** Meter height in pixels */
  height?: number;
  /** Show peak hold indicators */
  showPeakHold?: boolean;
  /** Show RMS meter */
  showRMS?: boolean;
  /** Show frequency spectrum */
  showSpectrum?: boolean;
  /** Meter orientation */
  orientation?: 'horizontal' | 'vertical';
  /** Color scheme */
  colorScheme?: 'green' | 'blue' | 'rainbow';
  /** Show scale markings */
  showScale?: boolean;
  /** Minimum dB level to display */
  minDb?: number;
  /** Maximum dB level to display */
  maxDb?: number;
  /** Peak hold duration in ms */
  peakHoldDuration?: number;
  /** Smooth level changes */
  smoothing?: boolean;
  /** Show numeric readout */
  showNumbers?: boolean;
  /** Custom CSS classes */
  className?: string;
  /** Style overrides */
  style?: React.CSSProperties;
}

interface PeakHoldState {
  peak: number;
  rms: number;
  timestamp: number;
}

interface MeterColors {
  good: string;
  warning: string;
  danger: string;
  peak: string;
  background: string;
  scale: string;
}

const COLOR_SCHEMES: Record<string, MeterColors> = {
  green: {
    good: '#22c55e',
    warning: '#eab308', 
    danger: '#ef4444',
    peak: '#ffffff',
    background: '#1f2937',
    scale: '#6b7280'
  },
  blue: {
    good: '#3b82f6',
    warning: '#f59e0b',
    danger: '#ef4444', 
    peak: '#ffffff',
    background: '#1f2937',
    scale: '#6b7280'
  },
  rainbow: {
    good: '#22c55e',
    warning: '#eab308',
    danger: '#ef4444',
    peak: '#ffffff',
    background: '#1f2937',
    scale: '#6b7280'
  }
};

export const LevelMeter: React.FC<LevelMeterProps> = ({
  levels,
  width = 300,
  height = 60,
  showPeakHold = true,
  showRMS = true,
  showSpectrum = false,
  orientation = 'horizontal',
  colorScheme = 'green',
  showScale = true,
  minDb = -60,
  maxDb = 0,
  peakHoldDuration = 2000,
  smoothing = true,
  showNumbers = true,
  className = '',
  style = {}
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>(0);
  const peakHoldRef = useRef<PeakHoldState>({ peak: minDb, rms: minDb, timestamp: 0 });
  
  // Smoothed level state
  const [smoothedLevels, setSmoothedLevels] = useState({
    peak: minDb,
    rms: minDb,
    frequency: 0
  });

  const colors = COLOR_SCHEMES[colorScheme];

  // Convert linear amplitude to dB
  const linearToDb = useCallback((linear: number): number => {
    return 20 * Math.log10(Math.max(linear, 1e-10));
  }, []);

  // Convert dB to meter position (0-1)
  const dbToMeterPosition = useCallback((db: number): number => {
    return Math.max(0, Math.min(1, (db - minDb) / (maxDb - minDb)));
  }, [minDb, maxDb]);

  // Get color based on level
  const getLevelColor = useCallback((db: number): string => {
    if (db > -6) return colors.danger;
    if (db > -18) return colors.warning;
    return colors.good;
  }, [colors]);

  // Update smoothed levels
  useEffect(() => {
    if (!levels || !smoothing) {
      if (levels) {
        setSmoothedLevels({
          peak: linearToDb(levels.peak),
          rms: linearToDb(levels.rms),
          frequency: levels.frequency
        });
      }
      return;
    }

    // Apply smoothing filter
    const peakDb = linearToDb(levels.peak);
    const rmsDb = linearToDb(levels.rms);
    
    setSmoothedLevels(prev => ({
      peak: prev.peak + (peakDb - prev.peak) * 0.3,
      rms: prev.rms + (rmsDb - prev.rms) * 0.1,
      frequency: prev.frequency + (levels.frequency - prev.frequency) * 0.2
    }));
  }, [levels, smoothing, linearToDb]);

  // Update peak hold
  useEffect(() => {
    if (!levels) return;

    const now = Date.now();
    const peakDb = linearToDb(levels.peak);
    const rmsDb = linearToDb(levels.rms);

    // Update peak hold if current level is higher or hold has expired
    if (peakDb > peakHoldRef.current.peak || 
        (now - peakHoldRef.current.timestamp) > peakHoldDuration) {
      peakHoldRef.current = {
        peak: peakDb,
        rms: rmsDb,
        timestamp: now
      };
    }
  }, [levels, linearToDb, peakHoldDuration]);

  // Draw meter
  const drawMeter = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    // Clear canvas
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = colors.background;
    ctx.fillRect(0, 0, width, height);

    const currentLevels = smoothing ? smoothedLevels : (levels ? {
      peak: linearToDb(levels.peak),
      rms: linearToDb(levels.rms),
      frequency: levels.frequency
    } : { peak: minDb, rms: minDb, frequency: 0 });

    if (orientation === 'horizontal') {
      drawHorizontalMeter(ctx, currentLevels);
    } else {
      drawVerticalMeter(ctx, currentLevels);
    }

    // Draw scale if enabled
    if (showScale) {
      drawScale(ctx);
    }

  }, [width, height, colors, orientation, smoothedLevels, levels, smoothing, linearToDb, showScale, minDb, maxDb]);

  const drawHorizontalMeter = useCallback((ctx: CanvasRenderingContext2D, currentLevels: any) => {
    const meterHeight = showRMS ? height / 2 : height;
    const peakY = 0;
    const rmsY = showRMS ? height / 2 : 0;

    // Draw peak meter
    const peakWidth = dbToMeterPosition(currentLevels.peak) * width;
    const gradient = ctx.createLinearGradient(0, 0, width, 0);
    gradient.addColorStop(0, colors.good);
    gradient.addColorStop(0.7, colors.warning);
    gradient.addColorStop(0.9, colors.danger);
    
    ctx.fillStyle = gradient;
    ctx.fillRect(0, peakY, peakWidth, meterHeight);

    // Draw peak hold indicator
    if (showPeakHold && peakHoldRef.current.peak > minDb) {
      const peakHoldX = dbToMeterPosition(peakHoldRef.current.peak) * width;
      ctx.fillStyle = colors.peak;
      ctx.fillRect(peakHoldX - 2, peakY, 4, meterHeight);
    }

    // Draw RMS meter
    if (showRMS) {
      const rmsWidth = dbToMeterPosition(currentLevels.rms) * width;
      ctx.fillStyle = getLevelColor(currentLevels.rms);
      ctx.globalAlpha = 0.6;
      ctx.fillRect(0, rmsY, rmsWidth, meterHeight);
      ctx.globalAlpha = 1.0;
    }

    // Draw border
    ctx.strokeStyle = colors.scale;
    ctx.lineWidth = 1;
    ctx.strokeRect(0, 0, width, height);

    // Draw separator for RMS
    if (showRMS) {
      ctx.beginPath();
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.stroke();
    }
  }, [height, showRMS, dbToMeterPosition, width, colors, showPeakHold, minDb, getLevelColor]);

  const drawVerticalMeter = useCallback((ctx: CanvasRenderingContext2D, currentLevels: any) => {
    const meterWidth = showRMS ? width / 2 : width;
    const peakX = 0;
    const rmsX = showRMS ? width / 2 : 0;

    // Draw peak meter (bottom to top)
    const peakHeight = dbToMeterPosition(currentLevels.peak) * height;
    const gradient = ctx.createLinearGradient(0, height, 0, 0);
    gradient.addColorStop(0, colors.good);
    gradient.addColorStop(0.7, colors.warning);
    gradient.addColorStop(0.9, colors.danger);
    
    ctx.fillStyle = gradient;
    ctx.fillRect(peakX, height - peakHeight, meterWidth, peakHeight);

    // Draw peak hold indicator
    if (showPeakHold && peakHoldRef.current.peak > minDb) {
      const peakHoldY = height - (dbToMeterPosition(peakHoldRef.current.peak) * height);
      ctx.fillStyle = colors.peak;
      ctx.fillRect(peakX, peakHoldY - 2, meterWidth, 4);
    }

    // Draw RMS meter
    if (showRMS) {
      const rmsHeight = dbToMeterPosition(currentLevels.rms) * height;
      ctx.fillStyle = getLevelColor(currentLevels.rms);
      ctx.globalAlpha = 0.6;
      ctx.fillRect(rmsX, height - rmsHeight, meterWidth, rmsHeight);
      ctx.globalAlpha = 1.0;
    }

    // Draw border
    ctx.strokeStyle = colors.scale;
    ctx.lineWidth = 1;
    ctx.strokeRect(0, 0, width, height);

    // Draw separator for RMS
    if (showRMS) {
      ctx.beginPath();
      ctx.moveTo(width / 2, 0);
      ctx.lineTo(width / 2, height);
      ctx.stroke();
    }
  }, [width, showRMS, height, dbToMeterPosition, colors, showPeakHold, minDb, getLevelColor]);

  const drawScale = useCallback((ctx: CanvasRenderingContext2D) => {
    ctx.fillStyle = colors.scale;
    ctx.font = '10px monospace';
    ctx.textAlign = 'center';

    const scaleMarks = [-60, -40, -20, -12, -6, 0];
    
    scaleMarks.forEach(db => {
      if (db < minDb || db > maxDb) return;

      const position = dbToMeterPosition(db);
      
      if (orientation === 'horizontal') {
        const x = position * width;
        // Draw tick mark
        ctx.beginPath();
        ctx.moveTo(x, height - 8);
        ctx.lineTo(x, height);
        ctx.stroke();
        
        // Draw label
        ctx.fillText(db.toString(), x, height - 10);
      } else {
        const y = height - (position * height);
        // Draw tick mark
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(8, y);
        ctx.stroke();
        
        // Draw label
        ctx.save();
        ctx.translate(12, y + 3);
        ctx.fillText(db.toString(), 0, 0);
        ctx.restore();
      }
    });
  }, [colors.scale, minDb, maxDb, dbToMeterPosition, orientation, width, height]);

  // Animation loop
  useEffect(() => {
    const animate = () => {
      drawMeter();
      animationRef.current = requestAnimationFrame(animate);
    };
    
    animate();
    
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [drawMeter]);

  // Format number for display
  const formatDb = (db: number): string => {
    return db > -100 ? `${db.toFixed(1)}dB` : '-∞dB';
  };

  const currentLevels = smoothing ? smoothedLevels : (levels ? {
    peak: linearToDb(levels.peak),
    rms: linearToDb(levels.rms),
    frequency: levels.frequency
  } : { peak: minDb, rms: minDb, frequency: 0 });

  return (
    <div className={`level-meter ${className}`} style={style}>
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        style={{ width, height, display: 'block' }}
        className="border border-gray-600 rounded"
      />
      
      {showNumbers && (
        <div className="mt-2 text-sm font-mono text-gray-300 flex justify-between">
          <div>
            <span className="text-green-400">Peak:</span> {formatDb(currentLevels.peak)}
          </div>
          {showRMS && (
            <div>
              <span className="text-blue-400">RMS:</span> {formatDb(currentLevels.rms)}
            </div>
          )}
          <div>
            <span className="text-purple-400">Freq:</span> {currentLevels.frequency.toFixed(0)}Hz
          </div>
        </div>
      )}
      
      {showSpectrum && levels && (
        <div className="mt-2">
          <SpectrumAnalyzer levels={levels} width={width} height={40} />
        </div>
      )}
    </div>
  );
};

// Simple spectrum analyzer component
interface SpectrumAnalyzerProps {
  levels: AudioLevelData;
  width: number;
  height: number;
}

const SpectrumAnalyzer: React.FC<SpectrumAnalyzerProps> = ({ levels, width, height }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    // Clear canvas
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(0, 0, width, height);

    // Draw a simple frequency response visualization
    // This is a placeholder - real spectrum would need FFT data
    const barCount = 32;
    const barWidth = width / barCount;
    
    ctx.fillStyle = '#3b82f6';
    
    for (let i = 0; i < barCount; i++) {
      // Simulate frequency response with some randomness and peak frequency emphasis
      const freq = (i / barCount) * 22050; // Nyquist frequency
      const distanceFromPeak = Math.abs(freq - levels.frequency);
      const responseHeight = Math.max(
        2,
        (1 - distanceFromPeak / 1000) * height * 0.8 * levels.rms + Math.random() * 5
      );
      
      ctx.fillRect(i * barWidth, height - responseHeight, barWidth - 1, responseHeight);
    }

    // Draw border
    ctx.strokeStyle = '#6b7280';
    ctx.lineWidth = 1;
    ctx.strokeRect(0, 0, width, height);

  }, [levels, width, height]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      style={{ width, height, display: 'block' }}
      className="border border-gray-600 rounded"
    />
  );
};

export default LevelMeter;