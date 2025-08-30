/**
 * TapTempo Component
 * 
 * Interactive tap tempo button for manual BPM setting.
 * Features large touch-friendly tap area with visual feedback.
 * 
 * Features:
 * - Large mobile-friendly tap area
 * - Visual feedback on each tap (ripple effect)
 * - Haptic feedback on mobile devices
 * - Keyboard support (spacebar, enter)
 * - Real-time BPM calculation display
 * - Progress indicators for tap count
 * - Auto-reset after inactivity
 * - Integration with Target mode
 * - Accessibility support
 */

'use client';

import React, { useEffect, useCallback, useRef, useState } from 'react';
import { useTapTempo } from '../../hooks/useTapTempo';

export interface TapTempoProps {
  /** Callback when valid BPM is calculated */
  onBPMChange?: (bpm: number) => void;
  /** Current target BPM for comparison */
  targetBPM?: number;
  /** Display size variant */
  size?: 'small' | 'medium' | 'large';
  /** Theme variant */
  theme?: 'light' | 'dark' | 'stage' | 'neon' | 'contrast';
  /** Additional CSS classes */
  className?: string;
  /** Disabled state */
  disabled?: boolean;
  /** Show detailed info (tap count, intervals) */
  showDetails?: boolean;
}

interface RippleEffect {
  id: number;
  x: number;
  y: number;
}

