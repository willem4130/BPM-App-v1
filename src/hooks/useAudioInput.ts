/**
 * useAudioInput Hook
 * 
 * React hook for managing audio input with calibration, providing a clean
 * interface for components to access audio data, control input settings,
 * and manage calibration profiles.
 */

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { AudioInputManager, type AudioInputConfig, type AudioInputState, type AudioLevelData } from '../lib/audio/AudioInputManager';
import { CalibrationManager, type CalibrationProgress, type CalibrationProfile } from '../lib/audio/Calibration';

export interface UseAudioInputOptions {
  /** Initial audio input configuration */
  config?: Partial<AudioInputConfig>;
  /** Auto-start audio input on initialization */
  autoStart?: boolean;
  /** Auto-initialize on mount */
  autoInitialize?: boolean;
  /** Device ID to use (null for default) */
  deviceId?: string | null;
  /** Enable calibration management */
  enableCalibration?: boolean;
}

export interface AudioInputHookState {
  /** Current audio input state */
  inputState: AudioInputState;
  /** Current audio levels */
  levels: AudioLevelData | null;
  /** Available input devices */
  devices: Array<{ deviceId: string; label: string; groupId: string }>;
  /** Initialization status */
  isInitialized: boolean;
  /** Permission status */
  hasPermission: boolean;
  /** Current error message */
  error: string | null;
  /** Calibration progress (if enabled) */
  calibrationProgress: CalibrationProgress | null;
  /** Available calibration profiles */
  profiles: CalibrationProfile[];
  /** Currently loaded profile */
  currentProfile: CalibrationProfile | null;
}

export interface AudioInputHookActions {
  /** Initialize the audio input system */
  initialize: () => Promise<boolean>;
  /** Start audio input */
  start: (deviceId?: string) => Promise<boolean>;
  /** Stop audio input */
  stop: () => Promise<void>;
  /** Refresh available devices */
  refreshDevices: () => Promise<void>;
  /** Set input gain */
  setGain: (gain: number) => void;
  /** Set noise gate configuration */
  setNoiseGate: (config: { enabled: boolean; threshold: number; attack?: number; release?: number }) => void;
  /** Start calibration process */
  startCalibration: (deviceId?: string) => Promise<boolean>;
  /** Stop calibration process */
  stopCalibration: () => void;
  /** Quick calibration (3 seconds) */
  quickCalibration: () => Promise<boolean>;
  /** Save calibration profile */
  saveProfile: (name: string) => CalibrationProfile | null;
  /** Load calibration profile */
  loadProfile: (profileId: string) => boolean;
  /** Delete calibration profile */
  deleteProfile: (profileId: string) => boolean;
  /** Get all profiles */
  getProfiles: () => CalibrationProfile[];
  /** Clear error */
  clearError: () => void;
  /** Destroy and cleanup */
  destroy: () => Promise<void>;
}

export interface UseAudioInputReturn extends AudioInputHookState, AudioInputHookActions {}

/**
 * Custom hook for managing audio input with calibration
 */
