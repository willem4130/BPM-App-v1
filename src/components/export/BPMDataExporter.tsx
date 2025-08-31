'use client';

import React, { useState, useRef } from 'react';
import { BPMDataPoint, TimeSeriesData } from '../../hooks/useTimeSeriesData';

export type ExportFormat = 'csv' | 'json' | 'png';

interface ExportOptions {
  format: ExportFormat;
  includeTimestamps: boolean;
  includeConfidence: boolean;
  includeStability: boolean;
  includeBeatOnsets: boolean;
  dateRange?: {
    start: Date;
    end: Date;
  };
}

interface BPMDataExporterProps {
  data: TimeSeriesData;
  className?: string;
}

const DEFAULT_OPTIONS: ExportOptions = {
  format: 'csv',
  includeTimestamps: true,
  includeConfidence: true,
  includeStability: true,
  includeBeatOnsets: true,
};

export const BPMDataExporter: React.FC<BPMDataExporterProps> = ({
  data,
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [options, setOptions] = useState<ExportOptions>(DEFAULT_OPTIONS);
  const [isExporting, setIsExporting] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const formatTimestamp = (timestamp: number): string => {
    return new Date(timestamp).toISOString();
  };

  const exportToCSV = (points: BPMDataPoint[]): string => {
    const headers = [
      'Raw BPM',
      'Moving Average',
      '5-Second Average',
      ...(options.includeTimestamps ? ['Timestamp', 'Time (ISO)'] : []),
      ...(options.includeConfidence ? ['Confidence'] : []),
      ...(options.includeStability ? ['Stability'] : []),
      ...(options.includeBeatOnsets ? ['Beat Onset'] : []),
    ];

    const rows = points.map(point => [
      point.rawBPM.toFixed(2),
      point.movingAverage.toFixed(2),
      point.fiveSecondAverage.toFixed(2),
      ...(options.includeTimestamps ? [
        point.timestamp.toString(),
        formatTimestamp(point.timestamp)
      ] : []),
      ...(options.includeConfidence ? [(point.confidence * 100).toFixed(2)] : []),
      ...(options.includeStability ? [(point.tempoStability * 100).toFixed(2)] : []),
      ...(options.includeBeatOnsets ? [point.beatOnset ? '1' : '0'] : []),
    ]);

    return [headers, ...rows].map(row => row.join(',')).join('\n');
  };

  const exportToJSON = (points: BPMDataPoint[]): string => {
    const exportData = {
      metadata: {
        exportDate: new Date().toISOString(),
        totalDataPoints: points.length,
        timeRange: {
          start: formatTimestamp(data.startTime),
          end: formatTimestamp(data.endTime),
        },
        exportOptions: options,
      },
      statistics: calculateStatistics(points),
      dataPoints: points.map(point => ({
        rawBPM: parseFloat(point.rawBPM.toFixed(2)),
        movingAverage: parseFloat(point.movingAverage.toFixed(2)),
        fiveSecondAverage: parseFloat(point.fiveSecondAverage.toFixed(2)),
        ...(options.includeTimestamps && {
          timestamp: point.timestamp,
          time: formatTimestamp(point.timestamp),
        }),
        ...(options.includeConfidence && {
          confidence: parseFloat((point.confidence * 100).toFixed(2)),
        }),
        ...(options.includeStability && {
          stability: parseFloat((point.tempoStability * 100).toFixed(2)),
        }),
        ...(options.includeBeatOnsets && {
          beatOnset: point.beatOnset,
        }),
      })),
    };

    return JSON.stringify(exportData, null, 2);
  };

  const calculateStatistics = (points: BPMDataPoint[]) => {
    if (points.length === 0) return {};

    const rawBPMs = points.map(p => p.rawBPM);
    const movingAvgs = points.map(p => p.movingAverage);
    const fiveSecAvgs = points.map(p => p.fiveSecondAverage);

    return {
      raw: {
        min: Math.min(...rawBPMs).toFixed(2),
        max: Math.max(...rawBPMs).toFixed(2),
        avg: (rawBPMs.reduce((a, b) => a + b, 0) / rawBPMs.length).toFixed(2),
        stdDev: Math.sqrt(
          rawBPMs.reduce((sum, val) => sum + Math.pow(val - (rawBPMs.reduce((a, b) => a + b, 0) / rawBPMs.length), 2), 0) / rawBPMs.length
        ).toFixed(2),
      },
      movingAverage: {
        min: Math.min(...movingAvgs).toFixed(2),
        max: Math.max(...movingAvgs).toFixed(2),
        avg: (movingAvgs.reduce((a, b) => a + b, 0) / movingAvgs.length).toFixed(2),
      },
      fiveSecondAverage: {
        min: Math.min(...fiveSecAvgs).toFixed(2),
        max: Math.max(...fiveSecAvgs).toFixed(2),
        avg: (fiveSecAvgs.reduce((a, b) => a + b, 0) / fiveSecAvgs.length).toFixed(2),
      },
      totalBeatOnsets: points.filter(p => p.beatOnset).length,
      averageConfidence: ((points.reduce((sum, p) => sum + p.confidence, 0) / points.length) * 100).toFixed(2),
      averageStability: ((points.reduce((sum, p) => sum + p.tempoStability, 0) / points.length) * 100).toFixed(2),
    };
  };

  const generateVisualizationCanvas = async (): Promise<HTMLCanvasElement> => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas context not available');

    // Set canvas dimensions
    canvas.width = 1200;
    canvas.height = 600;

    // Background
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const points = data.points;
    if (points.length === 0) {
      ctx.fillStyle = '#9ca3af';
      ctx.font = '24px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('No data available', canvas.width / 2, canvas.height / 2);
      return canvas;
    }

    // Calculate margins and graph dimensions
    const margin = { top: 60, right: 150, bottom: 80, left: 80 };
    const graphWidth = canvas.width - margin.left - margin.right;
    const graphHeight = canvas.height - margin.top - margin.bottom;

    // Calculate BPM range
    const allBPMs = points.flatMap(p => [p.rawBPM, p.movingAverage, p.fiveSecondAverage]);
    const minBPM = Math.max(0, Math.min(...allBPMs) - 10);
    const maxBPM = Math.max(...allBPMs) + 10;
    const bpmRange = maxBPM - minBPM;

    // Helper functions
    const timeToX = (time: number) => {
      const timeDuration = data.endTime - data.startTime;
      return margin.left + ((time - data.startTime) / timeDuration) * graphWidth;
    };

    const bpmToY = (bpm: number) => {
      return margin.top + ((maxBPM - bpm) / bpmRange) * graphHeight;
    };

    // Draw grid
    ctx.strokeStyle = '#374151';
    ctx.lineWidth = 1;

    // Horizontal grid lines
    const bpmStep = Math.ceil(bpmRange / 6 / 10) * 10;
    for (let bpm = Math.ceil(minBPM / bpmStep) * bpmStep; bpm <= maxBPM; bpm += bpmStep) {
      const y = bpmToY(bpm);
      ctx.beginPath();
      ctx.moveTo(margin.left, y);
      ctx.lineTo(canvas.width - margin.right, y);
      ctx.stroke();

      // BPM labels
      ctx.fillStyle = '#9ca3af';
      ctx.font = '14px system-ui';
      ctx.textAlign = 'right';
      ctx.fillText(bpm.toString(), margin.left - 10, y + 4);
    }

    // Draw BPM lines
    const drawLine = (color: string, getValue: (point: BPMDataPoint) => number, lineWidth: number = 2) => {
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

    // Draw all lines
    drawLine('#ef4444', p => p.rawBPM, 2);
    drawLine('#3b82f6', p => p.movingAverage, 3);
    drawLine('#10b981', p => p.fiveSecondAverage, 3);

    // Draw legend
    const legendItems = [
      { color: '#ef4444', label: 'Raw BPM' },
      { color: '#3b82f6', label: 'Moving Average' },
      { color: '#10b981', label: '5-Second Average' },
    ];

    legendItems.forEach((item, index) => {
      const legendX = canvas.width - margin.right + 20;
      const legendY = margin.top + index * 30;

      ctx.strokeStyle = item.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(legendX, legendY);
      ctx.lineTo(legendX + 30, legendY);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '16px system-ui';
      ctx.textAlign = 'left';
      ctx.fillText(item.label, legendX + 40, legendY + 5);
    });

    // Title
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('BPM Analysis Export', canvas.width / 2, 30);

    // Timestamp
    ctx.fillStyle = '#9ca3af';
    ctx.font = '12px system-ui';
    ctx.textAlign = 'right';
    ctx.fillText(
      `Exported: ${new Date().toLocaleString()}`,
      canvas.width - 20,
      canvas.height - 10
    );

    return canvas;
  };

  const downloadFile = (content: string | Blob, filename: string, mimeType: string = 'text/plain') => {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExport = async () => {
    if (data.points.length === 0) {
      alert('No data available to export');
      return;
    }

    setIsExporting(true);

    try {
      let filteredPoints = data.points;

      // Apply date range filter if specified
      if (options.dateRange) {
        const startTime = options.dateRange.start.getTime();
        const endTime = options.dateRange.end.getTime();
        filteredPoints = data.points.filter(
          point => point.timestamp >= startTime && point.timestamp <= endTime
        );
      }

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      
      switch (options.format) {
        case 'csv': {
          const csvContent = exportToCSV(filteredPoints);
          downloadFile(csvContent, `bpm-data-${timestamp}.csv`, 'text/csv');
          break;
        }
        
        case 'json': {
          const jsonContent = exportToJSON(filteredPoints);
          downloadFile(jsonContent, `bpm-data-${timestamp}.json`, 'application/json');
          break;
        }
        
        case 'png': {
          const canvas = await generateVisualizationCanvas();
          canvas.toBlob(blob => {
            if (blob) {
              downloadFile(blob, `bpm-visualization-${timestamp}.png`, 'image/png');
            }
          }, 'image/png');
          break;
        }
      }

      setIsOpen(false);
    } catch (error) {
      console.error('Export failed:', error);
      alert('Export failed. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  const dataPointCount = data.points.length;
  const hasData = dataPointCount > 0;

  return (
    <div className={`relative ${className}`}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        disabled={!hasData}
        className={`px-3 py-2 text-sm rounded-lg border transition-colors ${
          hasData
            ? 'bg-blue-600 hover:bg-blue-700 text-white border-blue-600'
            : 'bg-gray-700 text-gray-400 border-gray-600 cursor-not-allowed'
        }`}
        title={hasData ? 'Export BPM data' : 'No data available to export'}
      >
        <svg className="w-4 h-4 inline-block mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
        Export Data ({dataPointCount} points)
      </button>

      {isOpen && (
        <div className="absolute top-full mt-2 right-0 w-80 bg-gray-900 border border-gray-700 rounded-lg shadow-xl z-50 p-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-white">Export Options</h3>
            <button
              onClick={() => setIsOpen(false)}
              className="text-gray-400 hover:text-white"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="space-y-4">
            {/* Format Selection */}
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-2">Format</label>
              <select
                value={options.format}
                onChange={(e) => setOptions(prev => ({ ...prev, format: e.target.value as ExportFormat }))}
                className="w-full px-2 py-1 text-xs bg-gray-800 border border-gray-600 rounded text-white"
              >
                <option value="csv">CSV (Spreadsheet)</option>
                <option value="json">JSON (Structured Data)</option>
                <option value="png">PNG (Visualization)</option>
              </select>
            </div>

            {/* Data Options */}
            {options.format !== 'png' && (
              <div>
                <label className="block text-xs font-medium text-gray-300 mb-2">Include</label>
                <div className="space-y-2">
                  {[
                    { key: 'includeTimestamps', label: 'Timestamps' },
                    { key: 'includeConfidence', label: 'Confidence Values' },
                    { key: 'includeStability', label: 'Stability Values' },
                    { key: 'includeBeatOnsets', label: 'Beat Onset Markers' },
                  ].map(({ key, label }) => (
                    <label key={key} className="flex items-center text-xs text-gray-300">
                      <input
                        type="checkbox"
                        checked={options[key as keyof ExportOptions] as boolean}
                        onChange={(e) => setOptions(prev => ({ ...prev, [key]: e.target.checked }))}
                        className="mr-2"
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Export Button */}
            <button
              onClick={handleExport}
              disabled={isExporting}
              className="w-full px-3 py-2 text-sm bg-green-600 hover:bg-green-700 disabled:bg-gray-700 text-white rounded transition-colors"
            >
              {isExporting ? 'Exporting...' : `Export ${options.format.toUpperCase()}`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default BPMDataExporter;