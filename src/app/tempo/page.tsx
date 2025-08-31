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
      style={{
        background: 'linear-gradient(to bottom right, rgb(17, 24, 39), rgb(30, 58, 138), rgb(88, 28, 135))',
        minHeight: '100vh',
        color: 'white'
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
          style={{
            backgroundColor: 'rgba(31, 41, 55, 0.5)',
            backdropFilter: 'blur(4px)',
            WebkitBackdropFilter: 'blur(4px)',
            borderRadius: '0.5rem',
            padding: '1rem',
            marginBottom: '1.5rem'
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
                <div style={{ fontWeight: '500', fontSize: '0.875rem' }}>{label}</div>
                <div style={{ fontSize: '0.75rem', color: 'rgb(156, 163, 175)' }}>{desc}</div>
              </button>
            ))}
          </div>

          {/* Input-specific controls */}
          {inputSource === 'live' && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <h3 style={{ fontWeight: '500', marginBottom: '0.25rem', color: 'white' }}>Live Audio Detection</h3>
                <p style={{ fontSize: '0.875rem', color: 'rgb(156, 163, 175)' }}>
                  {isRunning ? 'Processing audio input...' : 'Click Start to begin detection'}
                </p>
              </div>
              <button
                onClick={() => setIsRunning(!isRunning)}
                style={{
                  padding: '0.5rem 1.5rem',
                  borderRadius: '0.5rem',
                  fontWeight: '500',
                  transition: 'all 0.2s',
                  cursor: 'pointer',
                  border: 'none',
                  backgroundColor: isRunning ? 'rgb(220, 38, 38)' : 'rgb(22, 163, 74)',
                  color: 'white'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = isRunning ? 'rgb(185, 28, 28)' : 'rgb(21, 128, 61)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = isRunning ? 'rgb(220, 38, 38)' : 'rgb(22, 163, 74)';
                }}
              >
                {isRunning ? 'Stop Detection' : 'Start Detection'}
              </button>
            </div>
          )}

          {inputSource === 'spacebar' && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <h3 style={{ fontWeight: '500', marginBottom: '0.25rem', color: 'white' }}>Tap Tempo Mode</h3>
                <p style={{ fontSize: '0.875rem', color: 'rgb(156, 163, 175)' }}>
                  Press spacebar to the beat. Taps: {tapCount}
                  {tapCount >= 2 && currentBPM && (
                    <span style={{ color: 'rgb(96, 165, 250)', marginLeft: '0.5rem' }}>
                      Current: {currentBPM.toFixed(2)} BPM
                    </span>
                  )}
                </p>
              </div>
              <button
                onClick={resetTapTempo}
                style={{
                  padding: '0.5rem 1rem',
                  backgroundColor: 'rgb(75, 85, 99)',
                  color: 'white',
                  borderRadius: '0.5rem',
                  fontWeight: '500',
                  transition: 'all 0.2s',
                  cursor: 'pointer',
                  border: 'none'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = 'rgb(107, 114, 128)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'rgb(75, 85, 99)';
                }}
              >
                Reset
              </button>
            </div>
          )}

          {inputSource === 'file' && (
            <div style={{ 
              border: '2px dashed rgb(75, 85, 99)', 
              borderRadius: '0.5rem', 
              padding: '2rem', 
              textAlign: 'center' 
            }}>
              <div style={{ fontSize: '2.25rem', marginBottom: '0.5rem' }}>📁</div>
              <h3 style={{ fontWeight: '500', marginBottom: '0.25rem', color: 'white' }}>Upload Audio File</h3>
              <p style={{ fontSize: '0.875rem', color: 'rgb(156, 163, 175)', marginBottom: '1rem' }}>Supports MP3, WAV, M4A formats</p>
              <button style={{
                padding: '0.5rem 1rem',
                backgroundColor: 'rgb(37, 99, 235)',
                color: 'white',
                borderRadius: '0.5rem',
                cursor: 'pointer',
                border: 'none',
                transition: 'all 0.2s'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = 'rgb(29, 78, 216)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'rgb(37, 99, 235)';
              }}>
                Choose File
              </button>
            </div>
          )}

          {inputSource === 'youtube' && (
            <div>
              <h3 style={{ fontWeight: '500', marginBottom: '0.5rem', color: 'white' }}>YouTube URL Analysis</h3>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <input
                  type="text"
                  placeholder="Paste YouTube URL here..."
                  style={{
                    flex: '1',
                    padding: '0.5rem 0.75rem',
                    backgroundColor: 'rgb(55, 65, 81)',
                    border: '1px solid rgb(75, 85, 99)',
                    borderRadius: '0.5rem',
                    color: 'white',
                    outline: 'none'
                  }}
                />
                <button style={{
                  padding: '0.5rem 1rem',
                  backgroundColor: 'rgb(220, 38, 38)',
                  color: 'white',
                  borderRadius: '0.5rem',
                  fontWeight: '500',
                  cursor: 'pointer',
                  border: 'none',
                  transition: 'all 0.2s'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = 'rgb(185, 28, 28)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'rgb(220, 38, 38)';
                }}>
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
              style={{
                backgroundColor: 'rgba(31, 41, 55, 0.5)',
                backdropFilter: 'blur(4px)',
                WebkitBackdropFilter: 'blur(4px)',
                borderRadius: '0.5rem',
                padding: '1.5rem'
              }}
            >
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '6rem', fontWeight: 'bold', color: 'white', marginBottom: '0.5rem', fontFamily: 'monospace' }}>
                  {currentBPM ? currentBPM.toFixed(2) : '---.--'}
                </div>
                <div style={{ fontSize: '1.25rem', color: 'rgb(209, 213, 219)', marginBottom: '1rem' }}>BPM</div>
                
                {/* Confidence and Stability Indicators */}
                {latestPoint && (
                  <div style={{ display: 'flex', justifyContent: 'center', gap: '2rem', fontSize: '0.875rem' }}>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: '1.5rem', fontFamily: 'monospace', color: 'rgb(251, 191, 36)' }}>
                        {(latestPoint.confidence * 100).toFixed(2)}%
                      </div>
                      <div style={{ color: 'rgb(156, 163, 175)' }}>Confidence</div>
                    </div>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: '1.5rem', fontFamily: 'monospace', color: 'rgb(196, 181, 253)' }}>
                        {(latestPoint.tempoStability * 100).toFixed(2)}%
                      </div>
                      <div style={{ color: 'rgb(156, 163, 175)' }}>Stability</div>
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
              style={{
                backgroundColor: 'rgba(31, 41, 55, 0.5)',
                backdropFilter: 'blur(4px)',
                WebkitBackdropFilter: 'blur(4px)',
                borderRadius: '0.5rem',
                padding: '1rem'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
                <h3 style={{ fontSize: '1.125rem', fontWeight: '600', color: 'white' }}>
                  BPM Time Series Analysis
                </h3>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', color: 'rgb(156, 163, 175)' }}>
                  <span>{currentZoom} view</span>
                  <span>•</span>
                  <span>{viewportData.points.length} data points</span>
                </div>
              </div>
              
              <div style={{ height: '20rem' }}>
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
            <div style={{ gridColumn: 'span 4' }}>
              <div 
                style={{
                  backgroundColor: 'rgba(31, 41, 55, 0.5)',
                  backdropFilter: 'blur(4px)',
                  WebkitBackdropFilter: 'blur(4px)',
                  borderRadius: '0.5rem',
                  padding: '1rem',
                  position: 'sticky',
                  top: '1.5rem',
                  maxHeight: '600px',
                  overflowY: 'auto'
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
          style={{
            backgroundColor: 'rgba(31, 41, 55, 0.3)',
            backdropFilter: 'blur(4px)',
            WebkitBackdropFilter: 'blur(4px)',
            marginTop: '1.5rem',
            borderRadius: '0.5rem',
            padding: '0.75rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '0.875rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <div style={{
                width: '0.5rem',
                height: '0.5rem',
                borderRadius: '50%',
                backgroundColor: isRunning || (inputSource === 'spacebar' && tapCount > 0) ? 'rgb(34, 197, 94)' : 'rgb(107, 114, 128)',
                animation: (isRunning || (inputSource === 'spacebar' && tapCount > 0)) ? 'pulse 2s infinite' : 'none'
              }}></div>
              <span style={{ color: 'rgb(209, 213, 219)' }}>
                {isRunning 
                  ? 'Active Detection' 
                  : inputSource === 'spacebar' && tapCount > 0
                  ? 'Tap Tempo Active'
                  : 'Standby'
                }
              </span>
            </div>
            
            {stats.avgBPM > 0 && (
              <div style={{ color: 'rgb(156, 163, 175)' }}>
                Avg: {stats.avgBPM.toFixed(2)} BPM • 
                Conf: {stats.avgConfidence.toFixed(2)}% • 
                Stab: {stats.avgStability.toFixed(2)}%
              </div>
            )}
          </div>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'rgb(156, 163, 175)' }}>
            <span>Professional BPM Analysis v1.0</span>
          </div>
        </div>
      </div>
    </div>
  );
}