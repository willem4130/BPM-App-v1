'use client';

import React, { useState } from 'react';

export interface RawBPMParams {
  sensitivity: number; // 0.1 - 2.0
  noiseThreshold: number; // 0.0 - 1.0
  updateRate: number; // 1 - 60 Hz
}

export interface MovingAverageParams {
  windowSize: number; // 3 - 10 points
  weightDistribution: 'linear' | 'exponential' | 'gaussian';
  responsiveness: number; // 0.1 - 1.0
}

export interface FiveSecondAverageParams {
  timeWindow: number; // 3 - 10 seconds
  updateFrequency: number; // 0.5 - 5 Hz
  weightMode: 'linear' | 'exponential' | 'confidence-based';
}

export interface BPMParameterValues {
  rawBPM: RawBPMParams;
  movingAverage: MovingAverageParams;
  fiveSecondAverage: FiveSecondAverageParams;
}

interface BPMParameterControlsProps {
  values: BPMParameterValues;
  onChange: (values: BPMParameterValues) => void;
  className?: string;
}

interface ParameterSectionProps {
  title: string;
  color: string;
  isExpanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

const ParameterSection: React.FC<ParameterSectionProps> = ({
  title,
  color,
  isExpanded,
  onToggle,
  children,
}) => (
  <div className="border border-gray-700 rounded-lg overflow-hidden bg-gray-900/50 backdrop-blur-sm">
    <button
      onClick={onToggle}
      className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-gray-800/50 transition-colors"
    >
      <div className="flex items-center gap-3">
        <div 
          className="w-3 h-3 rounded-full" 
          style={{ backgroundColor: color }}
        />
        <h3 className="text-sm font-semibold text-white">{title}</h3>
      </div>
      <svg
        className={`w-4 h-4 text-gray-400 transform transition-transform ${
          isExpanded ? 'rotate-180' : ''
        }`}
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
      </svg>
    </button>
    
    {isExpanded && (
      <div className="px-4 pb-4 space-y-3">
        {children}
      </div>
    )}
  </div>
);

interface SliderControlProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  description?: string;
  onChange: (value: number) => void;
}

const SliderControl: React.FC<SliderControlProps> = ({
  label,
  value,
  min,
  max,
  step,
  unit = '',
  description,
  onChange,
}) => (
  <div className="space-y-2">
    <div className="flex items-center justify-between">
      <label className="text-xs font-medium text-gray-300">{label}</label>
      <div className="flex items-center gap-1">
        <input
          type="number"
          value={value}
          min={min}
          max={max}
          step={step}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          className="w-16 px-2 py-1 text-xs bg-gray-800 border border-gray-600 rounded text-white text-right"
        />
        {unit && <span className="text-xs text-gray-400">{unit}</span>}
      </div>
    </div>
    
    <input
      type="range"
      value={value}
      min={min}
      max={max}
      step={step}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer slider"
      style={{
        background: `linear-gradient(to right, #3b82f6 0%, #3b82f6 ${((value - min) / (max - min)) * 100}%, #374151 ${((value - min) / (max - min)) * 100}%, #374151 100%)`
      }}
    />
    
    {description && (
      <p className="text-xs text-gray-500">{description}</p>
    )}
  </div>
);

interface SelectControlProps {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  description?: string;
  onChange: (value: string) => void;
}

