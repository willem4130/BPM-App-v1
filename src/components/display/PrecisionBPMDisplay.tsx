/**
 * PrecisionBPMDisplay Component
 * 
 * High-precision BPM display optimized for drummer use.
 * Inspired by BeatMirror's UX with LiveBPM's precision.
 * 
 * Features:
 * - 2-decimal precision BPM display (e.g., 120.45 BPM)
 * - Large, stage-readable text (8-12 inch equivalent on mobile)
 * - Multiple display modes (live, target, range)
 * - High contrast themes for stage visibility
 * - Smooth transitions and animations
 * - Responsive sizing that adapts to screen
 * - Accessibility features with ARIA labels
 * - Touch-friendly controls
 */

'use client';

import React, { useMemo } from 'react';
import ConfidenceIndicator, { ConfidenceBar } from './ConfidenceIndicator';
import type { SmoothedBPMData } from '../../hooks/useBPMSmoothing';
import type { TempoModeConfig } from './TempoModeSelector';

export interface PrecisionBPMDisplayProps {
  /** Smoothed BPM data */
  data: SmoothedBPMData;
  /** Display mode configuration */
  modeConfig: TempoModeConfig;
  /** Display size variant */
  size?: 'small' | 'medium' | 'large' | 'xl';
  /** Theme variant */
  theme?: 'light' | 'dark' | 'stage' | 'neon' | 'contrast';
  /** Show confidence indicator */
  showConfidence?: boolean;
  /** Show trend indicators */
  showTrend?: boolean;
  /** Show raw BPM for debugging */
  showRaw?: boolean;
  /** Additional CSS classes */
  className?: string;
  /** Full screen mode for stage use */
  fullscreen?: boolean;
}

