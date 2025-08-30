/**
 * ConfidenceIndicator Component
 * 
 * Visual indicator for tempo detection confidence and stability.
 * Provides immediate feedback on the reliability of BPM readings.
 * 
 * Features:
 * - Real-time confidence visualization
 * - Stability indicator with trend analysis
 * - Color-coded status (red/yellow/green)
 * - Smooth animations and transitions
 * - Accessibility support
 * - Mobile-optimized touch targets
 */

'use client';

import React from 'react';
import type { SmoothedBPMData } from '../../hooks/useBPMSmoothing';

export interface ConfidenceIndicatorProps {
  /** Smoothed BPM data containing confidence and stability info */
  data: SmoothedBPMData;
  /** Display size variant */
  size?: 'small' | 'medium' | 'large';
  /** Show numerical confidence percentage */
  showPercentage?: boolean;
  /** Show stability trend indicator */
  showTrend?: boolean;
  /** Additional CSS classes */
  className?: string;
  /** Theme variant */
  theme?: 'light' | 'dark' | 'auto';
}

export default function ConfidenceIndicator({
  data,
  size = 'medium',
  showPercentage = true,
  showTrend = true,
  className = '',
  theme = 'auto'
}: ConfidenceIndicatorProps) {
  const { confidence, stability, trend, isStable, sampleCount } = data;

  // Calculate overall confidence status
  const getConfidenceStatus = (): 'low' | 'medium' | 'high' => {
    if (confidence >= 0.8 && stability >= 0.7) return 'high';
    if (confidence >= 0.5 && stability >= 0.4) return 'medium';
    return 'low';
  };

  const status = getConfidenceStatus();

  // Size-based styling
  const sizeStyles = {
    small: {
      container: 'h-16 w-16',
      ring: 'h-14 w-14',
      text: 'text-xs',
      percentage: 'text-[10px]',
      trend: 'text-[8px]'
    },
    medium: {
      container: 'h-20 w-20',
      ring: 'h-18 w-18',
      text: 'text-sm',
      percentage: 'text-xs',
      trend: 'text-[10px]'
    },
    large: {
      container: 'h-24 w-24',
      ring: 'h-22 w-22',
      text: 'text-base',
      percentage: 'text-sm',
      trend: 'text-xs'
    }
  };

  // Status-based colors
  const statusColors = {
    low: {
      ring: 'stroke-red-500',
      fill: 'fill-red-500/20',
      text: 'text-red-500',
      glow: 'shadow-red-500/25'
    },
    medium: {
      ring: 'stroke-yellow-500',
      fill: 'fill-yellow-500/20',
      text: 'text-yellow-500',
      glow: 'shadow-yellow-500/25'
    },
    high: {
      ring: 'stroke-green-500',
      fill: 'fill-green-500/20',
      text: 'text-green-500',
      glow: 'shadow-green-500/25'
    }
  };

  // Calculate ring progress (0-100%)
  const confidencePercentage = Math.round(confidence * 100);
  const stabilityPercentage = Math.round(stability * 100);
  
  // Combined confidence score
  const combinedScore = Math.round((confidence * 0.7 + stability * 0.3) * 100);
  
  // Ring circumference for progress calculation
  const radius = 28; // Approximate radius for the ring
  const circumference = 2 * Math.PI * radius;
  const strokeDasharray = circumference;
  const strokeDashoffset = circumference - (combinedScore / 100) * circumference;

  // Trend arrow
  const getTrendArrow = () => {
    switch (trend) {
      case 'increasing': return '↗';
      case 'decreasing': return '↘';
      default: return '→';
    }
  };

  const styles = sizeStyles[size];
  const colors = statusColors[status];

  return (
    <div 
      className={`
        relative flex items-center justify-center
        ${styles.container}
        ${className}
      `}
      role="progressbar"
      aria-valuenow={combinedScore}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={`BPM detection confidence: ${combinedScore}%`}
    >
      {/* Outer ring with progress */}
      <div className="absolute inset-0 flex items-center justify-center">
        <svg
          className={`${styles.ring} transform -rotate-90 transition-all duration-300`}
          viewBox="0 0 64 64"
          aria-hidden="true"
        >
          {/* Background ring */}
          <circle
            cx="32"
            cy="32"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            className="text-gray-600 opacity-20"
          />
          
          {/* Progress ring */}
          <circle
            cx="32"
            cy="32"
            r={radius}
            fill="none"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={strokeDasharray}
            strokeDashoffset={strokeDashoffset}
            className={`
              transition-all duration-500 ease-out
              ${colors.ring}
              ${isStable ? 'drop-shadow-sm' : ''}
            `}
            style={{
              filter: isStable ? `drop-shadow(0 0 4px ${colors.ring.replace('stroke-', '')})` : undefined
            }}
          />
        </svg>
      </div>

      {/* Center content */}
      <div className="flex flex-col items-center justify-center z-10">
        {/* Main confidence display */}
        <div className={`font-bold ${colors.text} ${styles.text}`}>
          {showPercentage ? `${combinedScore}%` : 'CONF'}
        </div>
        
        {/* Trend indicator */}
        {showTrend && sampleCount >= 3 && (
          <div className={`
            ${colors.text} ${styles.trend} opacity-80
            transition-all duration-300
          `}>
            {getTrendArrow()}
          </div>
        )}
      </div>

      {/* Status indicator dot */}
      <div className={`
        absolute -top-1 -right-1 h-3 w-3 rounded-full
        transition-all duration-300
        ${colors.fill}
        ${isStable ? colors.glow + ' shadow-lg' : ''}
        ${isStable ? 'animate-pulse' : ''}
      `}>
        <div className={`
          h-full w-full rounded-full
          ${colors.ring.replace('stroke-', 'bg-')}
        `} />
      </div>

      {/* Tooltips for detailed information */}
      <div className="sr-only">
        Confidence: {confidencePercentage}%, 
        Stability: {stabilityPercentage}%, 
        Trend: {trend}, 
        Status: {status}
        {sampleCount < 3 && ', Collecting samples...'}
      </div>
    </div>
  );
}

/**
 * Compact version for small spaces
 */
export function ConfidenceBar({
  data,
  showLabel = true,
  className = ''
}: {
  data: SmoothedBPMData;
  showLabel?: boolean;
  className?: string;
}) {
  const { confidence, stability } = data;
  const combinedScore = Math.round((confidence * 0.7 + stability * 0.3) * 100);
  
  const getStatusColor = () => {
    if (combinedScore >= 80) return 'bg-green-500';
    if (combinedScore >= 50) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  return (
    <div className={`flex items-center space-x-2 ${className}`}>
      {showLabel && (
        <span className="text-sm text-gray-400 min-w-0">
          Confidence
        </span>
      )}
      
      {/* Progress bar */}
      <div className="flex-1 h-2 bg-gray-700 rounded-full overflow-hidden">
        <div
          className={`
            h-full transition-all duration-500 ease-out
            ${getStatusColor()}
          `}
          style={{ width: `${combinedScore}%` }}
          role="progressbar"
          aria-valuenow={combinedScore}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Confidence: ${combinedScore}%`}
        />
      </div>
      
      {/* Percentage */}
      <span className="text-xs text-gray-300 min-w-0 font-mono">
        {combinedScore}%
      </span>
    </div>
  );
}