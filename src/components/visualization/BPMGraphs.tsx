/**
 * BPMGraphs Component
 * 
 * Displays three real-time line graphs showing different BPM smoothing methods:
 * - Raw BPM (no smoothing) - Red line for instant feedback
 * - Moving Average (5-point smoothing) - Blue line for medium stability
 * - Exponential Smoothing (alpha=0.2) - Green line for heavy smoothing
 * 
 * Features:
 * - SVG-based rendering for crisp, scalable graphics
 * - 30-second rolling time window
 * - Real-time updates at 10Hz
 * - Grid lines and labels for better readability
 * - Current BPM value display for each method
 * - Dark theme integration
 * - Responsive design for different screen sizes
 */

'use client';

import React, { useMemo, useRef, useEffect } from 'react';
import type { BPMHistoryData } from '../../hooks/useBPMHistory';

interface BPMGraphsProps {
  /** BPM history data from useBPMHistory hook */
  data: BPMHistoryData;
  /** Width of the graph area (default: 800) */
  width?: number;
  /** Height of the graph area (default: 200) */
  height?: number;
  /** Whether to show grid lines (default: true) */
  showGrid?: boolean;
  /** Whether to show current values (default: true) */
  showCurrentValues?: boolean;
  /** Whether to show legends (default: true) */
  showLegend?: boolean;
  /** CSS class name for styling */
  className?: string;
  /** Whether the component should be compact for smaller spaces */
  compact?: boolean;
}

interface GraphConfig {
  color: string;
  label: string;
  key: 'raw' | 'movingAverage' | 'exponentialSmooth';
  strokeWidth: number;
}

const GRAPH_CONFIGS: GraphConfig[] = [
  {
    color: '#ef4444', // red-500
    label: 'Raw BPM',
    key: 'raw',
    strokeWidth: 1.5
  },
  {
    color: '#3b82f6', // blue-500  
    label: 'Moving Avg',
    key: 'movingAverage',
    strokeWidth: 2
  },
  {
    color: '#10b981', // emerald-500
    label: 'Exponential',
    key: 'exponentialSmooth', 
    strokeWidth: 2
  }
];

