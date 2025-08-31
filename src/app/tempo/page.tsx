'use client';

import React, { useState, useEffect } from 'react';
import { useTimeSeriesData } from '../../hooks/useTimeSeriesData';
import { InteractiveGraphs } from '../../components/visualization/InteractiveGraphs';
import { BPMParameterControls, BPMParameterValues } from '../../components/controls/BPMParameterControls';
import { BPMDataExporter } from '../../components/export/BPMDataExporter';

export default function TempoPage() {
  const [inputSource, setInputSource] = useState<'live' | 'file' | 'youtube' | 'spacebar'>('live');
  const [isRunning, setIsRunning] = useState(false);
  const [currentBPM, setCurrentBPM] = useState<number | null>(null);
  const [tapCount, setTapCount] = useState(0);
  const [lastTapTime, setLastTapTime] = useState<number | null>(null);
  const [showParameters, setShowParameters] = useState(false);
  
  // Parameter values state
  const [parameterValues, setParameterValues] = useState<BPMParameterValues>({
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

  // Time series data management
  const {
    addDataPoint,
    getViewportData,
    currentZoom,
    setZoom,
    panViewport,
    enableAutoScroll,
    clearData,
    getStatistics
  } = useTimeSeriesData();

  // Handle spacebar for tap tempo
  useEffect(() => {
    const handleKeyPress = (event: KeyboardEvent) => {
      if (inputSource === 'spacebar' && event.code === 'Space') {
        event.preventDefault();
        
        const now = Date.now();
        if (lastTapTime) {
          const interval = now - lastTapTime;
          if (interval > 200 && interval < 2000) { // Valid tempo range
            const bpm = 60000 / interval;
            setCurrentBPM(bpm);
            // Add to time series data with high confidence for manual taps
            addDataPoint(bpm, 0.95);
          }
        }
        setLastTapTime(now);
        setTapCount(prev => prev + 1);
      }
    };

    document.addEventListener('keydown', handleKeyPress);
    return () => {
      document.removeEventListener('keydown', handleKeyPress);
    };
  }, [inputSource, lastTapTime, addDataPoint]);

  // Simulate live audio for demo (using parameter values)
  useEffect(() => {
    let interval: NodeJS.Timeout;
    
    if (isRunning && inputSource === 'live') {
      let simulatedBPM = 120;
      const updateRate = parameterValues.rawBPM.updateRate;
      const sensitivity = parameterValues.rawBPM.sensitivity;
      const noiseThreshold = parameterValues.rawBPM.noiseThreshold;
      
      interval = setInterval(() => {
        const variation = (Math.random() - 0.5) * 4 * sensitivity;
        simulatedBPM = Math.max(60, Math.min(200, simulatedBPM + variation));
        setCurrentBPM(simulatedBPM);
        
        // Simulate confidence based on noise threshold
        const baseConfidence = 0.7 + Math.random() * 0.3;
        const confidence = Math.max(noiseThreshold, baseConfidence);
        
        addDataPoint(simulatedBPM, confidence);
      }, 1000 / updateRate);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isRunning, inputSource, parameterValues, addDataPoint]);

  const resetTapTempo = () => {
    setTapCount(0);
    setLastTapTime(null);
    setCurrentBPM(null);
    clearData();
  };

  // Get current viewport data for graphs
  const viewportData = getViewportData();
  const stats = getStatistics();

  // Calculate smoothed values for display
  const latestPoint = viewportData.points[viewportData.points.length - 1];
  const movingAvgBPM = latestPoint?.movingAverage;
  const exponentialSmoothingBPM = latestPoint?.exponentialSmoothing;
  const fiveSecAvgBPM = latestPoint?.fiveSecondAverage;

  return (
    <div 
      className="min-h-screen text-white"
      style={{
        background: 'linear-gradient(to bottom right, rgb(17, 24, 39), rgb(30, 58, 138), rgb(88, 28, 135))',
        minHeight: '100vh'
      }}
    >
      <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '1.5rem 1rem' }}>
        
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
          <div>
            <h1 style={{ fontSize: '1.875rem', fontWeight: 'bold', color: 'white', marginBottom: '0.5rem' }}>Professional BPM Analysis</h1>
            <p style={{ color: 'rgb(209, 213, 219)' }}>Real-time tempo detection with advanced smoothing algorithms</p>
          </div>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <BPMDataExporter data={viewportData} />
            <button
              onClick={() => setShowParameters(!showParameters)}
              style={{
                padding: '0.5rem 1rem',
                fontSize: '0.875rem',
                borderRadius: '0.5rem',
                border: '1px solid',
                transition: 'all 0.2s',
                backgroundColor: showParameters ? 'rgb(37, 99, 235)' : 'rgb(55, 65, 81)',
                color: showParameters ? 'white' : 'rgb(209, 213, 219)',
                borderColor: showParameters ? 'rgb(37, 99, 235)' : 'rgb(75, 85, 99)',
                cursor: 'pointer'
              }}
            >
              <svg style={{ width: '1rem', height: '1rem', display: 'inline-block', marginRight: '0.5rem' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 100 4m0-4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 100 4m0-4v2m0-6V4" />
              </svg>
              Parameters
            </button>
          </div>
        </div>

        {/* Input Source Tabs */}
        <div 
          className="rounded-lg p-4 mb-6"
          style={{
            backgroundColor: 'rgba(31, 41, 55, 0.5)',
            backdropFilter: 'blur(4px)',
            WebkitBackdropFilter: 'blur(4px)'
          }}
        >
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
            {[
              { key: 'live', label: '🎤 Live Audio', desc: 'Real-time microphone input' },
              { key: 'file', label: '📁 Audio File', desc: 'Upload audio file for analysis' },
              { key: 'youtube', label: '📺 YouTube', desc: 'Analyze YouTube video audio' },
              { key: 'spacebar', label: '⌨️ Tap Tempo', desc: 'Manual tempo tapping' }
            ].map(({ key, label, desc }) => (
              <button
                key={key}
                onClick={() => setInputSource(key as any)}
                style={{
                  flex: '1',
                  padding: '0.75rem 1rem',
                  borderRadius: '0.5rem',
                  border: '1px solid',
                  textAlign: 'left',
                  transition: 'all 0.2s',
                  cursor: 'pointer',
                  backgroundColor: inputSource === key ? 'rgb(37, 99, 235)' : 'rgba(55, 65, 81, 0.5)',
                  borderColor: inputSource === key ? 'rgb(59, 130, 246)' : 'rgb(75, 85, 99)',
                  color: inputSource === key ? 'white' : 'rgb(209, 213, 219)'
                }}
                onMouseEnter={(e) => {
                  if (inputSource !== key) {
                    e.currentTarget.style.backgroundColor = 'rgba(75, 85, 99, 0.5)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (inputSource !== key) {
                    e.currentTarget.style.backgroundColor = 'rgba(55, 65, 81, 0.5)';
                  }
                }}
              >
                <div className="font-medium text-sm">{label}</div>
                <div className="text-xs text-gray-400">{desc}</div>
              </button>
            ))}
          </div>

          {/* Input-specific controls */}
          {inputSource === 'live' && (
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-medium mb-1">Live Audio Detection</h3>
                <p className="text-sm text-gray-400">
                  {isRunning ? 'Processing audio input...' : 'Click Start to begin detection'}
                </p>
              </div>
              <button
                onClick={() => setIsRunning(!isRunning)}
                className={`px-6 py-2 rounded-lg font-medium transition-colors ${
                  isRunning
                    ? 'bg-red-600 hover:bg-red-700 text-white'
                    : 'bg-green-600 hover:bg-green-700 text-white'
                }`}
              >
                {isRunning ? 'Stop Detection' : 'Start Detection'}
              </button>
            </div>
          )}

          {inputSource === 'spacebar' && (
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-medium mb-1">Tap Tempo Mode</h3>
                <p className="text-sm text-gray-400">
                  Press spacebar to the beat. Taps: {tapCount}
                  {tapCount >= 2 && currentBPM && (
                    <span className="text-blue-400 ml-2">
                      Current: {currentBPM.toFixed(2)} BPM
                    </span>
                  )}
                </p>
              </div>
              <button
                onClick={resetTapTempo}
                className="px-4 py-2 bg-gray-600 hover:bg-gray-500 text-white rounded-lg font-medium transition-colors"
              >
                Reset
              </button>
            </div>
          )}

          {inputSource === 'file' && (
            <div className="border-2 border-dashed border-gray-600 rounded-lg p-8 text-center">
              <div className="text-4xl mb-2">📁</div>
              <h3 className="font-medium mb-1">Upload Audio File</h3>
              <p className="text-sm text-gray-400 mb-4">Supports MP3, WAV, M4A formats</p>
              <button className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg">
                Choose File
              </button>
            </div>
          )}

          {inputSource === 'youtube' && (
            <div>
              <h3 className="font-medium mb-2">YouTube URL Analysis</h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Paste YouTube URL here..."
                  className="flex-1 px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400"
                />
                <button className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-medium">
                  Analyze
                </button>
              </div>
            </div>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: '1.5rem' }}>
          {/* Main Content Area */}
          <div style={{ gridColumn: showParameters ? 'span 8' : 'span 12', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            
            {/* BPM Display */}
            <div 
              className="rounded-lg p-6"
              style={{
                backgroundColor: 'rgba(31, 41, 55, 0.5)',
                backdropFilter: 'blur(4px)',
                WebkitBackdropFilter: 'blur(4px)'
              }}
            >
              <div className="text-center">
                <div className="text-8xl font-bold text-white mb-2 font-mono">
                  {currentBPM ? currentBPM.toFixed(2) : '---.--'}
                </div>
                <div className="text-xl text-gray-300 mb-4">BPM</div>
                
                {/* Confidence and Stability Indicators */}
                {latestPoint && (
                  <div className="flex justify-center gap-8 text-sm">
                    <div className="text-center">
                      <div className="text-2xl font-mono text-yellow-400">
                        {(latestPoint.confidence * 100).toFixed(2)}%
                      </div>
                      <div className="text-gray-400">Confidence</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-mono text-purple-400">
                        {(latestPoint.tempoStability * 100).toFixed(2)}%
                      </div>
                      <div className="text-gray-400">Stability</div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Statistics Bar */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '0.75rem' }}>
              {[
                { label: 'Raw BPM', value: currentBPM?.toFixed(2) || '--', color: 'rgb(248, 113, 113)' },
                { label: 'Moving Avg', value: movingAvgBPM?.toFixed(2) || '--', color: 'rgb(96, 165, 250)' },
                { label: 'Exp Smooth', value: exponentialSmoothingBPM?.toFixed(2) || '--', color: 'rgb(251, 191, 36)' },
                { label: '5-Sec Avg', value: fiveSecAvgBPM?.toFixed(2) || '--', color: 'rgb(52, 211, 153)' },
                { label: 'Min/Max', value: stats.minBPM > 0 ? `${stats.minBPM.toFixed(0)}/${stats.maxBPM.toFixed(0)}` : '--', color: 'rgb(156, 163, 175)' },
                { label: 'Beat Count', value: stats.beatCount?.toString() || '--', color: 'rgb(251, 146, 60)' },
              ].map((stat, index) => (
                <div 
                  key={index} 
                  style={{
                    borderRadius: '0.5rem',
                    padding: '0.75rem',
                    textAlign: 'center',
                    backgroundColor: 'rgba(31, 41, 55, 0.3)',
                    backdropFilter: 'blur(2px)',
                    WebkitBackdropFilter: 'blur(2px)'
                  }}
                >
                  <div style={{ fontSize: '1.125rem', fontFamily: 'monospace', fontWeight: 'bold', color: stat.color }}>
                    {stat.value}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'rgb(156, 163, 175)' }}>{stat.label}</div>
                </div>
              ))}
            </div>

            {/* Interactive Time-Series Graphs */}
            <div 
              className="rounded-lg p-4"
              style={{
                backgroundColor: 'rgba(31, 41, 55, 0.5)',
                backdropFilter: 'blur(4px)',
                WebkitBackdropFilter: 'blur(4px)'
              }}
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-white">
                  BPM Time Series Analysis
                </h3>
                <div className="flex items-center gap-2 text-sm text-gray-400">
                  <span>{currentZoom} view</span>
                  <span>•</span>
                  <span>{viewportData.points.length} data points</span>
                </div>
              </div>
              
              <div className="h-80">
                <InteractiveGraphs
                  data={viewportData}
                  currentZoom={currentZoom}
                  onZoomChange={setZoom}
                  onPan={panViewport}
                  onAutoScroll={enableAutoScroll}
                  className="w-full h-full"
                />
              </div>
            </div>
          </div>

          {/* Parameter Controls Sidebar */}
          {showParameters && (
            <div className="col-span-4">
              <div 
                className="rounded-lg p-4 sticky top-6"
                style={{
                  backgroundColor: 'rgba(31, 41, 55, 0.5)',
                  backdropFilter: 'blur(4px)',
                  WebkitBackdropFilter: 'blur(4px)'
                }}
              >
                <BPMParameterControls
                  values={parameterValues}
                  onChange={setParameterValues}
                />
              </div>
            </div>
          )}
        </div>

        {/* Status Bar */}
        <div 
          className="mt-6 rounded-lg p-3 flex items-center justify-between text-sm"
          style={{
            backgroundColor: 'rgba(31, 41, 55, 0.3)',
            backdropFilter: 'blur(4px)',
            WebkitBackdropFilter: 'blur(4px)'
          }}
        >
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${
                isRunning || (inputSource === 'spacebar' && tapCount > 0)
                  ? 'bg-green-500 animate-pulse' 
                  : 'bg-gray-500'
              }`}></div>
              <span className="text-gray-300">
                {isRunning 
                  ? 'Active Detection' 
                  : inputSource === 'spacebar' && tapCount > 0
                  ? 'Tap Tempo Active'
                  : 'Standby'
                }
              </span>
            </div>
            
            {stats.avgBPM > 0 && (
              <div className="text-gray-400">
                Avg: {stats.avgBPM.toFixed(2)} BPM • 
                Conf: {stats.avgConfidence.toFixed(2)}% • 
                Stab: {stats.avgStability.toFixed(2)}%
              </div>
            )}
          </div>
          
          <div className="flex items-center gap-2 text-gray-400">
            <span>Professional BPM Analysis v1.0</span>
          </div>
        </div>
      </div>
    </div>
  );
}