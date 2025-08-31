'use client';

import React, { useRef, useEffect, useState, useCallback } from 'react';
import { BPMDataPoint, TimeSeriesData, ZoomLevel } from '../../hooks/useTimeSeriesData';

interface InteractiveGraphsProps {
  data: TimeSeriesData;
  currentZoom: ZoomLevel;
  onZoomChange: (zoom: ZoomLevel) => void;
  onPan: (deltaMs: number) => void;
  onAutoScroll: () => void;
  className?: string;
}

interface GraphColors {
  rawBPM: string;
  movingAverage: string;
  exponentialSmoothing: string;
  fiveSecondAverage: string;
  confidence: string;
  grid: string;
  text: string;
  background: string;
}

const COLORS: GraphColors = {
  rawBPM: '#ef4444',
  movingAverage: '#3b82f6',
  exponentialSmoothing: '#f59e0b',
  fiveSecondAverage: '#10b981',
  confidence: 'rgba(156, 163, 175, 0.3)',
  grid: '#374151',
  text: '#9ca3af',
  background: '#1f2937',
};

const ZOOM_LABELS: Record<ZoomLevel, string> = {
  '1min': '1m',
  '5min': '5m',
  '15min': '15m',
  '1hour': '1h',
};

export const InteractiveGraphs: React.FC<InteractiveGraphsProps> = ({
  data,
  currentZoom,
  onZoomChange,
  onPan,
  onAutoScroll,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState<{ x: number; time: number } | null>(null);
  const [tooltip, setTooltip] = useState<{
    x: number;
    y: number;
    data: BPMDataPoint;
    graph: 'top' | 'bottom';
  } | null>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 400 });

  // Handle canvas resizing
  useEffect(() => {
    const updateDimensions = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        setDimensions({
          width: rect.width,
          height: rect.height,
        });
      }
    };

    updateDimensions();
    window.addEventListener('resize', updateDimensions);
    return () => window.removeEventListener('resize', updateDimensions);
  }, []);

  // Draw the graph
  const drawGraph = useCallback((ctx: CanvasRenderingContext2D, width: number, height: number) => {
    // Clear canvas
    ctx.fillStyle = COLORS.background;
    ctx.fillRect(0, 0, width, height);

    const { points } = data;
    if (points.length === 0) {
      // Show empty state
      ctx.fillStyle = COLORS.text;
      ctx.font = '16px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('No data available', width / 2, height / 2);
      return;
    }

    // Auto-scale X-axis to actual data range
    const actualStartTime = Math.min(...points.map(p => p.timestamp));
    const actualEndTime = Math.max(...points.map(p => p.timestamp));
    const timePadding = (actualEndTime - actualStartTime) * 0.02; // 2% padding
    const startTime = actualStartTime - timePadding;
    const endTime = actualEndTime + timePadding;

    // Calculate margins and graph areas
    const margin = { top: 20, right: 80, bottom: 60, left: 60 };
    const graphWidth = width - margin.left - margin.right;
    const totalGraphHeight = height - margin.top - margin.bottom;
    const graphSpacing = 20;
    const topGraphHeight = Math.floor((totalGraphHeight - graphSpacing) * 0.6); // 60% for BPM
    const bottomGraphHeight = Math.floor((totalGraphHeight - graphSpacing) * 0.4); // 40% for percentages
    
    const topGraphY = margin.top;
    const bottomGraphY = margin.top + topGraphHeight + graphSpacing;

    // Calculate BPM range for top graph
    const allBPMs = points.flatMap(p => [p.rawBPM, p.movingAverage, p.exponentialSmoothing, p.fiveSecondAverage]);
    const minBPM = Math.max(0, Math.min(...allBPMs) - 10);
    const maxBPM = Math.max(...allBPMs) + 10;
    const bpmRange = maxBPM - minBPM;
    
    // Calculate percentage range for bottom graph (0-100%)
    const minPercent = 0;
    const maxPercent = 100;
    const percentRange = maxPercent - minPercent;

    // Helper functions for coordinate conversion
    const timeToX = (time: number) => {
      const timeDuration = endTime - startTime;
      return margin.left + ((time - startTime) / timeDuration) * graphWidth;
    };

    // Top graph (BPM) coordinate conversion
    const bpmToY = (bpm: number) => {
      return topGraphY + ((maxBPM - bpm) / bpmRange) * topGraphHeight;
    };
    
    const yToBPM = (y: number) => {
      if (y < topGraphY || y > topGraphY + topGraphHeight) return null;
      return maxBPM - ((y - topGraphY) / topGraphHeight) * bpmRange;
    };

    // Bottom graph (percentage) coordinate conversion
    const percentToY = (percent: number) => {
      return bottomGraphY + ((maxPercent - percent) / percentRange) * bottomGraphHeight;
    };
    
    const yToPercent = (y: number) => {
      if (y < bottomGraphY || y > bottomGraphY + bottomGraphHeight) return null;
      return maxPercent - ((y - bottomGraphY) / bottomGraphHeight) * percentRange;
    };

    const xToTime = (x: number) => {
      const timeDuration = endTime - startTime;
      return startTime + ((x - margin.left) / graphWidth) * timeDuration;
    };

    // Draw grid lines and labels
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;

    // Top graph - Horizontal grid lines (BPM)
    const bpmStep = Math.ceil(bpmRange / 5 / 10) * 10; // Round to nearest 10
    for (let bpm = Math.ceil(minBPM / bpmStep) * bpmStep; bpm <= maxBPM; bpm += bpmStep) {
      const y = bpmToY(bpm);
      ctx.beginPath();
      ctx.moveTo(margin.left, y);
      ctx.lineTo(width - margin.right, y);
      ctx.stroke();

      // BPM labels
      ctx.fillStyle = COLORS.text;
      ctx.font = '12px system-ui';
      ctx.textAlign = 'right';
      ctx.fillText(bpm.toString(), margin.left - 10, y + 4);
    }
    
    // Bottom graph - Horizontal grid lines (Percentage)
    const percentStep = 20; // 0%, 20%, 40%, 60%, 80%, 100%
    for (let percent = 0; percent <= 100; percent += percentStep) {
      const y = percentToY(percent);
      ctx.beginPath();
      ctx.moveTo(margin.left, y);
      ctx.lineTo(width - margin.right, y);
      ctx.stroke();

      // Percentage labels
      ctx.fillStyle = COLORS.text;
      ctx.font = '12px system-ui';
      ctx.textAlign = 'right';
      ctx.fillText(`${percent}%`, margin.left - 10, y + 4);
    }

    // Vertical grid lines (time) - span both graphs
    const timeDuration = endTime - startTime;
    const timeStep = timeDuration / 6;
    for (let i = 0; i <= 6; i++) {
      const time = startTime + i * timeStep;
      const x = timeToX(time);
      
      ctx.strokeStyle = COLORS.grid;
      ctx.beginPath();
      ctx.moveTo(x, topGraphY);
      ctx.lineTo(x, bottomGraphY + bottomGraphHeight);
      ctx.stroke();

      // Time labels
      const date = new Date(time);
      const timeLabel = `${date.getMinutes().toString().padStart(2, '0')}:${date.getSeconds().toString().padStart(2, '0')}`;
      
      ctx.fillStyle = COLORS.text;
      ctx.font = '12px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(timeLabel, x, bottomGraphY + bottomGraphHeight + 20);
    }
    
    // Draw graph separation line
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(margin.left, bottomGraphY - graphSpacing/2);
    ctx.lineTo(width - margin.right, bottomGraphY - graphSpacing/2);
    ctx.stroke();
    ctx.lineWidth = 1;

    // Draw TOP GRAPH - BPM indicators
    // Set clipping region for top graph
    ctx.save();
    ctx.beginPath();
    ctx.rect(margin.left, topGraphY, graphWidth, topGraphHeight);
    ctx.clip();

    // Draw BPM lines in top graph
    const drawBPMLine = (color: string, getValue: (point: BPMDataPoint) => number, lineWidth: number = 2) => {
      if (points.length < 2) return;

      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.beginPath();

      points.forEach((point, index) => {
        const x = timeToX(point.timestamp);
        const y = bpmToY(getValue(point));
        
        if (index === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      });

      ctx.stroke();
    };

    // Draw all BPM lines
    drawBPMLine(COLORS.rawBPM, p => p.rawBPM, 1.5);
    drawBPMLine(COLORS.movingAverage, p => p.movingAverage, 2);
    drawBPMLine(COLORS.exponentialSmoothing, p => p.exponentialSmoothing, 2);
    drawBPMLine(COLORS.fiveSecondAverage, p => p.fiveSecondAverage, 2);
    
    ctx.restore(); // Remove clipping
    
    // Draw BOTTOM GRAPH - Percentage indicators  
    // Set clipping region for bottom graph
    ctx.save();
    ctx.beginPath();
    ctx.rect(margin.left, bottomGraphY, graphWidth, bottomGraphHeight);
    ctx.clip();
    
    const drawPercentLine = (color: string, getValue: (point: BPMDataPoint) => number, lineWidth: number = 2) => {
      if (points.length < 2) return;

      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.beginPath();

      points.forEach((point, index) => {
        const x = timeToX(point.timestamp);
        const y = percentToY(getValue(point) * 100); // Convert to percentage
        
        if (index === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      });

      ctx.stroke();
    };
    
    // Draw confidence and stability lines
    drawPercentLine('#60a5fa', p => p.confidence, 2); // Light blue for confidence
    drawPercentLine('#a78bfa', p => p.tempoStability, 2); // Light purple for tempo stability
    
    // Draw beat onset markers in bottom graph
    ctx.fillStyle = '#fbbf24';
    points.forEach(point => {
      if (point.beatOnset) {
        const x = timeToX(point.timestamp);
        const y = percentToY(50); // Place in middle of percentage graph
        
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, 2 * Math.PI);
        ctx.fill();
      }
    });
    
    ctx.restore(); // Remove clipping

    // Draw legends for both graphs
    const topLegendItems = [
      { color: COLORS.rawBPM, label: 'Raw BPM', width: 1.5 },
      { color: COLORS.movingAverage, label: 'Moving Avg', width: 2 },
      { color: COLORS.exponentialSmoothing, label: 'Exp Smooth', width: 2 },
      { color: COLORS.fiveSecondAverage, label: '5-Sec Avg', width: 2 },
    ];
    
    const bottomLegendItems = [
      { color: '#60a5fa', label: 'Confidence', width: 2 },
      { color: '#a78bfa', label: 'Tempo Stability', width: 2 },
      { color: '#fbbf24', label: 'Beat Onset', width: 0 },
    ];

    // Draw top graph legend
    topLegendItems.forEach((item, index) => {
      const legendX = width - margin.right + 10;
      const legendY = topGraphY + 10 + index * 20;

      // Line legend
      ctx.strokeStyle = item.color;
      ctx.lineWidth = item.width;
      ctx.beginPath();
      ctx.moveTo(legendX, legendY);
      ctx.lineTo(legendX + 15, legendY);
      ctx.stroke();

      ctx.fillStyle = COLORS.text;
      ctx.font = '11px system-ui';
      ctx.textAlign = 'left';
      ctx.fillText(item.label, legendX + 20, legendY + 3);
    });
    
    // Draw bottom graph legend
    bottomLegendItems.forEach((item, index) => {
      const legendX = width - margin.right + 10;
      const legendY = bottomGraphY + 10 + index * 20;

      if (item.width > 0) {
        // Line legend
        ctx.strokeStyle = item.color;
        ctx.lineWidth = item.width;
        ctx.beginPath();
        ctx.moveTo(legendX, legendY);
        ctx.lineTo(legendX + 15, legendY);
        ctx.stroke();
      } else {
        // Circle legend for beat onset
        ctx.fillStyle = item.color;
        ctx.beginPath();
        ctx.arc(legendX + 8, legendY, 3, 0, 2 * Math.PI);
        ctx.fill();
      }

      ctx.fillStyle = COLORS.text;
      ctx.font = '11px system-ui';
      ctx.textAlign = 'left';
      ctx.fillText(item.label, legendX + 20, legendY + 3);
    });

    // Store coordinate conversion functions for mouse events
    (ctx.canvas as any)._timeToX = timeToX;
    (ctx.canvas as any)._bpmToY = bpmToY;
    (ctx.canvas as any)._percentToY = percentToY;
    (ctx.canvas as any)._xToTime = xToTime;
    (ctx.canvas as any)._yToBPM = yToBPM;
    (ctx.canvas as any)._yToPercent = yToPercent;
    (ctx.canvas as any)._topGraphY = topGraphY;
    (ctx.canvas as any)._topGraphHeight = topGraphHeight;
    (ctx.canvas as any)._bottomGraphY = bottomGraphY;
    (ctx.canvas as any)._bottomGraphHeight = bottomGraphHeight;
  }, [data]);

  // Render canvas when data changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size
    canvas.width = dimensions.width * window.devicePixelRatio;
    canvas.height = dimensions.height * window.devicePixelRatio;
    canvas.style.width = `${dimensions.width}px`;
    canvas.style.height = `${dimensions.height}px`;
    
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);

    drawGraph(ctx, dimensions.width, dimensions.height);
  }, [data, dimensions, drawGraph]);

  // Mouse event handlers
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const time = (canvas as any)._xToTime?.(x);

    setIsDragging(true);
    setDragStart({ x, time });
    setTooltip(null);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (isDragging && dragStart) {
      // Pan the graph
      const currentTime = (canvas as any)._xToTime?.(x);
      if (currentTime && dragStart.time) {
        const timeDelta = dragStart.time - currentTime;
        onPan(timeDelta);
      }
    } else {
      // Show tooltip
      const time = (canvas as any)._xToTime?.(x);
      if (time && data.points.length > 0) {
        // Find closest data point
        const closestPoint = data.points.reduce((closest, point) => {
          const closestDiff = Math.abs(closest.timestamp - time);
          const currentDiff = Math.abs(point.timestamp - time);
          return currentDiff < closestDiff ? point : closest;
        });

        const pointX = (canvas as any)._timeToX?.(closestPoint.timestamp);
        if (pointX && Math.abs(pointX - x) < 20) {
          // Determine which graph we're hovering over
          const topGraphY = (canvas as any)._topGraphY || 0;
          const topGraphHeight = (canvas as any)._topGraphHeight || 0;
          const bottomGraphY = (canvas as any)._bottomGraphY || 0;
          const bottomGraphHeight = (canvas as any)._bottomGraphHeight || 0;
          
          let graph: 'top' | 'bottom' = 'top';
          if (y >= bottomGraphY && y <= bottomGraphY + bottomGraphHeight) {
            graph = 'bottom';
          }
          
          setTooltip({
            x: e.clientX,
            y: e.clientY,
            data: closestPoint,
            graph,
          });
        } else {
          setTooltip(null);
        }
      }
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    setDragStart(null);
  };

  const handleMouseLeave = () => {
    setIsDragging(false);
    setDragStart(null);
    setTooltip(null);
  };

  // Wheel zoom handler with passive event handling
  const handleWheel = useCallback((e: React.WheelEvent<HTMLCanvasElement>) => {
    // Don't prevent default for passive scrolling
    const zoomLevels: ZoomLevel[] = ['1min', '5min', '15min', '1hour'];
    const currentIndex = zoomLevels.indexOf(currentZoom);
    
    if (e.deltaY < 0 && currentIndex > 0) {
      // Zoom in
      onZoomChange(zoomLevels[currentIndex - 1]);
    } else if (e.deltaY > 0 && currentIndex < zoomLevels.length - 1) {
      // Zoom out
      onZoomChange(zoomLevels[currentIndex + 1]);
    }
  }, [currentZoom, onZoomChange]);

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      {/* Zoom controls */}
      <div className="absolute top-2 left-2 flex gap-1 z-10">
        {Object.entries(ZOOM_LABELS).map(([zoom, label]) => (
          <button
            key={zoom}
            onClick={() => onZoomChange(zoom as ZoomLevel)}
            className={`px-2 py-1 text-xs rounded ${
              currentZoom === zoom
                ? 'bg-blue-600 text-white'
                : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
            }`}
          >
            {label}
          </button>
        ))}
        <button
          onClick={onAutoScroll}
          className="px-2 py-1 text-xs rounded bg-green-600 text-white hover:bg-green-700 ml-2"
          title="Auto-scroll to latest data"
        >
          Live
        </button>
      </div>

      {/* Canvas */}
      <canvas
        ref={canvasRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
        onWheel={handleWheel}
        style={{ cursor: isDragging ? 'grabbing' : 'grab' }}
        className="w-full h-full"
      />

      {/* Tooltip */}
      {tooltip && (
        <div
          className="absolute z-20 bg-gray-900 text-white text-xs rounded px-2 py-1 pointer-events-none max-w-xs"
          style={{
            left: tooltip.x + 10,
            top: tooltip.y - (tooltip.graph === 'top' ? 100 : 80),
          }}
        >
          <div className="font-medium mb-1">Time: {new Date(tooltip.data.timestamp).toLocaleTimeString()}</div>
          {tooltip.graph === 'top' ? (
            <>
              <div>Raw BPM: <span className="text-red-400">{tooltip.data.rawBPM.toFixed(2)}</span></div>
              <div>Moving Avg: <span className="text-blue-400">{tooltip.data.movingAverage.toFixed(2)}</span></div>
              <div>Exp Smooth: <span className="text-yellow-400">{tooltip.data.exponentialSmoothing.toFixed(2)}</span></div>
              <div>5-Sec Avg: <span className="text-green-400">{tooltip.data.fiveSecondAverage.toFixed(2)}</span></div>
            </>
          ) : (
            <>
              <div>Confidence: <span className="text-blue-400">{(tooltip.data.confidence * 100).toFixed(2)}%</span></div>
              <div>Stability: <span className="text-purple-400">{(tooltip.data.tempoStability * 100).toFixed(2)}%</span></div>
              {tooltip.data.beatOnset && <div className="text-yellow-400">Beat Onset Detected</div>}
            </>
          )}
        </div>
      )}
    </div>
  );
};