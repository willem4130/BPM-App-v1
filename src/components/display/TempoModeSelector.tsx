/**
 * TempoModeSelector Component
 * 
 * Toggle between different tempo detection modes:
 * - Range Mode: Shows BPM within a range (e.g., 120-140 BPM)
 * - Target Mode: Shows deviation from a target BPM (e.g., ±5 from 120)
 * - Live Mode: Shows raw real-time BPM detection
 * 
 * Features:
 * - Smooth mode transitions with visual feedback
 * - Target BPM setting with quick presets
 * - Range configuration for different use cases
 * - Keyboard navigation and accessibility
 * - Touch-friendly mobile interface
 */

'use client';

import React, { useState, useCallback } from 'react';

export type TempoMode = 'live' | 'target' | 'range';

export interface TempoModeConfig {
  mode: TempoMode;
  targetBPM?: number;
  rangeMin?: number;
  rangeMax?: number;
  tolerance?: number;
}

export interface TempoModeSelectorProps {
  /** Current mode configuration */
  config: TempoModeConfig;
  /** Callback when mode or settings change */
  onConfigChange: (config: TempoModeConfig) => void;
  /** Available BPM presets for quick selection */
  presets?: number[];
  /** Compact layout for smaller screens */
  compact?: boolean;
  /** Additional CSS classes */
  className?: string;
  /** Disable interaction (read-only) */
  disabled?: boolean;
}

// Common BPM presets for different music styles
const DEFAULT_PRESETS = [60, 80, 100, 120, 140, 160, 180, 200];

