/**
 * Tempo Detection Page
 * 
 * Main page for high-precision BPM detection with professional-grade display.
 * Integrates AudioWorkletManager with smooth BPM display components.
 * 
 * Features:
 * - Real-time BPM detection with 2-decimal precision
 * - Multiple display modes (Live, Target, Range)
 * - High contrast themes for stage visibility
 * - Confidence indicators and stability metrics
 * - Fullscreen mode for performance use
 * - Mobile-optimized responsive design
 */

'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createAudioWorkletManager } from '../../lib/audio/AudioWorkletManager';
import { useBPMSmoothing } from '../../hooks/useBPMSmoothing';
import PrecisionBPMDisplay, { CompactBPMDisplay } from '../../components/display/PrecisionBPMDisplay';
import ConfidenceIndicator from '../../components/display/ConfidenceIndicator';
import TempoModeSelector from '../../components/display/TempoModeSelector';
import TapTempo from '../../components/controls/TapTempo';
import type { TempoData, AudioMetrics } from '../../lib/audio/AudioWorkletManager';
import type { TempoModeConfig } from '../../components/display/TempoModeSelector';

// Import the display themes CSS
import '../../styles/display-themes.css';

type Theme = 'light' | 'dark' | 'stage' | 'neon' | 'contrast';
type DisplaySize = 'small' | 'medium' | 'large' | 'xl';

interface AppState {
  isInitialized: boolean;
  isRunning: boolean;
  isFullscreen: boolean;
  error: string | null;
  metrics: AudioMetrics | null;
}