export function useAudioInput(options: UseAudioInputOptions = {}): UseAudioInputReturn {
  const {
    config,
    autoStart = false,
    autoInitialize = true,
    deviceId,
    enableCalibration = true
  } = options;

  // Managers
  const audioManagerRef = useRef<AudioInputManager | null>(null);
  const calibrationManagerRef = useRef<CalibrationManager | null>(null);

  // State
  const [state, setState] = useState<AudioInputHookState>({
    inputState: {
      isActive: false,
      isCalibrated: false,
      deviceId: null,
      sampleRate: 48000,
      latency: 0,
      errorMessage: null
    },
    levels: null,
    devices: [],
    isInitialized: false,
    hasPermission: false,
    error: null,
    calibrationProgress: null,
    profiles: [],
    currentProfile: null
  });

  // Create managers on mount
  useEffect(() => {
    if (!audioManagerRef.current) {
      audioManagerRef.current = new AudioInputManager(config);
    }

    if (enableCalibration && !calibrationManagerRef.current && audioManagerRef.current) {
      calibrationManagerRef.current = new CalibrationManager(audioManagerRef.current);
    }

    return () => {
      // Cleanup will be handled by destroy function
    };
  }, [config, enableCalibration]);

  // Set up event listeners
  useEffect(() => {
    const audioManager = audioManagerRef.current;
    const calibrationManager = calibrationManagerRef.current;

    if (!audioManager) return;

    const handleAudioInput = (event: Event) => {
      const customEvent = event as CustomEvent;
      const { type, data } = customEvent.detail;

      switch (type) {
        case 'level-update':
          setState(prev => ({ ...prev, levels: data }));
          break;

        case 'state-change':
          setState(prev => ({
            ...prev,
            inputState: data,
            devices: audioManager.getDevices()
          }));
          break;

        case 'device-change':
          setState(prev => ({ ...prev, devices: data }));
          break;

        case 'error':
          setState(prev => ({ ...prev, error: data }));
          break;
      }
    };

    const handleCalibration = (event: Event) => {
      if (!calibrationManager) return;

      const customEvent = event as CustomEvent;
      const { type, data } = customEvent.detail;

      switch (type) {
        case 'progress-update':
          setState(prev => ({ ...prev, calibrationProgress: data }));
          break;

        case 'calibration-complete':
          setState(prev => ({
            ...prev,
            calibrationProgress: data,
            inputState: { ...prev.inputState, isCalibrated: true }
          }));
          break;

        case 'profile-saved':
          setState(prev => ({
            ...prev,
            profiles: calibrationManager.getProfiles(),
            currentProfile: data
          }));
          break;

        case 'profile-loaded':
          setState(prev => ({
            ...prev,
            currentProfile: data,
            inputState: { ...prev.inputState, isCalibrated: true }
          }));
          break;

        case 'error':
          setState(prev => ({ ...prev, error: data }));
          break;
      }
    };

    audioManager.addEventListener('audioinput', handleAudioInput);
    if (calibrationManager) {
      calibrationManager.addEventListener('calibration', handleCalibration);
    }

    return () => {
      audioManager.removeEventListener('audioinput', handleAudioInput);
      if (calibrationManager) {
        calibrationManager.removeEventListener('calibration', handleCalibration);
      }
    };
  }, []);

  // Auto-initialize if requested
  useEffect(() => {
    if (autoInitialize && !state.isInitialized) {
      initialize();
    }
  }, [autoInitialize, state.isInitialized]);

  // Auto-start if requested
  useEffect(() => {
    if (autoStart && state.isInitialized && state.hasPermission && !state.inputState.isActive) {
      start(deviceId || undefined);
    }
  }, [autoStart, state.isInitialized, state.hasPermission, state.inputState.isActive, deviceId]);

  // Actions
  const initialize = useCallback(async (): Promise<boolean> => {
    const audioManager = audioManagerRef.current;
    if (!audioManager) return false;

    try {
      setState(prev => ({ ...prev, error: null }));
      
      const success = await audioManager.initialize();
      
      if (success) {
        const devices = audioManager.getDevices();
        const inputState = audioManager.getState();
        
        setState(prev => ({
          ...prev,
          isInitialized: true,
          hasPermission: true,
          devices,
          inputState,
          profiles: enableCalibration ? calibrationManagerRef.current?.getProfiles() || [] : [],
          calibrationProgress: enableCalibration ? calibrationManagerRef.current?.getProgress() || null : null
        }));
      } else {
        setState(prev => ({
          ...prev,
          error: audioManager.getState().errorMessage || 'Initialization failed',
          hasPermission: false
        }));
      }

      return success;
    } catch (error: any) {
      setState(prev => ({ ...prev, error: error.message, hasPermission: false }));
      return false;
    }
  }, [enableCalibration]);

  const start = useCallback(async (targetDeviceId?: string): Promise<boolean> => {
    const audioManager = audioManagerRef.current;
    if (!audioManager) return false;

    try {
      setState(prev => ({ ...prev, error: null }));
      
      const success = await audioManager.startInput(targetDeviceId);
      
      if (!success) {
        setState(prev => ({
          ...prev,
          error: audioManager.getState().errorMessage || 'Failed to start audio input'
        }));
      }

      return success;
    } catch (error: any) {
      setState(prev => ({ ...prev, error: error.message }));
      return false;
    }
  }, []);

  const stop = useCallback(async (): Promise<void> => {
    const audioManager = audioManagerRef.current;
    if (!audioManager) return;

    try {
      await audioManager.stopInput();
    } catch (error: any) {
      setState(prev => ({ ...prev, error: error.message }));
    }
  }, []);

  const refreshDevices = useCallback(async (): Promise<void> => {
    const audioManager = audioManagerRef.current;
    if (!audioManager) return;

    try {
      const devices = await audioManager.refreshDevices();
      setState(prev => ({ ...prev, devices }));
    } catch (error: any) {
      setState(prev => ({ ...prev, error: error.message }));
    }
  }, []);

  const setGain = useCallback((gain: number): void => {
    const audioManager = audioManagerRef.current;
    if (audioManager) {
      audioManager.setGain(gain);
    }
  }, []);

  const setNoiseGate = useCallback((config: { enabled: boolean; threshold: number; attack?: number; release?: number }): void => {
    const audioManager = audioManagerRef.current;
    if (audioManager) {
      audioManager.setNoiseGate(config);
    }
  }, []);

  const startCalibration = useCallback(async (targetDeviceId?: string): Promise<boolean> => {
    const calibrationManager = calibrationManagerRef.current;
    if (!calibrationManager) return false;

    try {
      setState(prev => ({ ...prev, error: null }));
      return await calibrationManager.startCalibration(targetDeviceId);
    } catch (error: any) {
      setState(prev => ({ ...prev, error: error.message }));
      return false;
    }
  }, []);

  const stopCalibration = useCallback((): void => {
    const calibrationManager = calibrationManagerRef.current;
    if (calibrationManager) {
      calibrationManager.stopCalibration();
    }
  }, []);

  const quickCalibration = useCallback(async (): Promise<boolean> => {
    const calibrationManager = calibrationManagerRef.current;
    if (!calibrationManager) return false;

    try {
      setState(prev => ({ ...prev, error: null }));
      return await calibrationManager.quickCalibration();
    } catch (error: any) {
      setState(prev => ({ ...prev, error: error.message }));
      return false;
    }
  }, []);

  const saveProfile = useCallback((name: string): CalibrationProfile | null => {
    const calibrationManager = calibrationManagerRef.current;
    if (!calibrationManager) return null;

    try {
      return calibrationManager.saveProfile(name);
    } catch (error: any) {
      setState(prev => ({ ...prev, error: error.message }));
      return null;
    }
  }, []);

  const loadProfile = useCallback((profileId: string): boolean => {
    const calibrationManager = calibrationManagerRef.current;
    if (!calibrationManager) return false;

    try {
      return calibrationManager.loadProfile(profileId);
    } catch (error: any) {
      setState(prev => ({ ...prev, error: error.message }));
      return false;
    }
  }, []);

  const deleteProfile = useCallback((profileId: string): boolean => {
    const calibrationManager = calibrationManagerRef.current;
    if (!calibrationManager) return false;

    try {
      const success = calibrationManager.deleteProfile(profileId);
      if (success) {
        setState(prev => ({
          ...prev,
          profiles: calibrationManager.getProfiles(),
          currentProfile: prev.currentProfile?.id === profileId ? null : prev.currentProfile
        }));
      }
      return success;
    } catch (error: any) {
      setState(prev => ({ ...prev, error: error.message }));
      return false;
    }
  }, []);

  const getProfiles = useCallback((): CalibrationProfile[] => {
    const calibrationManager = calibrationManagerRef.current;
    return calibrationManager ? calibrationManager.getProfiles() : [];
  }, []);

  const clearError = useCallback((): void => {
    setState(prev => ({ ...prev, error: null }));
  }, []);

  const destroy = useCallback(async (): Promise<void> => {
    const audioManager = audioManagerRef.current;
    const calibrationManager = calibrationManagerRef.current;

    try {
      if (calibrationManager) {
        calibrationManager.destroy();
        calibrationManagerRef.current = null;
      }

      if (audioManager) {
        await audioManager.destroy();
        audioManagerRef.current = null;
      }

      setState({
        inputState: {
          isActive: false,
          isCalibrated: false,
          deviceId: null,
          sampleRate: 48000,
          latency: 0,
          errorMessage: null
        },
        levels: null,
        devices: [],
        isInitialized: false,
        hasPermission: false,
        error: null,
        calibrationProgress: null,
        profiles: [],
        currentProfile: null
      });
    } catch (error: any) {
      console.error('Error during audio input cleanup:', error);
    }
  }, []);

  // Memoized return object
  const returnValue = useMemo<UseAudioInputReturn>(() => ({
    // State
    ...state,
    
    // Actions
    initialize,
    start,
    stop,
    refreshDevices,
    setGain,
    setNoiseGate,
    startCalibration,
    stopCalibration,
    quickCalibration,
    saveProfile,
    loadProfile,
    deleteProfile,
    getProfiles,
    clearError,
    destroy
  }), [
    state,
    initialize,
    start,
    stop,
    refreshDevices,
    setGain,
    setNoiseGate,
    startCalibration,
    stopCalibration,
    quickCalibration,
    saveProfile,
    loadProfile,
    deleteProfile,
    getProfiles,
    clearError,
    destroy
  ]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      destroy();
    };
  }, [destroy]);

  return returnValue;
}