export default function TapTempo({
  onBPMChange,
  targetBPM,
  size = 'large',
  theme = 'dark',
  className = '',
  disabled = false,
  showDetails = true
}: TapTempoProps) {
  const { data, tap, reset, isActive } = useTapTempo({
    minTaps: 3,
    maxTaps: 8,
    resetTimeout: 2000,
    minBPM: 30,
    maxBPM: 300,
    smoothingFactor: 0.7
  });

  // Visual feedback state
  const [ripples, setRipples] = useState<RippleEffect[]>([]);
  const [isPressed, setIsPressed] = useState(false);
  const [lastTapTime, setLastTapTime] = useState(0);
  
  const buttonRef = useRef<HTMLButtonElement>(null);
  const rippleIdRef = useRef(0);

  // Call onBPMChange when valid BPM is calculated
  useEffect(() => {
    if (data.isValid && onBPMChange) {
      onBPMChange(data.bpm);
    }
  }, [data.isValid, data.bpm, onBPMChange]);

  // Haptic feedback (mobile)
  const triggerHapticFeedback = useCallback(() => {
    if ('vibrate' in navigator) {
      navigator.vibrate(50); // Short vibration
    }
  }, []);

  // Create ripple effect
  const createRipple = useCallback((event: React.MouseEvent | React.TouchEvent) => {
    if (!buttonRef.current) return;

    const rect = buttonRef.current.getBoundingClientRect();
    const x = ('clientX' in event ? event.clientX : event.touches[0].clientX) - rect.left;
    const y = ('clientY' in event ? event.clientY : event.touches[0].clientY) - rect.top;

    const newRipple: RippleEffect = {
      id: rippleIdRef.current++,
      x,
      y
    };

    setRipples(prev => [...prev, newRipple]);

    // Remove ripple after animation
    setTimeout(() => {
      setRipples(prev => prev.filter(ripple => ripple.id !== newRipple.id));
    }, 600);
  }, []);

  // Handle tap action
  const handleTap = useCallback((event?: React.MouseEvent | React.TouchEvent) => {
    if (disabled) return;

    // Prevent default to avoid double-firing on mobile
    if (event) {
      event.preventDefault();
      createRipple(event);
    }

    // Visual feedback
    setIsPressed(true);
    setLastTapTime(Date.now());
    setTimeout(() => setIsPressed(false), 150);

    // Haptic feedback
    triggerHapticFeedback();

    // Tap tempo logic
    tap();
  }, [disabled, createRipple, triggerHapticFeedback, tap]);

  // Keyboard support
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Only handle if this component is in focus or no input is focused
      if (event.target instanceof HTMLInputElement) return;
      
      // Handle spacebar and Enter for tap tempo
      if ((event.code === 'Space' || event.code === 'Enter') && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        handleTap();
      }
      
      // Handle Escape to reset
      if (event.code === 'Escape') {
        reset();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleTap, reset]);

  // Size-based styling
  const sizeStyles = {
    small: {
      button: 'h-32 w-32 text-lg',
      bpm: 'text-4xl',
      info: 'text-sm',
      ripple: 'w-16 h-16'
    },
    medium: {
      button: 'h-40 w-40 text-xl',
      bpm: 'text-5xl',
      info: 'text-base',
      ripple: 'w-20 h-20'
    },
    large: {
      button: 'h-48 w-48 text-2xl',
      bpm: 'text-6xl',
      info: 'text-lg',
      ripple: 'w-24 h-24'
    }
  };

  // Theme-based styling
  const themeStyles = {
    light: {
      button: 'bg-blue-500 hover:bg-blue-600 text-white border-blue-300',
      pressed: 'bg-blue-700 scale-95',
      container: 'bg-gray-100 text-gray-900',
      bpm: 'text-gray-900',
      info: 'text-gray-600',
      progress: 'bg-blue-500',
      progressBg: 'bg-gray-300',
      ripple: 'bg-white'
    },
    dark: {
      button: 'bg-blue-600 hover:bg-blue-700 text-white border-blue-400',
      pressed: 'bg-blue-800 scale-95',
      container: 'bg-gray-900 text-gray-100',
      bpm: 'text-gray-100',
      info: 'text-gray-400',
      progress: 'bg-blue-500',
      progressBg: 'bg-gray-700',
      ripple: 'bg-white'
    },
    stage: {
      button: 'bg-white hover:bg-gray-100 text-black border-white',
      pressed: 'bg-gray-200 scale-95',
      container: 'bg-black text-white',
      bpm: 'text-white',
      info: 'text-gray-300',
      progress: 'bg-white',
      progressBg: 'bg-gray-800',
      ripple: 'bg-black'
    },
    neon: {
      button: 'bg-cyan-500 hover:bg-cyan-400 text-black border-cyan-400',
      pressed: 'bg-cyan-300 scale-95',
      container: 'bg-black text-cyan-400',
      bpm: 'text-cyan-400 drop-shadow-[0_0_10px_rgba(34,211,238,0.7)]',
      info: 'text-cyan-200',
      progress: 'bg-cyan-400',
      progressBg: 'bg-gray-800',
      ripple: 'bg-cyan-300'
    },
    contrast: {
      button: 'bg-yellow-400 hover:bg-yellow-300 text-black border-yellow-400',
      pressed: 'bg-yellow-200 scale-95',
      container: 'bg-black text-white',
      bpm: 'text-white',
      info: 'text-white',
      progress: 'bg-yellow-400',
      progressBg: 'bg-gray-800',
      ripple: 'bg-yellow-300'
    }
  };

  const styles = sizeStyles[size];
  const themeColors = themeStyles[theme];

  // Calculate progress for tap count
  const progressPercent = Math.min((data.tapCount / 3) * 100, 100);

  // BPM deviation from target
  const deviation = targetBPM && data.isValid ? data.bpm - targetBPM : null;
  const isOnTarget = deviation ? Math.abs(deviation) <= 5 : false;

  return (
    <div className={`flex flex-col items-center space-y-4 p-4 ${themeColors.container} ${className}`}>
      {/* BPM Display */}
      <div className="text-center">
        <div className={`${styles.bpm} ${themeColors.bpm} font-bold font-mono leading-none`}>
          {data.isValid ? data.bpm.toFixed(2) : '---'}
        </div>
        <div className={`${styles.info} ${themeColors.info} font-medium mt-1`}>
          BPM
        </div>
      </div>

      {/* Target comparison */}
      {targetBPM && data.isValid && (
        <div className="text-center">
          <div className={`text-sm ${themeColors.info}`}>
            Target: {targetBPM}
          </div>
          <div className={`text-lg font-mono ${
            isOnTarget ? 'text-green-500' : Math.abs(deviation!) > 10 ? 'text-red-500' : 'text-yellow-500'
          }`}>
            {deviation! > 0 ? '+' : ''}{deviation!.toFixed(2)}
          </div>
        </div>
      )}

      {/* Tap Button */}
      <div className="relative">
        <button
          ref={buttonRef}
          onMouseDown={handleTap}
          onTouchStart={handleTap}
          disabled={disabled}
          className={`
            ${styles.button}
            ${themeColors.button}
            ${isPressed ? themeColors.pressed : ''}
            rounded-full border-2 font-semibold
            transition-all duration-150 ease-out
            focus:outline-none focus:ring-4 focus:ring-blue-500/50
            active:scale-95
            ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
            relative overflow-hidden
            flex items-center justify-center
            select-none touch-none
          `}
          aria-label="Tap for tempo"
          aria-pressed={isPressed}
        >
          <span className="relative z-10">
            TAP
          </span>
          
          {/* Ripple effects */}
          {ripples.map((ripple) => (
            <div
              key={ripple.id}
              className={`
                absolute ${styles.ripple} ${themeColors.ripple}
                rounded-full opacity-30 pointer-events-none
                animate-ping
              `}
              style={{
                left: ripple.x - (parseInt(styles.ripple.split(' ')[0].replace('w-', '')) * 4),
                top: ripple.y - (parseInt(styles.ripple.split(' ')[1].replace('h-', '')) * 4),
              }}
            />
          ))}
        </button>

        {/* Progress ring */}
        {data.tapCount > 0 && (
          <div className="absolute inset-0 rounded-full">
            <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r="48"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className={themeColors.progressBg}
                opacity="0.3"
              />
              <circle
                cx="50"
                cy="50"
                r="48"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                className={themeColors.progress}
                strokeDasharray={`${progressPercent * 3.02} 302`}
                style={{ transition: 'stroke-dasharray 0.3s ease' }}
              />
            </svg>
          </div>
        )}
      </div>

      {/* Details */}
      {showDetails && (
        <div className="text-center space-y-2">
          {/* Tap count and status */}
          <div className={`${styles.info} ${themeColors.info}`}>
            {data.tapCount === 0 && 'Start tapping to set BPM'}
            {data.tapCount > 0 && data.tapCount < 3 && `Tap ${3 - data.tapCount} more times`}
            {data.tapCount >= 3 && `${data.tapCount} taps • ${data.isValid ? 'Valid' : 'Invalid'}`}
          </div>

          {/* Reset button */}
          {data.tapCount > 0 && (
            <button
              onClick={reset}
              disabled={disabled}
              className={`
                px-3 py-1 text-xs rounded
                ${themeColors.info}
                hover:bg-gray-600 hover:text-white
                transition-colors
              `}
            >
              Reset
            </button>
          )}

          {/* Keyboard shortcuts */}
          <div className={`text-xs ${themeColors.info} opacity-75`}>
            <kbd className="px-1 bg-gray-700 rounded">Space</kbd> to tap • <kbd className="px-1 bg-gray-700 rounded">Esc</kbd> to reset
          </div>
        </div>
      )}
    </div>
  );
}