export default function TempoPage() {
  // Audio management
  const audioManagerRef = useRef(createAudioWorkletManager({
    sensitivity: 0.3,
    stabilityFactor: 0.5,
    bufferSize: 2048,
    sampleRate: 48000,
    latencyHint: 'interactive'
  }));

  // BPM smoothing
  const bpmSmoothing = useBPMSmoothing({
    windowSize: 8,
    maxJumpThreshold: 10,
    minConfidence: 0.3,
    confidenceWeight: 0.7,
    minSamples: 3
  });

  // App state
  const [appState, setAppState] = useState<AppState>({
    isInitialized: false,
    isRunning: false,
    isFullscreen: false,
    error: null,
    metrics: null
  });

  // Display configuration
  const [theme, setTheme] = useState<Theme>('dark');
  const [displaySize, setDisplaySize] = useState<DisplaySize>('large');
  const [showConfidence, setShowConfidence] = useState(true);
  const [showTrend, setShowTrend] = useState(true);
  const [showRaw, setShowRaw] = useState(false);

  // Tempo mode configuration
  const [modeConfig, setModeConfig] = useState<TempoModeConfig>({
    mode: 'live',
    targetBPM: 120,
    tolerance: 5,
    rangeMin: 100,
    rangeMax: 140
  });

  // Settings panel visibility
  const [showSettings, setShowSettings] = useState(false);

  // Handle tap tempo BPM change
  const handleTapTempoBPM = useCallback((bpm: number) => {
    setModeConfig(prev => ({
      ...prev,
      mode: 'target',
      targetBPM: Math.round(bpm),
      tolerance: prev.tolerance || 5
    }));
  }, []);

  // Initialize audio system
  const initializeAudio = useCallback(async () => {
    try {
      setAppState(prev => ({ ...prev, error: null }));
      
      await audioManagerRef.current.initialize();
      
      setAppState(prev => ({ 
        ...prev, 
        isInitialized: true 
      }));
      
    } catch (error) {
      console.error('Failed to initialize audio:', error);
      setAppState(prev => ({ 
        ...prev, 
        error: `Failed to initialize audio: ${error}`,
        isInitialized: false
      }));
    }
  }, []);

  // Start audio processing
  const startAudio = useCallback(async () => {
    if (!appState.isInitialized) {
      await initializeAudio();
    }

    try {
      setAppState(prev => ({ ...prev, error: null }));
      bpmSmoothing.reset();

      await audioManagerRef.current.start(
        // Tempo callback
        (tempoData: TempoData) => {
          bpmSmoothing.updateBPM(tempoData);
        },
        // Onset callback
        (onsetData) => {
          // Could be used for additional tempo analysis
          console.log('Onset detected:', onsetData);
        },
        // Error callback
        (error: Error) => {
          console.error('Audio processing error:', error);
          setAppState(prev => ({ 
            ...prev, 
            error: `Audio error: ${error.message}`,
            isRunning: false
          }));
        },
        // Metrics callback
        (metrics: AudioMetrics) => {
          setAppState(prev => ({ ...prev, metrics }));
        }
      );

      setAppState(prev => ({ 
        ...prev, 
        isRunning: true 
      }));

    } catch (error) {
      console.error('Failed to start audio processing:', error);
      setAppState(prev => ({ 
        ...prev, 
        error: `Failed to start audio: ${error}`,
        isRunning: false
      }));
    }
  }, [appState.isInitialized, initializeAudio, bpmSmoothing]);

  // Stop audio processing
  const stopAudio = useCallback(async () => {
    try {
      await audioManagerRef.current.stop();
      setAppState(prev => ({ 
        ...prev, 
        isRunning: false,
        metrics: null
      }));
    } catch (error) {
      console.error('Failed to stop audio:', error);
      setAppState(prev => ({ 
        ...prev, 
        error: `Failed to stop audio: ${error}`
      }));
    }
  }, []);

  // Toggle fullscreen
  const toggleFullscreen = useCallback(async () => {
    if (!document.fullscreenElement) {
      try {
        await document.documentElement.requestFullscreen();
        setAppState(prev => ({ ...prev, isFullscreen: true }));
      } catch (error) {
        console.error('Failed to enter fullscreen:', error);
      }
    } else {
      try {
        await document.exitFullscreen();
        setAppState(prev => ({ ...prev, isFullscreen: false }));
      } catch (error) {
        console.error('Failed to exit fullscreen:', error);
      }
    }
  }, []);

  // Handle fullscreen change events
  useEffect(() => {
    const handleFullscreenChange = () => {
      setAppState(prev => ({ 
        ...prev, 
        isFullscreen: !!document.fullscreenElement 
      }));
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      audioManagerRef.current.stop().catch(console.error);
    };
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyPress = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) return;

      switch (event.key.toLowerCase()) {
        case ' ':
          // Only handle spacebar for start/stop if not in target mode or settings are closed
          // TapTempo component handles spacebar when in target mode and settings are open
          if (modeConfig.mode !== 'target' || !showSettings) {
            event.preventDefault();
            if (appState.isRunning) {
              stopAudio();
            } else {
              startAudio();
            }
          }
          break;
        case 'f':
          event.preventDefault();
          toggleFullscreen();
          break;
        case 's':
          event.preventDefault();
          setShowSettings(prev => !prev);
          break;
        case '1':
          setTheme('dark');
          break;
        case '2':
          setTheme('light');
          break;
        case '3':
          setTheme('stage');
          break;
        case '4':
          setTheme('neon');
          break;
        case '5':
          setTheme('contrast');
          break;
      }
    };

    document.addEventListener('keydown', handleKeyPress);
    return () => {
      document.removeEventListener('keydown', handleKeyPress);
    };
  }, [appState.isRunning, startAudio, stopAudio, toggleFullscreen, modeConfig.mode, showSettings]);

  // Theme class
  const themeClass = `bpm-theme-${theme}`;

  return (
    <div className={`min-h-screen transition-all duration-300 ${themeClass}`}>
      {/* Main Display */}
      <div className="relative">
        <PrecisionBPMDisplay
          data={bpmSmoothing.data}
          modeConfig={modeConfig}
          size={displaySize}
          theme={theme}
          showConfidence={showConfidence}
          showTrend={showTrend}
          showRaw={showRaw}
          fullscreen={appState.isFullscreen}
          className={appState.isFullscreen ? '' : 'min-h-screen'}
        />

        {/* Control Panel - Hidden in fullscreen */}
        {!appState.isFullscreen && (
          <div className="absolute top-4 left-4 right-4 z-10">
            <div className="flex flex-wrap items-center justify-between gap-4">
              {/* Left controls */}
              <div className="flex items-center gap-3">
                {/* Start/Stop button */}
                <button
                  onClick={appState.isRunning ? stopAudio : startAudio}
                  disabled={appState.isRunning && !appState.isInitialized}
                  className={`
                    px-6 py-3 rounded-lg font-semibold transition-all duration-200
                    ${appState.isRunning 
                      ? 'bg-red-600 hover:bg-red-700 text-white' 
                      : 'bg-green-600 hover:bg-green-700 text-white'
                    }
                    disabled:opacity-50 disabled:cursor-not-allowed
                    focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500
                  `}
                  aria-label={appState.isRunning ? 'Stop tempo detection' : 'Start tempo detection'}
                >
                  {appState.isRunning ? '⏹ Stop' : '▶ Start'}
                </button>

                {/* Status indicator */}
                <div className={`
                  px-3 py-2 rounded-lg text-sm font-medium
                  ${appState.isRunning 
                    ? 'bg-green-600/20 text-green-400 border border-green-600/30' 
                    : 'bg-gray-600/20 text-gray-400 border border-gray-600/30'
                  }
                `}>
                  {appState.isRunning ? 'Detecting' : 'Stopped'}
                </div>
              </div>

              {/* Right controls */}
              <div className="flex items-center gap-3">
                {/* Settings toggle */}
                <button
                  onClick={() => setShowSettings(prev => !prev)}
                  className="p-2 rounded-lg bg-gray-600/20 hover:bg-gray-600/30 transition-colors"
                  aria-label="Toggle settings"
                >
                  ⚙️
                </button>

                {/* Fullscreen toggle */}
                <button
                  onClick={toggleFullscreen}
                  className="p-2 rounded-lg bg-gray-600/20 hover:bg-gray-600/30 transition-colors"
                  aria-label="Toggle fullscreen"
                >
                  {appState.isFullscreen ? '🗗' : '🗖'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Compact display for fullscreen mode */}
        {appState.isFullscreen && (
          <div className="absolute bottom-4 right-4 z-10">
            <div className="flex items-center gap-4">
              <CompactBPMDisplay
                data={bpmSmoothing.data}
                modeConfig={modeConfig}
                theme={theme}
                className="bg-black/50 backdrop-blur"
              />
              <button
                onClick={toggleFullscreen}
                className="p-2 rounded-lg bg-black/50 hover:bg-black/70 backdrop-blur text-white transition-colors"
                aria-label="Exit fullscreen"
              >
                🗗
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Settings Panel */}
      {showSettings && !appState.isFullscreen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-gray-800 rounded-lg p-6 max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-white">Settings</h2>
              <button
                onClick={() => setShowSettings(false)}
                className="text-gray-400 hover:text-white text-xl"
                aria-label="Close settings"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Display Settings */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-white">Display</h3>
                
                {/* Theme selector */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Theme
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['dark', 'light', 'stage', 'neon', 'contrast'] as Theme[]).map((t) => (
                      <button
                        key={t}
                        onClick={() => setTheme(t)}
                        className={`
                          px-3 py-2 rounded-lg text-sm font-medium transition-colors
                          ${theme === t
                            ? 'bg-blue-600 text-white'
                            : 'bg-gray-600 text-gray-300 hover:bg-gray-500'
                          }
                        `}
                      >
                        {t.charAt(0).toUpperCase() + t.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Size selector */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Display Size
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['small', 'medium', 'large', 'xl'] as DisplaySize[]).map((size) => (
                      <button
                        key={size}
                        onClick={() => setDisplaySize(size)}
                        className={`
                          px-3 py-2 rounded-lg text-sm font-medium transition-colors
                          ${displaySize === size
                            ? 'bg-blue-600 text-white'
                            : 'bg-gray-600 text-gray-300 hover:bg-gray-500'
                          }
                        `}
                      >
                        {size.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Display options */}
                <div className="space-y-3">
                  <label className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      checked={showConfidence}
                      onChange={(e) => setShowConfidence(e.target.checked)}
                      className="form-checkbox h-4 w-4 text-blue-600"
                    />
                    <span className="text-sm text-gray-300">Show confidence indicator</span>
                  </label>
                  
                  <label className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      checked={showTrend}
                      onChange={(e) => setShowTrend(e.target.checked)}
                      className="form-checkbox h-4 w-4 text-blue-600"
                    />
                    <span className="text-sm text-gray-300">Show trend indicators</span>
                  </label>
                  
                  <label className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      checked={showRaw}
                      onChange={(e) => setShowRaw(e.target.checked)}
                      className="form-checkbox h-4 w-4 text-blue-600"
                    />
                    <span className="text-sm text-gray-300">Show raw BPM (debug)</span>
                  </label>
                </div>
              </div>

              {/* Tempo Mode Settings */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-white">Detection Mode</h3>
                <TempoModeSelector
                  config={modeConfig}
                  onConfigChange={setModeConfig}
                  compact={true}
                />

                {/* Tap Tempo for Target Mode */}
                {modeConfig.mode === 'target' && (
                  <div className="bg-gray-700 rounded-lg p-4">
                    <h4 className="text-md font-medium text-white mb-3">Tap Tempo</h4>
                    <p className="text-sm text-gray-300 mb-4">
                      Tap the button or use spacebar to set the target BPM
                    </p>
                    <TapTempo
                      onBPMChange={handleTapTempoBPM}
                      targetBPM={modeConfig.targetBPM}
                      size="medium"
                      theme={theme}
                      showDetails={true}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* System Information */}
            {appState.metrics && (
              <div className="mt-6 pt-6 border-t border-gray-700">
                <h3 className="text-lg font-semibold text-white mb-3">System Info</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <div className="text-gray-400">Latency</div>
                    <div className="text-white font-mono">{appState.metrics.latency.toFixed(1)}ms</div>
                  </div>
                  <div>
                    <div className="text-gray-400">Sample Rate</div>
                    <div className="text-white font-mono">{appState.metrics.sampleRate}Hz</div>
                  </div>
                  <div>
                    <div className="text-gray-400">Buffer Size</div>
                    <div className="text-white font-mono">{appState.metrics.bufferSize}</div>
                  </div>
                  <div>
                    <div className="text-gray-400">Processor</div>
                    <div className="text-white font-mono">{appState.metrics.isWorklet ? 'AudioWorklet' : 'ScriptProcessor'}</div>
                  </div>
                </div>
              </div>
            )}

            {/* Keyboard shortcuts */}
            <div className="mt-6 pt-6 border-t border-gray-700">
              <h3 className="text-lg font-semibold text-white mb-3">Keyboard Shortcuts</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm text-gray-300">
                <div><kbd className="bg-gray-700 px-1 rounded">Space</kbd> Start/Stop detection{modeConfig.mode === 'target' ? ' / Tap tempo' : ''}</div>
                <div><kbd className="bg-gray-700 px-1 rounded">F</kbd> Toggle fullscreen</div>
                <div><kbd className="bg-gray-700 px-1 rounded">S</kbd> Toggle settings</div>
                <div><kbd className="bg-gray-700 px-1 rounded">1-5</kbd> Switch themes</div>
                {modeConfig.mode === 'target' && (
                  <>
                    <div><kbd className="bg-gray-700 px-1 rounded">Enter</kbd> Tap tempo</div>
                    <div><kbd className="bg-gray-700 px-1 rounded">Esc</kbd> Reset tap tempo</div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Error Display */}
      {appState.error && (
        <div className="fixed bottom-4 right-4 z-40 max-w-md p-4 bg-red-900 border border-red-600 rounded-lg">
          <div className="flex items-start justify-between">
            <div>
              <h4 className="font-semibold text-red-200">Error</h4>
              <p className="text-red-100 text-sm mt-1">{appState.error}</p>
            </div>
            <button
              onClick={() => setAppState(prev => ({ ...prev, error: null }))}
              className="text-red-300 hover:text-red-100 ml-4"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
}