/**
 * Helper hook for audio level monitoring only (lightweight)
 */
export function useAudioLevels(audioManager: AudioInputManager | null) {
  const [levels, setLevels] = useState<AudioLevelData | null>(null);

  useEffect(() => {
    if (!audioManager) return;

    const handleLevelUpdate = (event: Event) => {
      const customEvent = event as CustomEvent;
      if (customEvent.detail.type === 'level-update') {
        setLevels(customEvent.detail.data);
      }
    };

    audioManager.addEventListener('audioinput', handleLevelUpdate);
    
    return () => {
      audioManager.removeEventListener('audioinput', handleLevelUpdate);
    };
  }, [audioManager]);

  return levels;
}

/**
 * Helper hook for device management
 */
export function useAudioDevices(audioManager: AudioInputManager | null) {
  const [devices, setDevices] = useState<Array<{ deviceId: string; label: string; groupId: string }>>([]);

  const refreshDevices = useCallback(async () => {
    if (!audioManager) return;
    
    try {
      const newDevices = await audioManager.refreshDevices();
      setDevices(newDevices);
    } catch (error) {
      console.error('Failed to refresh devices:', error);
    }
  }, [audioManager]);

  useEffect(() => {
    if (!audioManager) return;

    const handleDeviceChange = (event: Event) => {
      const customEvent = event as CustomEvent;
      if (customEvent.detail.type === 'device-change') {
        setDevices(customEvent.detail.data);
      }
    };

    audioManager.addEventListener('audioinput', handleDeviceChange);
    
    // Initial load
    refreshDevices();
    
    return () => {
      audioManager.removeEventListener('audioinput', handleDeviceChange);
    };
  }, [audioManager, refreshDevices]);

  return { devices, refreshDevices };
}

export default useAudioInput;