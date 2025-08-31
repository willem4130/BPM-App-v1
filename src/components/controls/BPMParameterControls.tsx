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
  <div style={{
    border: '1px solid rgb(55, 65, 81)',
    borderRadius: '0.5rem',
    overflow: 'hidden',
    backgroundColor: 'rgba(17, 24, 39, 0.5)',
    backdropFilter: 'blur(4px)',
    WebkitBackdropFilter: 'blur(4px)'
  }}>
    <button
      onClick={onToggle}
      style={{
        width: '100%',
        padding: '0.75rem 1rem',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        textAlign: 'left',
        backgroundColor: 'transparent',
        border: 'none',
        cursor: 'pointer',
        transition: 'background-color 0.2s',
        color: 'white'
      }}
      onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(31, 41, 55, 0.5)'}
      onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <div style={{
          width: '0.75rem',
          height: '0.75rem',
          borderRadius: '50%',
          backgroundColor: color
        }} />
        <h3 style={{ fontSize: '0.875rem', fontWeight: '600', color: 'white', margin: 0 }}>{title}</h3>
      </div>
      <svg
        style={{
          width: '1rem',
          height: '1rem',
          color: 'rgb(156, 163, 175)',
          transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
          transition: 'transform 0.2s'
        }}
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
      </svg>
    </button>
    
    {isExpanded && (
      <div style={{
        padding: '0 1rem 1rem 1rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.75rem'
      }}>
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
  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <label style={{ fontSize: '0.75rem', fontWeight: '500', color: 'rgb(209, 213, 219)' }}>{label}</label>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
        <input
          type="number"
          value={value}
          min={min}
          max={max}
          step={step}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          style={{
            width: '4rem',
            padding: '0.25rem 0.5rem',
            fontSize: '0.75rem',
            backgroundColor: 'rgb(31, 41, 55)',
            border: '1px solid rgb(75, 85, 99)',
            borderRadius: '0.25rem',
            color: 'white',
            textAlign: 'right'
          }}
        />
        {unit && <span style={{ fontSize: '0.75rem', color: 'rgb(156, 163, 175)' }}>{unit}</span>}
      </div>
    </div>
    
    <input
      type="range"
      value={value}
      min={min}
      max={max}
      step={step}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      style={{
        width: '100%',
        height: '0.5rem',
        borderRadius: '0.5rem',
        cursor: 'pointer',
        WebkitAppearance: 'none',
        appearance: 'none',
        background: `linear-gradient(to right, #3b82f6 0%, #3b82f6 ${((value - min) / (max - min)) * 100}%, #374151 ${((value - min) / (max - min)) * 100}%, #374151 100%)`
      }}
    />
    
    {description && (
      <p style={{ fontSize: '0.75rem', color: 'rgb(107, 114, 128)', margin: 0 }}>{description}</p>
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
  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
    <label style={{ fontSize: '0.75rem', fontWeight: '500', color: 'rgb(209, 213, 219)' }}>{label}</label>
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      style={{
        width: '100%',
        padding: '0.25rem 0.5rem',
        fontSize: '0.75rem',
        backgroundColor: 'rgb(31, 41, 55)',
        border: '1px solid rgb(75, 85, 99)',
        borderRadius: '0.25rem',
        color: 'white'
      }}
    >
      {options.map(option => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
    {description && (
      <p style={{ fontSize: '0.75rem', color: 'rgb(107, 114, 128)', margin: 0 }}>{description}</p>
    )}
  </div>
);

export const BPMParameterControls: React.FC<BPMParameterControlsProps> = ({
  values,
  onChange,
  className = '',
}) => {
  const [expandedSections, setExpandedSections] = useState({
    rawBPM: true,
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
    <div className={className} style={{ 
      display: 'flex', 
      flexDirection: 'column', 
      gap: '0.75rem',
      padding: '1rem',
      backgroundColor: 'rgba(17, 24, 39, 0.7)',
      borderRadius: '0.5rem',
      height: '100%',
      overflowY: 'auto'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
        <h2 style={{ fontSize: '1.125rem', fontWeight: '600', color: 'white', margin: 0 }}>BPM Analysis Parameters</h2>
        <button
          onClick={() => {
            setExpandedSections({
              rawBPM: true,
              movingAverage: true,
              fiveSecondAverage: true,
            });
          }}
          style={{
            fontSize: '0.75rem',
            color: 'rgb(96, 165, 250)',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            transition: 'color 0.2s',
            padding: '0.25rem 0.5rem'
          }}
          onMouseEnter={(e) => e.currentTarget.style.color = 'rgb(147, 197, 253)'}
          onMouseLeave={(e) => e.currentTarget.style.color = 'rgb(96, 165, 250)'}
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
      <div style={{ paddingTop: '0.5rem' }}>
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
          style={{
            width: '100%',
            padding: '0.5rem 0.75rem',
            fontSize: '0.875rem',
            backgroundColor: 'rgb(31, 41, 55)',
            color: 'rgb(209, 213, 219)',
            border: '1px solid rgb(75, 85, 99)',
            borderRadius: '0.25rem',
            cursor: 'pointer',
            transition: 'all 0.2s'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = 'rgb(55, 65, 81)';
            e.currentTarget.style.color = 'white';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = 'rgb(31, 41, 55)';
            e.currentTarget.style.color = 'rgb(209, 213, 219)';
          }}
        >
          Reset to Defaults
        </button>
      </div>
    </div>
  );
};

export default BPMParameterControls;