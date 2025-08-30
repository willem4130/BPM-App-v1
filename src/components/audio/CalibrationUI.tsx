/**
 * Calibration UI Component
 * 
 * Interactive calibration interface with visual feedback, progress indicators,
 * profile management, and real-time audio level monitoring for optimal setup.
 */

'use client';

import React, { useState, useEffect, useCallback } from 'react';
import LevelMeter from './LevelMeter';
import type { 
  CalibrationManager,
  CalibrationProgress,
  CalibrationProfile,
  CalibrationSettings
} from '../../lib/audio/Calibration';
import type { AudioInputManager, AudioLevelData, AudioDevice } from '../../lib/audio/AudioInputManager';

export interface CalibrationUIProps {
  /** Audio input manager instance */
  audioManager: AudioInputManager;
  /** Calibration manager instance */
  calibrationManager: CalibrationManager;
  /** Called when calibration completes */
  onCalibrationComplete?: (profile: CalibrationProfile) => void;
  /** Called when profile is selected */
  onProfileSelected?: (profile: CalibrationProfile) => void;
  /** Custom CSS classes */
  className?: string;
}

interface UIState {
  currentLevels: AudioLevelData | null;
  isCalibrating: boolean;
  calibrationProgress: CalibrationProgress;
  profiles: CalibrationProfile[];
  selectedProfile: CalibrationProfile | null;
  availableDevices: AudioDevice[];
  selectedDevice: string | null;
  showAdvanced: boolean;
  settings: CalibrationSettings;
}