export default function TempoModeSelector({
  config,
  onConfigChange,
  presets = DEFAULT_PRESETS,
  compact = false,
  className = '',
  disabled = false
}: TempoModeSelectorProps) {
  const [isTargetInputOpen, setIsTargetInputOpen] = useState(false);
  const [isRangeInputOpen, setIsRangeInputOpen] = useState(false);
  const [tempTargetValue, setTempTargetValue] = useState(config.targetBPM?.toString() || '120');
  const [tempRangeMin, setTempRangeMin] = useState(config.rangeMin?.toString() || '100');
  const [tempRangeMax, setTempRangeMax] = useState(config.rangeMax?.toString() || '140');

  // Mode change handler
  const handleModeChange = useCallback((newMode: TempoMode) => {
    if (disabled) return;

    const newConfig: TempoModeConfig = { ...config, mode: newMode };

    // Set sensible defaults for each mode
    switch (newMode) {
      case 'target':
        if (!config.targetBPM) {
          newConfig.targetBPM = 120;
          newConfig.tolerance = 5;
        }
        break;
      case 'range':
        if (!config.rangeMin || !config.rangeMax) {
          newConfig.rangeMin = 100;
          newConfig.rangeMax = 140;
        }
        break;
      case 'live':
        // No additional config needed for live mode
        break;
    }

    onConfigChange(newConfig);
  }, [config, onConfigChange, disabled]);

  // Target BPM change handler
  const handleTargetBPMChange = useCallback((targetBPM: number) => {
    if (disabled) return;
    
    onConfigChange({
      ...config,
      targetBPM,
      tolerance: config.tolerance || 5
    });
  }, [config, onConfigChange, disabled]);

  // Range change handler
  const handleRangeChange = useCallback((rangeMin: number, rangeMax: number) => {
    if (disabled) return;
    
    // Ensure min < max
    const min = Math.min(rangeMin, rangeMax);
    const max = Math.max(rangeMin, rangeMax);
    
    onConfigChange({
      ...config,
      rangeMin: min,
      rangeMax: max
    });
  }, [config, onConfigChange, disabled]);

  // Apply target input
  const applyTargetInput = useCallback(() => {
    const value = parseInt(tempTargetValue);
    if (!isNaN(value) && value >= 30 && value <= 300) {
      handleTargetBPMChange(value);
    }
    setIsTargetInputOpen(false);
  }, [tempTargetValue, handleTargetBPMChange]);

  // Apply range input
  const applyRangeInput = useCallback(() => {
    const min = parseInt(tempRangeMin);
    const max = parseInt(tempRangeMax);
    if (!isNaN(min) && !isNaN(max) && min >= 30 && max <= 300) {
      handleRangeChange(min, max);
    }
    setIsRangeInputOpen(false);
  }, [tempRangeMin, tempRangeMax, handleRangeChange]);

  // Mode button styling
  const getModeButtonClass = (mode: TempoMode) => {
    const isActive = config.mode === mode;
    const baseClass = `
      px-3 py-2 rounded-lg font-medium transition-all duration-200
      ${compact ? 'text-sm' : 'text-base'}
      ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
    `;
    
    if (isActive) {
      return `${baseClass} bg-blue-600 text-white shadow-md`;
    }
    return `${baseClass} bg-gray-700 text-gray-300 hover:bg-gray-600 hover:text-white`;
  };

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Mode selector buttons */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => handleModeChange('live')}
          disabled={disabled}
          className={getModeButtonClass('live')}
          aria-pressed={config.mode === 'live'}
        >
          Live BPM
        </button>
        
        <button
          onClick={() => handleModeChange('target')}
          disabled={disabled}
          className={getModeButtonClass('target')}
          aria-pressed={config.mode === 'target'}
        >
          Target Mode
        </button>
        
        <button
          onClick={() => handleModeChange('range')}
          disabled={disabled}
          className={getModeButtonClass('range')}
          aria-pressed={config.mode === 'range'}
        >
          Range Mode
        </button>
      </div>

      {/* Mode-specific configuration */}
      {config.mode === 'target' && (
        <div className="bg-gray-800 rounded-lg p-4">
          <h3 className={`font-semibold text-gray-200 mb-3 ${compact ? 'text-sm' : 'text-base'}`}>
            Target BPM Configuration
          </h3>
          
          {/* Current target display */}
          <div className="flex items-center justify-between mb-3">
            <span className="text-gray-400">Target:</span>
            <button
              onClick={() => !disabled && setIsTargetInputOpen(!isTargetInputOpen)}
              disabled={disabled}
              className="px-3 py-1 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
            >
              {config.targetBPM || 120} BPM
            </button>
          </div>

          {/* Target input */}
          {isTargetInputOpen && (
            <div className="mb-4 p-3 bg-gray-700 rounded-md">
              <div className="flex items-center gap-2 mb-2">
                <input
                  type="number"
                  value={tempTargetValue}
                  onChange={(e) => setTempTargetValue(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && applyTargetInput()}
                  min="30"
                  max="300"
                  className="flex-1 px-2 py-1 bg-gray-600 text-white rounded border-none outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Enter target BPM"
                  disabled={disabled}
                />
                <button
                  onClick={applyTargetInput}
                  disabled={disabled}
                  className="px-3 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700 transition-colors"
                >
                  Set
                </button>
              </div>
            </div>
          )}

          {/* BPM presets */}
          <div className="space-y-2">
            <span className="text-sm text-gray-400">Quick presets:</span>
            <div className="flex flex-wrap gap-1">
              {presets.map((preset) => (
                <button
                  key={preset}
                  onClick={() => handleTargetBPMChange(preset)}
                  disabled={disabled}
                  className={`
                    px-2 py-1 text-xs rounded transition-colors
                    ${config.targetBPM === preset
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-600 text-gray-300 hover:bg-gray-500'
                    }
                    ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
                  `}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Tolerance setting */}
          <div className="mt-3 flex items-center justify-between">
            <span className="text-gray-400">Tolerance:</span>
            <div className="flex items-center gap-1">
              {[3, 5, 8, 10].map((tolerance) => (
                <button
                  key={tolerance}
                  onClick={() => onConfigChange({ ...config, tolerance })}
                  disabled={disabled}
                  className={`
                    px-2 py-1 text-xs rounded transition-colors
                    ${config.tolerance === tolerance
                      ? 'bg-yellow-600 text-white'
                      : 'bg-gray-600 text-gray-300 hover:bg-gray-500'
                    }
                  `}
                >
                  ±{tolerance}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {config.mode === 'range' && (
        <div className="bg-gray-800 rounded-lg p-4">
          <h3 className={`font-semibold text-gray-200 mb-3 ${compact ? 'text-sm' : 'text-base'}`}>
            Range Configuration
          </h3>
          
          {/* Current range display */}
          <div className="flex items-center justify-between mb-3">
            <span className="text-gray-400">Range:</span>
            <button
              onClick={() => !disabled && setIsRangeInputOpen(!isRangeInputOpen)}
              disabled={disabled}
              className="px-3 py-1 bg-purple-600 text-white rounded-md hover:bg-purple-700 transition-colors"
            >
              {config.rangeMin || 100} - {config.rangeMax || 140} BPM
            </button>
          </div>

          {/* Range input */}
          {isRangeInputOpen && (
            <div className="mb-4 p-3 bg-gray-700 rounded-md">
              <div className="flex items-center gap-2 mb-2">
                <input
                  type="number"
                  value={tempRangeMin}
                  onChange={(e) => setTempRangeMin(e.target.value)}
                  min="30"
                  max="299"
                  placeholder="Min"
                  className="flex-1 px-2 py-1 bg-gray-600 text-white rounded outline-none focus:ring-2 focus:ring-purple-500"
                  disabled={disabled}
                />
                <span className="text-gray-400">to</span>
                <input
                  type="number"
                  value={tempRangeMax}
                  onChange={(e) => setTempRangeMax(e.target.value)}
                  min="31"
                  max="300"
                  placeholder="Max"
                  className="flex-1 px-2 py-1 bg-gray-600 text-white rounded outline-none focus:ring-2 focus:ring-purple-500"
                  disabled={disabled}
                />
                <button
                  onClick={applyRangeInput}
                  disabled={disabled}
                  className="px-3 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700 transition-colors"
                >
                  Set
                </button>
              </div>
            </div>
          )}

          {/* Common range presets */}
          <div className="space-y-2">
            <span className="text-sm text-gray-400">Common ranges:</span>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                { name: 'Ballad', min: 60, max: 80 },
                { name: 'Pop', min: 100, max: 130 },
                { name: 'Rock', min: 120, max: 160 },
                { name: 'Electronic', min: 120, max: 140 },
                { name: 'Metal', min: 140, max: 180 },
                { name: 'Punk', min: 160, max: 200 }
              ].map((range) => (
                <button
                  key={range.name}
                  onClick={() => handleRangeChange(range.min, range.max)}
                  disabled={disabled}
                  className={`
                    p-2 rounded text-center transition-colors
                    ${config.rangeMin === range.min && config.rangeMax === range.max
                      ? 'bg-purple-600 text-white'
                      : 'bg-gray-600 text-gray-300 hover:bg-gray-500'
                    }
                  `}
                >
                  <div className="font-medium">{range.name}</div>
                  <div className="text-[10px] opacity-75">{range.min}-{range.max}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {config.mode === 'live' && (
        <div className="bg-gray-800 rounded-lg p-4">
          <h3 className={`font-semibold text-gray-200 mb-2 ${compact ? 'text-sm' : 'text-base'}`}>
            Live Mode
          </h3>
          <p className="text-gray-400 text-sm">
            Displaying real-time BPM detection with smoothing.
            Perfect for practice sessions and live performance.
          </p>
        </div>
      )}
    </div>
  );
}