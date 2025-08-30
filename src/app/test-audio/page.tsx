/**
 * Audio Pipeline Test Page
 * 
 * Test page for validating the complete audio input pipeline with
 * calibration system and latency measurements.
 */

'use client';

import React, { useState, useEffect } from 'react';
import { useAudioInput } from '../../hooks/useAudioInput';
import CalibrationUI from '../../components/audio/CalibrationUI';
import LevelMeter from '../../components/audio/LevelMeter';

export default function TestAudioPage() {
  const [testResults, setTestResults] = useState<string[]>([]);
  const [isTestingLatency, setIsTestingLatency] = useState(false);
  
  const audioInput = useAudioInput({
    autoInitialize: false, // Manual initialization for testing
    enableCalibration: true,
    config: {
      sampleRate: 48000,
      bufferSize: 128,
      latency: 0.01
    }
  });

  const addTestResult = (message: string) => {
    const timestamp = new Date().toLocaleTimeString();
    setTestResults(prev => [...prev, `[${timestamp}] ${message}`]);
  };

  // Test initialization
  const testInitialization = async () => {
    addTestResult('Starting initialization test...');
    
    try {
      const success = await audioInput.initialize();
      
      if (success) {
        addTestResult('✅ Audio input initialized successfully');
        addTestResult(`🎤 Found ${audioInput.devices.length} audio devices`);
        addTestResult(`🔊 Sample rate: ${audioInput.inputState.sampleRate}Hz`);
      } else {
        addTestResult(`❌ Initialization failed: ${audioInput.error}`);
      }
    } catch (error: any) {
      addTestResult(`❌ Initialization error: ${error.message}`);
    }
  };

  // Test audio input start/stop
  const testAudioInput = async () => {
    if (!audioInput.isInitialized) {
      addTestResult('❌ Initialize first before testing audio input');
      return;
    }

    addTestResult('Starting audio input test...');
    
    try {
      // Start audio input
      const startSuccess = await audioInput.start();
      
      if (startSuccess) {
        addTestResult('✅ Audio input started successfully');
        addTestResult(`🎯 Device: ${audioInput.inputState.deviceId || 'default'}`);
        addTestResult(`⚡ Estimated latency: ${audioInput.inputState.latency.toFixed(1)}ms`);
        
        // Wait for some audio levels
        setTimeout(() => {
          if (audioInput.levels) {
            const peakDb = 20 * Math.log10(Math.max(audioInput.levels.peak, 1e-10));
            const rmsDb = 20 * Math.log10(Math.max(audioInput.levels.rms, 1e-10));
            addTestResult(`📊 Audio levels - Peak: ${peakDb.toFixed(1)}dB, RMS: ${rmsDb.toFixed(1)}dB`);
          } else {
            addTestResult('⚠️ No audio levels detected yet');
          }
        }, 2000);
        
      } else {
        addTestResult(`❌ Failed to start audio input: ${audioInput.error}`);
      }
    } catch (error: any) {
      addTestResult(`❌ Audio input error: ${error.message}`);
    }
  };

  // Test gain control
  const testGainControl = () => {
    if (!audioInput.inputState.isActive) {
      addTestResult('❌ Start audio input first before testing gain');
      return;
    }

    addTestResult('Testing gain control...');
    
    // Test different gain levels
    const gains = [0.5, 1.0, 1.5, 1.0]; // Back to normal
    let index = 0;
    
    const testGain = () => {
      if (index < gains.length) {
        const gain = gains[index];
        audioInput.setGain(gain);
        addTestResult(`🎚️ Set gain to ${gain}x`);
        index++;
        setTimeout(testGain, 1000);
      } else {
        addTestResult('✅ Gain control test completed');
      }
    };
    
    testGain();
  };

  // Test noise gate
  const testNoiseGate = () => {
    if (!audioInput.inputState.isActive) {
      addTestResult('❌ Start audio input first before testing noise gate');
      return;
    }

    addTestResult('Testing noise gate...');
    
    // Test different thresholds
    const thresholds = [-60, -40, -20, -40]; // Back to normal
    let index = 0;
    
    const testThreshold = () => {
      if (index < thresholds.length) {
        const threshold = thresholds[index];
        audioInput.setNoiseGate({ enabled: true, threshold });
        addTestResult(`🚫 Set noise gate to ${threshold}dB`);
        index++;
        setTimeout(testThreshold, 1000);
      } else {
        addTestResult('✅ Noise gate test completed');
      }
    };
    
    testThreshold();
  };

  // Test quick calibration
  const testQuickCalibration = async () => {
    if (!audioInput.inputState.isActive) {
      addTestResult('❌ Start audio input first before calibration');
      return;
    }

    addTestResult('Testing quick calibration...');
    
    try {
      const success = await audioInput.quickCalibration();
      
      if (success) {
        addTestResult('✅ Quick calibration completed successfully');
        if (audioInput.calibrationProgress) {
          const { measurements, recommendations } = audioInput.calibrationProgress;
          addTestResult(`📈 Quality score: ${recommendations.qualityScore.toFixed(0)}%`);
          addTestResult(`🔊 Dynamic range: ${measurements.dynamicRange.toFixed(1)}dB`);
          addTestResult(`🎚️ Recommended gain: ${recommendations.gainAdjustment.toFixed(2)}x`);
        }
      } else {
        addTestResult(`❌ Quick calibration failed: ${audioInput.error}`);
      }
    } catch (error: any) {
      addTestResult(`❌ Calibration error: ${error.message}`);
    }
  };

  // Test latency measurement
  const testLatencyMeasurement = async () => {
    if (!audioInput.inputState.isActive) {
      addTestResult('❌ Start audio input first before latency test');
      return;
    }

    setIsTestingLatency(true);
    addTestResult('Starting latency measurement test...');
    addTestResult('🔊 Make some sound to trigger measurement...');
    
    // Simple latency test using timestamp differences
    const startTime = Date.now();
    let lastLevelTime = startTime;
    let peakDetected = false;
    
    const checkLatency = () => {
      if (audioInput.levels) {
        const currentTime = Date.now();
        const peakDb = 20 * Math.log10(Math.max(audioInput.levels.peak, 1e-10));
        
        // Detect significant audio peak
        if (peakDb > -20 && !peakDetected) {
          const responseTime = currentTime - lastLevelTime;
          addTestResult(`⚡ Peak detected! Response time: ${responseTime}ms`);
          addTestResult(`🎯 Estimated input latency: ${audioInput.inputState.latency.toFixed(1)}ms`);
          addTestResult(`📊 Total system latency: ~${(audioInput.inputState.latency + responseTime).toFixed(1)}ms`);
          peakDetected = true;
          
          // Check if we meet the <100ms requirement
          const totalLatency = audioInput.inputState.latency + responseTime;
          if (totalLatency < 100) {
            addTestResult('✅ Latency requirement met (<100ms)');
          } else {
            addTestResult('⚠️ Latency above 100ms target');
          }
          
          setIsTestingLatency(false);
          return;
        }
        
        lastLevelTime = currentTime;
      }
      
      // Continue checking for 10 seconds max
      if (Date.now() - startTime < 10000 && isTestingLatency) {
        setTimeout(checkLatency, 16); // ~60fps
      } else if (isTestingLatency) {
        addTestResult('⚠️ Latency test timeout - no significant audio detected');
        setIsTestingLatency(false);
      }
    };
    
    checkLatency();
  };

  // Run all tests
  const runAllTests = async () => {
    setTestResults([]);
    addTestResult('🚀 Starting comprehensive audio pipeline test...');
    
    await testInitialization();
    
    setTimeout(async () => {
      await testAudioInput();
      
      setTimeout(() => {
        testGainControl();
        
        setTimeout(() => {
          testNoiseGate();
          
          setTimeout(async () => {
            await testQuickCalibration();
            
            setTimeout(() => {
              testLatencyMeasurement();
            }, 2000);
          }, 3000);
        }, 5000);
      }, 3000);
    }, 2000);
  };

  // Clear test results
  const clearResults = () => {
    setTestResults([]);
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white p-6">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <div className="text-center">
          <h1 className="text-3xl font-bold mb-2">Audio Pipeline Test Suite</h1>
          <p className="text-gray-400">
            Testing audio input system with calibration and latency measurements
          </p>
        </div>

        {/* Status Overview */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className={`p-4 rounded-lg ${audioInput.isInitialized ? 'bg-green-900' : 'bg-red-900'}`}>
            <h3 className="font-semibold">Initialization</h3>
            <p className="text-sm">{audioInput.isInitialized ? 'Ready' : 'Not Ready'}</p>
          </div>
          
          <div className={`p-4 rounded-lg ${audioInput.inputState.isActive ? 'bg-green-900' : 'bg-gray-700'}`}>
            <h3 className="font-semibold">Audio Input</h3>
            <p className="text-sm">{audioInput.inputState.isActive ? 'Active' : 'Inactive'}</p>
          </div>
          
          <div className={`p-4 rounded-lg ${audioInput.levels ? 'bg-blue-900' : 'bg-gray-700'}`}>
            <h3 className="font-semibold">Audio Levels</h3>
            <p className="text-sm">{audioInput.levels ? 'Receiving' : 'No Signal'}</p>
          </div>
          
          <div className={`p-4 rounded-lg ${audioInput.inputState.latency < 100 ? 'bg-green-900' : 'bg-yellow-900'}`}>
            <h3 className="font-semibold">Latency</h3>
            <p className="text-sm">{audioInput.inputState.latency.toFixed(1)}ms</p>
          </div>
        </div>

        {/* Manual Test Controls */}
        <div className="bg-gray-800 rounded-lg p-6">
          <h2 className="text-xl font-semibold mb-4">Manual Tests</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <button
              onClick={testInitialization}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-md transition-colors"
            >
              Test Init
            </button>
            
            <button
              onClick={testAudioInput}
              disabled={!audioInput.isInitialized}
              className="px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-600 rounded-md transition-colors"
            >
              Test Audio
            </button>
            
            <button
              onClick={testGainControl}
              disabled={!audioInput.inputState.isActive}
              className="px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 rounded-md transition-colors"
            >
              Test Gain
            </button>
            
            <button
              onClick={testNoiseGate}
              disabled={!audioInput.inputState.isActive}
              className="px-4 py-2 bg-orange-600 hover:bg-orange-700 disabled:bg-gray-600 rounded-md transition-colors"
            >
              Test Noise Gate
            </button>
            
            <button
              onClick={testQuickCalibration}
              disabled={!audioInput.inputState.isActive}
              className="px-4 py-2 bg-yellow-600 hover:bg-yellow-700 disabled:bg-gray-600 rounded-md transition-colors"
            >
              Quick Calibration
            </button>
            
            <button
              onClick={testLatencyMeasurement}
              disabled={!audioInput.inputState.isActive || isTestingLatency}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 disabled:bg-gray-600 rounded-md transition-colors"
            >
              {isTestingLatency ? 'Testing...' : 'Test Latency'}
            </button>
            
            <button
              onClick={runAllTests}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 rounded-md transition-colors"
            >
              Run All Tests
            </button>
            
            <button
              onClick={clearResults}
              className="px-4 py-2 bg-gray-600 hover:bg-gray-700 rounded-md transition-colors"
            >
              Clear Results
            </button>
          </div>
        </div>

        {/* Level Meter Display */}
        {audioInput.inputState.isActive && (
          <div className="bg-gray-800 rounded-lg p-6">
            <h2 className="text-xl font-semibold mb-4">Real-time Audio Levels</h2>
            <LevelMeter
              levels={audioInput.levels}
              width={600}
              height={100}
              showPeakHold={true}
              showRMS={true}
              showNumbers={true}
              className="mx-auto"
            />
          </div>
        )}

        {/* Full Calibration UI */}
        {audioInput.isInitialized && (
          <CalibrationUI
            audioManager={audioInput as any} // Type compatibility
            calibrationManager={audioInput as any} // Type compatibility  
            onCalibrationComplete={(profile) => {
              addTestResult(`✅ Calibration profile saved: ${profile.name}`);
            }}
            onProfileSelected={(profile) => {
              addTestResult(`📋 Profile loaded: ${profile.name}`);
            }}
          />
        )}

        {/* Test Results */}
        <div className="bg-gray-800 rounded-lg p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold">Test Results</h2>
            <span className="text-sm text-gray-400">
              {testResults.length} entries
            </span>
          </div>
          
          <div className="bg-black rounded-md p-4 max-h-96 overflow-y-auto">
            {testResults.length > 0 ? (
              <div className="space-y-1 font-mono text-sm">
                {testResults.map((result, index) => (
                  <div key={index} className="text-green-400">
                    {result}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-gray-500 text-center py-8">
                No test results yet. Click "Run All Tests" to start.
              </div>
            )}
          </div>
        </div>

        {/* Error Display */}
        {audioInput.error && (
          <div className="bg-red-900 border border-red-600 rounded-lg p-4">
            <h3 className="font-semibold text-red-200 mb-2">Error</h3>
            <p className="text-red-100">{audioInput.error}</p>
            <button
              onClick={audioInput.clearError}
              className="mt-2 px-3 py-1 bg-red-700 hover:bg-red-600 text-white rounded text-sm"
            >
              Clear Error
            </button>
          </div>
        )}
      </div>
    </div>
  );
}