export default function BPMGraphs({
  data,
  width = 800,
  height = 200,
  showGrid = true,
  showCurrentValues = true,
  showLegend = true,
  className = '',
  compact = false
}: BPMGraphsProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  // Adjust dimensions for compact mode
  const actualWidth = compact ? Math.min(width, 600) : width;
  const actualHeight = compact ? Math.min(height, 150) : height;
  
  // Graph margins
  const margin = {
    top: compact ? 10 : 20,
    right: compact ? 15 : 30,
    bottom: compact ? 20 : 40,
    left: compact ? 40 : 60
  };

  const graphWidth = actualWidth - margin.left - margin.right;
  const graphHeight = actualHeight - margin.top - margin.bottom;

  // Calculate time range and BPM range
  const timeRange = useMemo(() => {
    if (data.dataPoints.length === 0) {
      const now = performance.now();
      return { start: now - 30000, end: now }; // Default 30 second range
    }
    
    const timestamps = data.dataPoints.map(p => p.timestamp);
    const end = Math.max(...timestamps);
    const start = end - 30000; // Always show 30 seconds
    
    return { start, end };
  }, [data.dataPoints]);

  const bpmRange = useMemo(() => {
    if (data.dataPoints.length === 0) {
      return { min: 60, max: 180 }; // Default range
    }

    // Get all BPM values from all smoothing methods
    const allValues = data.dataPoints.flatMap(point => [
      point.raw,
      point.movingAverage, 
      point.exponentialSmooth
    ]).filter(val => val > 0);

    if (allValues.length === 0) {
      return { min: 60, max: 180 };
    }

    const min = Math.min(...allValues);
    const max = Math.max(...allValues);
    
    // Add padding (10% of range)
    const padding = (max - min) * 0.1;
    const paddedMin = Math.max(0, min - padding);
    const paddedMax = max + padding;
    
    // Ensure minimum range of 40 BPM for visibility
    const range = paddedMax - paddedMin;
    if (range < 40) {
      const center = (paddedMin + paddedMax) / 2;
      return { min: center - 20, max: center + 20 };
    }
    
    return { min: paddedMin, max: paddedMax };
  }, [data.dataPoints]);

  // Scale functions
  const xScale = (timestamp: number): number => {
    return ((timestamp - timeRange.start) / (timeRange.end - timeRange.start)) * graphWidth;
  };

  const yScale = (bpm: number): number => {
    return graphHeight - ((bpm - bpmRange.min) / (bpmRange.max - bpmRange.min)) * graphHeight;
  };

  // Generate path data for each graph
  const generatePath = (key: 'raw' | 'movingAverage' | 'exponentialSmooth'): string => {
    if (data.dataPoints.length === 0) return '';

    const points = data.dataPoints
      .filter(point => point[key] > 0)
      .map(point => ({
        x: xScale(point.timestamp),
        y: yScale(point[key])
      }));

    if (points.length === 0) return '';

    let path = `M ${points[0].x} ${points[0].y}`;
    
    for (let i = 1; i < points.length; i++) {
      path += ` L ${points[i].x} ${points[i].y}`;
    }

    return path;
  };

  // Generate grid lines
  const gridLines = useMemo(() => {
    const lines = [];
    
    // Horizontal grid lines (BPM)
    const bpmStep = Math.max(10, Math.round((bpmRange.max - bpmRange.min) / 6 / 10) * 10);
    const startBpm = Math.ceil(bpmRange.min / bpmStep) * bpmStep;
    
    for (let bpm = startBpm; bpm <= bpmRange.max; bpm += bpmStep) {
      const y = yScale(bpm);
      lines.push({
        type: 'horizontal' as const,
        x1: 0,
        y1: y,
        x2: graphWidth,
        y2: y,
        label: bpm.toString()
      });
    }

    // Vertical grid lines (Time)
    const timeStepMs = 5000; // 5 second intervals
    const startTime = Math.ceil(timeRange.start / timeStepMs) * timeStepMs;
    
    for (let time = startTime; time <= timeRange.end; time += timeStepMs) {
      const x = xScale(time);
      if (x >= 0 && x <= graphWidth) {
        const secondsAgo = Math.round((timeRange.end - time) / 1000);
        lines.push({
          type: 'vertical' as const,
          x1: x,
          y1: 0,
          x2: x,
          y2: graphHeight,
          label: secondsAgo === 0 ? 'Now' : `-${secondsAgo}s`
        });
      }
    }

    return lines;
  }, [timeRange, bpmRange, graphWidth, graphHeight, xScale, yScale]);

  return (
    <div className={`bg-gray-900/90 backdrop-blur-sm rounded-lg border border-gray-700 p-4 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <h3 className={`font-semibold text-white ${compact ? 'text-sm' : 'text-lg'}`}>
          BPM Smoothing Comparison
        </h3>
        
        {/* Current values */}
        {showCurrentValues && (
          <div className={`flex items-center gap-4 ${compact ? 'text-xs' : 'text-sm'}`}>
            {GRAPH_CONFIGS.map((config) => (
              <div key={config.key} className="flex items-center gap-2">
                <div 
                  className="w-3 h-3 rounded-full" 
                  style={{ backgroundColor: config.color }}
                />
                <span className="text-gray-300">
                  {compact ? config.label.split(' ')[0] : config.label}:
                </span>
                <span className="text-white font-mono">
                  {data.current[config.key].toFixed(1)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Graph */}
      <div className="relative">
        <svg
          ref={svgRef}
          width={actualWidth}
          height={actualHeight}
          className="overflow-visible"
          style={{ background: 'transparent' }}
        >
          {/* Graph area background */}
          <rect
            x={margin.left}
            y={margin.top}
            width={graphWidth}
            height={graphHeight}
            fill="rgba(0, 0, 0, 0.2)"
            stroke="rgba(156, 163, 175, 0.3)"
            strokeWidth="1"
            rx="4"
          />

          {/* Grid lines */}
          {showGrid && (
            <g transform={`translate(${margin.left}, ${margin.top})`}>
              {gridLines.map((line, index) => (
                <g key={index}>
                  <line
                    x1={line.x1}
                    y1={line.y1}
                    x2={line.x2}
                    y2={line.y2}
                    stroke="rgba(156, 163, 175, 0.2)"
                    strokeWidth="1"
                    strokeDasharray={line.type === 'vertical' ? '2,2' : '1,1'}
                  />
                  {/* Grid labels */}
                  {!compact && (
                    <text
                      x={line.type === 'horizontal' ? -5 : line.x1}
                      y={line.type === 'horizontal' ? line.y1 + 4 : graphHeight + 15}
                      textAnchor={line.type === 'horizontal' ? 'end' : 'middle'}
                      className="fill-gray-400 text-xs"
                    >
                      {line.label}
                    </text>
                  )}
                </g>
              ))}
            </g>
          )}

          {/* BPM lines */}
          <g transform={`translate(${margin.left}, ${margin.top})`}>
            {GRAPH_CONFIGS.map((config) => {
              const path = generatePath(config.key);
              return (
                <g key={config.key}>
                  {path && (
                    <>
                      {/* Glow effect */}
                      <path
                        d={path}
                        fill="none"
                        stroke={config.color}
                        strokeWidth={config.strokeWidth + 2}
                        opacity="0.3"
                      />
                      {/* Main line */}
                      <path
                        d={path}
                        fill="none"
                        stroke={config.color}
                        strokeWidth={config.strokeWidth}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        opacity="0.9"
                      />
                    </>
                  )}
                </g>
              );
            })}
          </g>

          {/* Axis labels */}
          {!compact && (
            <>
              {/* Y-axis label */}
              <text
                x={15}
                y={actualHeight / 2}
                textAnchor="middle"
                className="fill-gray-400 text-sm"
                transform={`rotate(-90, 15, ${actualHeight / 2})`}
              >
                BPM
              </text>
              
              {/* X-axis label */}
              <text
                x={actualWidth / 2}
                y={actualHeight - 5}
                textAnchor="middle"
                className="fill-gray-400 text-sm"
              >
                Time (seconds ago)
              </text>
            </>
          )}
        </svg>

        {/* Legend */}
        {showLegend && !showCurrentValues && (
          <div className={`flex items-center justify-center gap-6 mt-2 ${compact ? 'text-xs' : 'text-sm'}`}>
            {GRAPH_CONFIGS.map((config) => (
              <div key={config.key} className="flex items-center gap-2">
                <div 
                  className="w-3 h-1 rounded-full" 
                  style={{ backgroundColor: config.color }}
                />
                <span className="text-gray-300">
                  {config.label}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Statistics (only in non-compact mode) */}
      {!compact && data.length > 0 && (
        <div className="grid grid-cols-3 gap-4 mt-4 text-xs">
          {GRAPH_CONFIGS.map((config) => (
            <div key={config.key} className="bg-gray-800/50 rounded p-2">
              <div className="flex items-center gap-2 mb-1">
                <div 
                  className="w-2 h-2 rounded-full" 
                  style={{ backgroundColor: config.color }}
                />
                <span className="text-gray-300 font-medium">
                  {config.label}
                </span>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-gray-400">Min:</span>
                  <span className="text-white font-mono">
                    {data.stats[config.key].min.toFixed(1)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Max:</span>
                  <span className="text-white font-mono">
                    {data.stats[config.key].max.toFixed(1)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Avg:</span>
                  <span className="text-white font-mono">
                    {data.stats[config.key].avg.toFixed(1)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* No data message */}
      {data.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center text-gray-500">
            <div className="text-lg mb-1">📊</div>
            <div className={compact ? 'text-xs' : 'text-sm'}>
              Start detection to see BPM graphs
            </div>
          </div>
        </div>
      )}
    </div>
  );
}