const SelectControl: React.FC<SelectControlProps> = ({
  label,
  value,
  options,
  description,
  onChange,
}) => (
  <div className="space-y-2">
    <label className="text-xs font-medium text-gray-300">{label}</label>
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full px-2 py-1 text-xs bg-gray-800 border border-gray-600 rounded text-white"
    >
      {options.map(option => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
    {description && (
      <p className="text-xs text-gray-500">{description}</p>
    )}
  </div>
);

export const BPMParameterControls: React.FC<BPMParameterControlsProps> = ({
  values,
  onChange,
  className = '',
}) => {
  const [expandedSections, setExpandedSections] = useState({
    rawBPM: false,
    movingAverage: false,
    fiveSecondAverage: false,
  });

  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  const updateRawBPM = (updates: Partial<RawBPMParams>) => {
    onChange({
      ...values,
      rawBPM: { ...values.rawBPM, ...updates },
    });
  };

  const updateMovingAverage = (updates: Partial<MovingAverageParams>) => {
    onChange({
      ...values,
      movingAverage: { ...values.movingAverage, ...updates },
    });
  };

  const updateFiveSecondAverage = (updates: Partial<FiveSecondAverageParams>) => {
    onChange({
      ...values,
      fiveSecondAverage: { ...values.fiveSecondAverage, ...updates },
    });
  };

  return (
    <div className={`space-y-3 ${className}`}>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-white">BPM Analysis Parameters</h2>
        <button
          onClick={() => {
            setExpandedSections({
              rawBPM: true,
              movingAverage: true,
              fiveSecondAverage: true,
            });
          }}
          className="text-xs text-blue-400 hover:text-blue-300 transition-colors"
        >
          Expand All
        </button>
      </div>

      {/* Raw BPM Controls */}
      <ParameterSection
        title="Raw BPM Detection"
        color="#ef4444"
        isExpanded={expandedSections.rawBPM}
        onToggle={() => toggleSection('rawBPM')}
      >
        <SliderControl
          label="Sensitivity"
          value={values.rawBPM.sensitivity}
          min={0.1}
          max={2.0}
          step={0.1}
          description="Higher values detect subtle tempo changes"
          onChange={(sensitivity) => updateRawBPM({ sensitivity })}
        />
        
        <SliderControl
          label="Noise Threshold"
          value={values.rawBPM.noiseThreshold}
          min={0.0}
          max={1.0}
          step={0.05}
          description="Filter out low-confidence detections"
          onChange={(noiseThreshold) => updateRawBPM({ noiseThreshold })}
        />
        
        <SliderControl
          label="Update Rate"
          value={values.rawBPM.updateRate}
          min={1}
          max={60}
          step={1}
          unit="Hz"
          description="How often to update BPM readings"
          onChange={(updateRate) => updateRawBPM({ updateRate })}
        />
      </ParameterSection>

      {/* Moving Average Controls */}
      <ParameterSection
        title="Moving Average Smoothing"
        color="#3b82f6"
        isExpanded={expandedSections.movingAverage}
        onToggle={() => toggleSection('movingAverage')}
      >
        <SliderControl
          label="Window Size"
          value={values.movingAverage.windowSize}
          min={3}
          max={10}
          step={1}
          unit="points"
          description="Number of recent readings to average"
          onChange={(windowSize) => updateMovingAverage({ windowSize })}
        />
        
        <SelectControl
          label="Weight Distribution"
          value={values.movingAverage.weightDistribution}
          options={[
            { value: 'linear', label: 'Linear (equal weight)' },
            { value: 'exponential', label: 'Exponential (recent bias)' },
            { value: 'gaussian', label: 'Gaussian (center weighted)' },
          ]}
          description="How to weight different readings in the average"
          onChange={(weightDistribution: any) => updateMovingAverage({ weightDistribution })}
        />
        
        <SliderControl
          label="Responsiveness"
          value={values.movingAverage.responsiveness}
          min={0.1}
          max={1.0}
          step={0.05}
          description="How quickly to adapt to tempo changes"
          onChange={(responsiveness) => updateMovingAverage({ responsiveness })}
        />
      </ParameterSection>

      {/* 5-Second Average Controls */}
      <ParameterSection
        title="5-Second Time-Based Average"
        color="#10b981"
        isExpanded={expandedSections.fiveSecondAverage}
        onToggle={() => toggleSection('fiveSecondAverage')}
      >
        <SliderControl
          label="Time Window"
          value={values.fiveSecondAverage.timeWindow}
          min={3}
          max={10}
          step={0.5}
          unit="sec"
          description="Duration of time window for averaging"
          onChange={(timeWindow) => updateFiveSecondAverage({ timeWindow })}
        />
        
        <SliderControl
          label="Update Frequency"
          value={values.fiveSecondAverage.updateFrequency}
          min={0.5}
          max={5}
          step={0.1}
          unit="Hz"
          description="How often to recalculate the average"
          onChange={(updateFrequency) => updateFiveSecondAverage({ updateFrequency })}
        />
        
        <SelectControl
          label="Weight Mode"
          value={values.fiveSecondAverage.weightMode}
          options={[
            { value: 'linear', label: 'Linear (time-based)' },
            { value: 'exponential', label: 'Exponential (recent bias)' },
            { value: 'confidence-based', label: 'Confidence-based' },
          ]}
          description="How to weight readings within the time window"
          onChange={(weightMode: any) => updateFiveSecondAverage({ weightMode })}
        />
      </ParameterSection>

      {/* Reset to Defaults */}
      <div className="pt-2">
        <button
          onClick={() => {
            onChange({
              rawBPM: {
                sensitivity: 1.0,
                noiseThreshold: 0.3,
                updateRate: 10,
              },
              movingAverage: {
                windowSize: 5,
                weightDistribution: 'linear',
                responsiveness: 0.5,
              },
              fiveSecondAverage: {
                timeWindow: 5,
                updateFrequency: 2,
                weightMode: 'linear',
              },
            });
          }}
          className="w-full px-3 py-2 text-sm bg-gray-800 hover:bg-gray-700 text-gray-300 hover:text-white border border-gray-600 rounded transition-colors"
        >
          Reset to Defaults
        </button>
      </div>
    </div>
  );
};

export default BPMParameterControls;