export default function PrecisionBPMDisplay({
  data,
  modeConfig,
  size = 'large',
  theme = 'dark',
  showConfidence = true,
  showTrend = true,
  showRaw = false,
  className = '',
  fullscreen = false
}: PrecisionBPMDisplayProps) {
  const { bpm, rawBpm, confidence, trend, isStable, sampleCount } = data;

  // Calculate display values based on mode
  const displayData = useMemo(() => {
    switch (modeConfig.mode) {
      case 'target': {
        const target = modeConfig.targetBPM || 120;
        const tolerance = modeConfig.tolerance || 5;
        const deviation = bpm - target;
        const isInRange = Math.abs(deviation) <= tolerance;
        
        return {
          primary: bpm > 0 ? bpm.toFixed(2) : '--',
          secondary: `Target: ${target}`,
          status: bpm === 0 ? 'info' : isInRange ? 'success' : 'warning',
          deviation: bpm > 0 ? (deviation > 0 ? `+${deviation.toFixed(2)}` : deviation.toFixed(2)) : null,
          label: 'BPM'
        };
      }
      
      case 'range': {
        const min = modeConfig.rangeMin || 100;
        const max = modeConfig.rangeMax || 140;
        const isInRange = bpm >= min && bpm <= max;
        
        return {
          primary: bpm > 0 ? bpm.toFixed(2) : '--',
          secondary: `Range: ${min}-${max}`,
          status: bpm === 0 ? 'info' : isInRange ? 'success' : 'warning',
          deviation: null,
          label: 'BPM'
        };
      }
      
      default: // live mode
        return {
          primary: bpm > 0 ? bpm.toFixed(2) : '--',
          secondary: isStable ? 'Stable' : sampleCount === 0 ? 'Ready to detect' : 'Detecting...',
          status: isStable ? 'success' : sampleCount < 3 ? 'info' : 'warning',
          deviation: null,
          label: 'BPM'
        };
    }
  }, [bpm, modeConfig, isStable, sampleCount]);

  // Size-based styling
  const sizeStyles = {
    small: {
      container: 'min-h-[200px]',
      primary: 'text-6xl md:text-7xl',
      secondary: 'text-lg',
      label: 'text-sm',
      deviation: 'text-xl',
      confidence: 'medium'
    },
    medium: {
      container: 'min-h-[300px]',
      primary: 'text-8xl md:text-9xl',
      secondary: 'text-xl',
      label: 'text-base',
      deviation: 'text-2xl',
      confidence: 'medium'
    },
    large: {
      container: 'min-h-[400px]',
      primary: 'text-9xl md:text-[12rem] lg:text-[14rem]',
      secondary: 'text-2xl',
      label: 'text-lg',
      deviation: 'text-3xl',
      confidence: 'large'
    },
    xl: {
      container: 'min-h-[500px]',
      primary: 'text-[10rem] md:text-[14rem] lg:text-[18rem]',
      secondary: 'text-3xl',
      label: 'text-xl',
      deviation: 'text-4xl',
      confidence: 'large'
    }
  };

  // Theme-based styling
  const themeStyles = {
    light: {
      container: 'bg-gray-50 text-gray-900',
      primary: 'text-gray-900',
      secondary: 'text-gray-600',
      success: 'text-green-600',
      warning: 'text-amber-600',
      info: 'text-blue-600',
      accent: 'border-blue-500'
    },
    dark: {
      container: 'bg-gray-900 text-gray-100',
      primary: 'text-gray-100',
      secondary: 'text-gray-400',
      success: 'text-green-400',
      warning: 'text-amber-400',
      info: 'text-blue-400',
      accent: 'border-blue-400'
    },
    stage: {
      container: 'bg-black text-white',
      primary: 'text-white',
      secondary: 'text-gray-300',
      success: 'text-green-300',
      warning: 'text-red-300',
      info: 'text-blue-300',
      accent: 'border-white'
    },
    neon: {
      container: 'bg-black text-cyan-400',
      primary: 'text-cyan-400 drop-shadow-[0_0_10px_rgba(34,211,238,0.7)]',
      secondary: 'text-cyan-200',
      success: 'text-green-400 drop-shadow-[0_0_10px_rgba(34,197,94,0.7)]',
      warning: 'text-red-400 drop-shadow-[0_0_10px_rgba(239,68,68,0.7)]',
      info: 'text-blue-400 drop-shadow-[0_0_10px_rgba(59,130,246,0.7)]',
      accent: 'border-cyan-400'
    },
    contrast: {
      container: 'bg-black text-white',
      primary: 'text-white',
      secondary: 'text-white',
      success: 'text-green-400',
      warning: 'text-yellow-400',
      info: 'text-blue-400',
      accent: 'border-yellow-400'
    }
  };

  const styles = sizeStyles[size];
  const themeColors = themeStyles[theme];
  const statusColor = themeColors[displayData.status as keyof typeof themeColors] || themeColors.primary;

  // Fullscreen classes
  const fullscreenClasses = fullscreen 
    ? 'fixed inset-0 z-50 flex items-center justify-center' 
    : 'relative';

  return (
    <div 
      className={`
        ${fullscreenClasses}
        ${themeColors.container}
        ${styles.container}
        ${className}
        transition-all duration-300 ease-out
        flex flex-col items-center justify-center
        p-4 md:p-8
        ${!fullscreen ? 'rounded-lg' : ''}
      `}
      role="main"
      aria-label="BPM Display"
    >
      {/* Confidence indicator - top right */}
      {showConfidence && !fullscreen && (
        <div className="absolute top-4 right-4">
          <ConfidenceIndicator
            data={data}
            size={styles.confidence as 'small' | 'medium' | 'large'}
            theme={theme === 'light' ? 'light' : 'dark'}
          />
        </div>
      )}

      {/* Main BPM Display */}
      <div className="text-center space-y-2 md:space-y-4">
        {/* Primary BPM reading */}
        <div className="relative">
          <div 
            className={`
              ${styles.primary}
              ${statusColor}
              font-bold font-mono
              leading-none
              transition-all duration-300 ease-out
              ${isStable ? 'animate-pulse' : ''}
            `}
            style={{
              filter: theme === 'neon' ? 'drop-shadow(0 0 20px currentColor)' : undefined
            }}
            aria-live="polite"
            aria-label={`Current BPM: ${displayData.primary}`}
          >
            {displayData.primary}
          </div>
          
          {/* BPM label */}
          <div className={`${styles.label} ${themeColors.secondary} font-medium mt-2`}>
            {displayData.label}
          </div>
        </div>

        {/* Secondary information */}
        <div className={`${styles.secondary} ${themeColors.secondary} font-medium`}>
          {displayData.secondary}
        </div>

        {/* Deviation display for target mode */}
        {displayData.deviation && (
          <div className={`
            ${styles.deviation}
            ${statusColor}
            font-mono font-semibold
          `}>
            {displayData.deviation}
          </div>
        )}

        {/* Trend indicator */}
        {showTrend && sampleCount >= 3 && (
          <div className="flex items-center justify-center space-x-2 mt-4">
            <div className={`text-2xl ${themeColors.secondary}`}>
              {trend === 'increasing' && '↗️'}
              {trend === 'decreasing' && '↘️'}
              {trend === 'stable' && '→'}
            </div>
            <span className={`text-sm ${themeColors.secondary} uppercase tracking-wide`}>
              {trend}
            </span>
          </div>
        )}

        {/* Raw BPM for debugging */}
        {showRaw && (
          <div className={`text-sm ${themeColors.secondary} font-mono opacity-75`}>
            Raw: {rawBpm.toFixed(2)}
          </div>
        )}
      </div>

      {/* Confidence bar for fullscreen mode */}
      {showConfidence && fullscreen && (
        <div className="absolute bottom-4 left-4 right-4">
          <ConfidenceBar
            data={data}
            className="max-w-md mx-auto"
          />
        </div>
      )}

      {/* Status indicator ring */}
      {isStable && (
        <div className={`
          absolute inset-0 rounded-lg border-2 opacity-30
          ${themeColors.accent}
          ${isStable ? 'animate-pulse' : ''}
        `} />
      )}

      {/* Accessibility information */}
      <div className="sr-only">
        <div>Current mode: {modeConfig.mode}</div>
        <div>Sample count: {sampleCount}</div>
        <div>Confidence: {Math.round(confidence * 100)}%</div>
        <div>Status: {isStable ? 'Stable detection' : 'Still detecting'}</div>
      </div>
    </div>
  );
}

/**
 * Compact version for smaller displays
 */
export function CompactBPMDisplay({
  data,
  modeConfig,
  theme = 'dark',
  className = ''
}: Pick<PrecisionBPMDisplayProps, 'data' | 'modeConfig' | 'theme' | 'className'>) {
  const { bpm } = data;
  
  return (
    <div className={`
      flex items-center justify-between p-3 rounded-lg
      ${theme === 'light' ? 'bg-gray-100' : 'bg-gray-800'}
      ${className}
    `}>
      <div className="flex items-center space-x-3">
        <div className={`
          text-2xl font-bold font-mono
          ${theme === 'light' ? 'text-gray-900' : 'text-gray-100'}
        `}>
          {bpm.toFixed(2)}
        </div>
        <div className={`
          text-sm font-medium
          ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}
        `}>
          BPM
        </div>
      </div>
      
      <ConfidenceBar
        data={data}
        showLabel={false}
        className="flex-1 max-w-[120px] ml-4"
      />
    </div>
  );
}