export const CalibrationUI: React.FC<CalibrationUIProps> = ({
  audioManager,
  calibrationManager,
  onCalibrationComplete,
  onProfileSelected,
  className = ''
}) => {
  const [state, setState] = useState<UIState>({
    currentLevels: null,
    isCalibrating: false,
    calibrationProgress: calibrationManager.getProgress(),
    profiles: calibrationManager.getProfiles(),
    selectedProfile: calibrationManager.getCurrentProfile(),
    availableDevices: audioManager.getDevices(),
    selectedDevice: audioManager.getState().deviceId,
    showAdvanced: false,
    settings: calibrationManager.getSettings()
  });

  const [profileName, setProfileName] = useState('');
  const [gain, setGain] = useState(1.0);
  const [noiseGateThreshold, setNoiseGateThreshold] = useState(-40);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);

  // Set up event listeners
  useEffect(() => {
    const handleAudioInput = (event: Event) => {
      const customEvent = event as CustomEvent;
      if (customEvent.detail.type === 'level-update') {
        setState(prev => ({ ...prev, currentLevels: customEvent.detail.data }));
      } else if (customEvent.detail.type === 'state-change') {
        setState(prev => ({
          ...prev,
          selectedDevice: customEvent.detail.data.deviceId,
          availableDevices: audioManager.getDevices()
        }));
      }
    };

    const handleCalibration = (event: Event) => {
      const customEvent = event as CustomEvent;
      const { type, data } = customEvent.detail;

      switch (type) {
        case 'progress-update':
          setState(prev => ({ ...prev, calibrationProgress: data }));
          break;

        case 'phase-change':
          setState(prev => ({
            ...prev,
            isCalibrating: data !== 'idle',
            calibrationProgress: { ...prev.calibrationProgress, phase: data }
          }));
          break;

        case 'calibration-complete':
          setState(prev => ({ ...prev, isCalibrating: false }));
          break;

        case 'profile-saved':
          setState(prev => ({
            ...prev,
            profiles: calibrationManager.getProfiles(),
            selectedProfile: data
          }));
          onCalibrationComplete?.(data);
          break;

        case 'profile-loaded':
          setState(prev => ({ ...prev, selectedProfile: data }));
          onProfileSelected?.(data);
          break;
      }
    };

    audioManager.addEventListener('audioinput', handleAudioInput);
    calibrationManager.addEventListener('calibration', handleCalibration);

    return () => {
      audioManager.removeEventListener('audioinput', handleAudioInput);
      calibrationManager.removeEventListener('calibration', handleCalibration);
    };
  }, [audioManager, calibrationManager, onCalibrationComplete, onProfileSelected]);

  // Update controls when audio settings change
  useEffect(() => {
    const config = audioManager.getConfig();
    setGain(config.gain);
    setNoiseGateThreshold(config.noiseGate.threshold);
  }, [audioManager]);

  const handleStartCalibration = useCallback(async () => {
    try {
      await calibrationManager.startCalibration(state.selectedDevice || undefined);
    } catch (error) {
      console.error('Calibration start failed:', error);
    }
  }, [calibrationManager, state.selectedDevice]);

  const handleQuickCalibration = useCallback(async () => {
    try {
      await calibrationManager.quickCalibration();
    } catch (error) {
      console.error('Quick calibration failed:', error);
    }
  }, [calibrationManager]);

  const handleStopCalibration = useCallback(() => {
    calibrationManager.stopCalibration();
  }, [calibrationManager]);

  const handleSaveProfile = useCallback(() => {
    if (!profileName.trim()) return;
    
    calibrationManager.saveProfile(profileName.trim());
    setProfileName('');
  }, [calibrationManager, profileName]);

  const handleLoadProfile = useCallback((profileId: string) => {
    calibrationManager.loadProfile(profileId);
  }, [calibrationManager]);

  const handleDeleteProfile = useCallback((profileId: string) => {
    calibrationManager.deleteProfile(profileId);
    setState(prev => ({
      ...prev,
      profiles: calibrationManager.getProfiles(),
      selectedProfile: prev.selectedProfile?.id === profileId ? null : prev.selectedProfile
    }));
    setShowDeleteConfirm(null);
  }, [calibrationManager]);

  const handleDeviceChange = useCallback(async (deviceId: string) => {
    try {
      await audioManager.startInput(deviceId);
      setState(prev => ({ ...prev, selectedDevice: deviceId }));
    } catch (error) {
      console.error('Device change failed:', error);
    }
  }, [audioManager]);

  const handleGainChange = useCallback((newGain: number) => {
    setGain(newGain);
    audioManager.setGain(newGain);
  }, [audioManager]);

  const handleNoiseGateChange = useCallback((threshold: number) => {
    setNoiseGateThreshold(threshold);
    audioManager.setNoiseGate({ threshold, enabled: true });
  }, [audioManager]);

  const getQualityScoreColor = (score: number): string => {
    if (score >= 80) return 'text-green-400';
    if (score >= 60) return 'text-yellow-400';
    return 'text-red-400';
  };

  const formatTimestamp = (timestamp: number): string => {
    return new Date(timestamp).toLocaleDateString();
  };

  return (
    <div className={`calibration-ui bg-gray-800 rounded-lg p-6 space-y-6 ${className}`}>
      {/* Header */}
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-semibold text-white">Audio Calibration</h2>
        <div className="flex gap-2">
          <button
            onClick={() => setState(prev => ({ ...prev, showAdvanced: !prev.showAdvanced }))}
            className="px-3 py-1 text-sm bg-gray-700 hover:bg-gray-600 text-white rounded"
          >
            {state.showAdvanced ? 'Simple' : 'Advanced'}
          </button>
        </div>
      </div>

      {/* Device Selection */}
      <div className="space-y-2">
        <label className="block text-sm font-medium text-gray-300">
          Audio Input Device
        </label>
        <select
          value={state.selectedDevice || ''}
          onChange={(e) => handleDeviceChange(e.target.value)}
          className="w-full px-3 py-2 bg-gray-700 border border-gray-600 text-white rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Select device...</option>
          {state.availableDevices.map((device) => (
            <option key={device.deviceId} value={device.deviceId}>
              {device.label}
            </option>
          ))}
        </select>
      </div>

      {/* Level Meters */}
      <div className="space-y-4">
        <h3 className="text-lg font-medium text-white">Input Levels</h3>
        <LevelMeter
          levels={state.currentLevels}
          width={400}
          height={80}
          showPeakHold={true}
          showRMS={true}
          showNumbers={true}
          colorScheme="green"
          className="mx-auto"
        />
      </div>

      {/* Manual Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Gain Control */}
        <div className="space-y-2">
          <label className="block text-sm font-medium text-gray-300">
            Input Gain: {gain.toFixed(2)}x
          </label>
          <input
            type="range"
            min="0.1"
            max="2.0"
            step="0.01"
            value={gain}
            onChange={(e) => handleGainChange(parseFloat(e.target.value))}
            className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer"
          />
          <div className="flex justify-between text-xs text-gray-400">
            <span>0.1x</span>
            <span>2.0x</span>
          </div>
        </div>

        {/* Noise Gate */}
        <div className="space-y-2">
          <label className="block text-sm font-medium text-gray-300">
            Noise Gate: {noiseGateThreshold}dB
          </label>
          <input
            type="range"
            min="-80"
            max="-10"
            step="1"
            value={noiseGateThreshold}
            onChange={(e) => handleNoiseGateChange(parseInt(e.target.value))}
            className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer"
          />
          <div className="flex justify-between text-xs text-gray-400">
            <span>-80dB</span>
            <span>-10dB</span>
          </div>
        </div>
      </div>

      {/* Calibration Controls */}
      <div className="space-y-4">
        <h3 className="text-lg font-medium text-white">Auto Calibration</h3>
        
        {!state.isCalibrating ? (
          <div className="flex gap-3">
            <button
              onClick={handleStartCalibration}
              disabled={!state.selectedDevice}
              className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white rounded-md font-medium transition-colors"
            >
              Start Full Calibration
            </button>
            <button
              onClick={handleQuickCalibration}
              disabled={!state.selectedDevice}
              className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white rounded-md font-medium transition-colors"
            >
              Quick Calibration
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-300">{state.calibrationProgress.message}</span>
              <button
                onClick={handleStopCalibration}
                className="px-3 py-1 text-sm bg-red-600 hover:bg-red-700 text-white rounded"
              >
                Stop
              </button>
            </div>
            
            <div className="w-full bg-gray-700 rounded-full h-2">
              <div 
                className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                style={{ width: `${state.calibrationProgress.progress}%` }}
              />
            </div>
            
            <div className="text-xs text-gray-400">
              Phase: {state.calibrationProgress.phase} • {state.calibrationProgress.progress.toFixed(1)}%
            </div>
          </div>
        )}

        {/* Calibration Results */}
        {state.calibrationProgress.phase === 'complete' && (
          <div className="bg-gray-700 rounded-md p-4 space-y-3">
            <h4 className="font-medium text-white">Calibration Results</h4>
            
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-gray-400">Noise Floor:</span>
                <span className="text-white ml-2">{state.calibrationProgress.measurements.noiseFloor.toFixed(1)}dB</span>
              </div>
              <div>
                <span className="text-gray-400">Peak Level:</span>
                <span className="text-white ml-2">{state.calibrationProgress.measurements.peakLevel.toFixed(1)}dB</span>
              </div>
              <div>
                <span className="text-gray-400">Dynamic Range:</span>
                <span className="text-white ml-2">{state.calibrationProgress.measurements.dynamicRange.toFixed(1)}dB</span>
              </div>
              <div>
                <span className="text-gray-400">Quality Score:</span>
                <span className={`ml-2 font-medium ${getQualityScoreColor(state.calibrationProgress.recommendations.qualityScore)}`}>
                  {state.calibrationProgress.recommendations.qualityScore.toFixed(0)}%
                </span>
              </div>
            </div>

            {/* Save Profile */}
            <div className="flex gap-2 mt-4">
              <input
                type="text"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                placeholder="Profile name..."
                className="flex-1 px-3 py-2 bg-gray-600 border border-gray-500 text-white rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                onClick={handleSaveProfile}
                disabled={!profileName.trim()}
                className="px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white rounded-md transition-colors"
              >
                Save Profile
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Profile Management */}
      <div className="space-y-4">
        <h3 className="text-lg font-medium text-white">Calibration Profiles</h3>
        
        {state.profiles.length > 0 ? (
          <div className="space-y-2">
            {state.profiles.map((profile) => (
              <div
                key={profile.id}
                className={`flex items-center justify-between p-3 rounded-md border transition-colors ${
                  state.selectedProfile?.id === profile.id
                    ? 'bg-blue-900 border-blue-600'
                    : 'bg-gray-700 border-gray-600 hover:bg-gray-650'
                }`}
              >
                <div className="flex-1">
                  <div className="font-medium text-white">{profile.name}</div>
                  <div className="text-sm text-gray-400">
                    {profile.deviceName} • Created {formatTimestamp(profile.createdAt)}
                  </div>
                  {state.showAdvanced && (
                    <div className="text-xs text-gray-500 mt-1">
                      Gain: {profile.gain.toFixed(2)}x • 
                      Range: {profile.dynamicRange.toFixed(1)}dB • 
                      Noise: {profile.noiseFloor.toFixed(1)}dB
                    </div>
                  )}
                </div>
                
                <div className="flex gap-2">
                  <button
                    onClick={() => handleLoadProfile(profile.id)}
                    className="px-3 py-1 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded transition-colors"
                  >
                    Load
                  </button>
                  <button
                    onClick={() => setShowDeleteConfirm(profile.id)}
                    className="px-3 py-1 text-sm bg-red-600 hover:bg-red-700 text-white rounded transition-colors"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8 text-gray-400">
            No calibration profiles saved yet.
            <br />
            Run a calibration and save the results to create your first profile.
          </div>
        )}
      </div>

      {/* Advanced Settings */}
      {state.showAdvanced && (
        <div className="space-y-4 border-t border-gray-700 pt-4">
          <h3 className="text-lg font-medium text-white">Advanced Settings</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Target Peak Level (dB)
              </label>
              <input
                type="number"
                min="-20"
                max="0"
                value={state.settings.calibrationTarget.targetPeakDb}
                onChange={(e) => {
                  const newSettings = {
                    ...state.settings,
                    calibrationTarget: {
                      ...state.settings.calibrationTarget,
                      targetPeakDb: parseInt(e.target.value)
                    }
                  };
                  setState(prev => ({ ...prev, settings: newSettings }));
                  calibrationManager.updateSettings(newSettings);
                }}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 text-white rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Measurement Duration (seconds)
              </label>
              <input
                type="number"
                min="3"
                max="30"
                value={state.settings.measurementDuration}
                onChange={(e) => {
                  const newSettings = {
                    ...state.settings,
                    measurementDuration: parseInt(e.target.value)
                  };
                  setState(prev => ({ ...prev, settings: newSettings }));
                  calibrationManager.updateSettings(newSettings);
                }}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 text-white rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
          
          <div className="flex items-center space-x-3">
            <input
              type="checkbox"
              id="autoSave"
              checked={state.settings.profileAutoSave}
              onChange={(e) => {
                const newSettings = {
                  ...state.settings,
                  profileAutoSave: e.target.checked
                };
                setState(prev => ({ ...prev, settings: newSettings }));
                calibrationManager.updateSettings(newSettings);
              }}
              className="w-4 h-4 text-blue-600 bg-gray-700 border-gray-600 rounded focus:ring-blue-500"
            />
            <label htmlFor="autoSave" className="text-sm text-gray-300">
              Auto-save profiles after calibration
            </label>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-gray-800 rounded-lg p-6 max-w-sm w-full mx-4">
            <h3 className="text-lg font-semibold text-white mb-4">Delete Profile</h3>
            <p className="text-gray-300 mb-6">
              Are you sure you want to delete this calibration profile? This action cannot be undone.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowDeleteConfirm(null)}
                className="flex-1 px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-md transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDeleteProfile(showDeleteConfirm)}
                className="flex-1 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-md transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CalibrationUI;