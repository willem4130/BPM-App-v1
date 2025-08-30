/**
 * Audio Calibration System
 * 
 * Handles audio input calibration with profile management, automatic level adjustment,
 * and optimization for drum beat detection. Saves calibration profiles to localStorage
 * and provides real-time calibration feedback.
 */

import type { AudioInputManager, AudioLevelData } from './AudioInputManager';

export interface CalibrationProfile {
  id: string;
  name: string;
  deviceId: string;
  deviceName: string;
  gain: number;
  noiseFloor: number;
  peakLevel: number;
  dynamicRange: number;
  optimalThreshold: number;
  noiseGateThreshold: number;
  createdAt: number;
  lastUsed: number;
}

export interface CalibrationTarget {
  targetPeakDb: number; // Target peak level in dB
  targetRmsDb: number; // Target RMS level in dB  
  noiseFloorDb: number; // Maximum acceptable noise floor in dB
  dynamicRangeDb: number; // Minimum required dynamic range in dB
}

export interface CalibrationProgress {
  phase: 'idle' | 'noise-measurement' | 'signal-measurement' | 'optimization' | 'complete';
  progress: number; // 0-100
  message: string;
  measurements: {
    noiseFloor: number;
    peakLevel: number;
    rmsLevel: number;
    dynamicRange: number;
    stability: number;
  };
  recommendations: {
    gainAdjustment: number;
    noiseGateThreshold: number;
    qualityScore: number; // 0-100
  };
}

export interface CalibrationSettings {
  autoCalibration: boolean;
  calibrationTarget: CalibrationTarget;
  measurementDuration: number; // seconds
  stabilityThreshold: number; // coefficient of variation threshold
  profileAutoSave: boolean;
}

export type CalibrationEventType = 
  | 'progress-update'
  | 'phase-change'
  | 'calibration-complete'
  | 'profile-saved'
  | 'profile-loaded'
  | 'error';

export class CalibrationManager extends EventTarget {
  private audioManager: AudioInputManager;
  private isCalibrating = false;
  private currentProfile: CalibrationProfile | null = null;
  
  // Calibration state
  private progress: CalibrationProgress = {
    phase: 'idle',
    progress: 0,
    message: 'Ready to calibrate',
    measurements: {
      noiseFloor: 0,
      peakLevel: 0,
      rmsLevel: 0,
      dynamicRange: 0,
      stability: 0
    },
    recommendations: {
      gainAdjustment: 1.0,
      noiseGateThreshold: -40,
      qualityScore: 0
    }
  };
  
  // Settings
  private settings: CalibrationSettings = {
    autoCalibration: true,
    calibrationTarget: {
      targetPeakDb: -6, // -6dB peak for good headroom
      targetRmsDb: -18, // -18dB RMS for consistent levels
      noiseFloorDb: -60, // -60dB noise floor maximum
      dynamicRangeDb: 40 // 40dB minimum dynamic range
    },
    measurementDuration: 10, // 10 second measurement periods
    stabilityThreshold: 0.1, // 10% coefficient of variation
    profileAutoSave: true
  };
  
  // Measurement buffers
  private measurementBuffer: AudioLevelData[] = [];
  private measurementStartTime = 0;
  private measurementTimer: NodeJS.Timeout | null = null;
  private levelUpdateListener: ((event: Event) => void) | null = null;

  constructor(audioManager: AudioInputManager, settings?: Partial<CalibrationSettings>) {
    super();
    this.audioManager = audioManager;
    
    if (settings) {
      this.settings = { ...this.settings, ...settings };
    }
    
    // Set up audio level monitoring
    this.setupLevelMonitoring();
  }

  /**
   * Start automatic calibration process
   */
  async startCalibration(deviceId?: string): Promise<boolean> {
    if (this.isCalibrating) {
      throw new Error('Calibration already in progress');
    }

    try {
      this.isCalibrating = true;
      this.measurementBuffer = [];
      
      // Ensure audio input is active
      if (!this.audioManager.getState().isActive) {
        const started = await this.audioManager.startInput(deviceId);
        if (!started) {
          throw new Error('Failed to start audio input');
        }
      }
      
      // Start calibration phases
      await this.runCalibrationPhases();
      
      return true;
      
    } catch (error: any) {
      console.error('Calibration failed:', error);
      this.updateProgress({ 
        phase: 'idle', 
        message: `Calibration failed: ${error.message}`,
        progress: 0 
      });
      this.emitEvent('error', error.message);
      this.isCalibrating = false;
      return false;
    }
  }

  /**
   * Stop current calibration
   */
  stopCalibration(): void {
    if (!this.isCalibrating) {
      return;
    }

    this.isCalibrating = false;
    
    if (this.measurementTimer) {
      clearTimeout(this.measurementTimer);
      this.measurementTimer = null;
    }
    
    this.updateProgress({
      phase: 'idle',
      message: 'Calibration stopped',
      progress: 0
    });
    
    this.emitEvent('phase-change', 'idle');
  }

  /**
   * Save current calibration as a profile
   */
  saveProfile(name: string): CalibrationProfile {
    const deviceState = this.audioManager.getState();
    const config = this.audioManager.getConfig();
    
    const profile: CalibrationProfile = {
      id: this.generateProfileId(),
      name,
      deviceId: deviceState.deviceId || 'default',
      deviceName: this.getDeviceName(deviceState.deviceId),
      gain: config.gain,
      noiseFloor: this.progress.measurements.noiseFloor,
      peakLevel: this.progress.measurements.peakLevel,
      dynamicRange: this.progress.measurements.dynamicRange,
      optimalThreshold: this.progress.recommendations.noiseGateThreshold,
      noiseGateThreshold: this.progress.recommendations.noiseGateThreshold,
      createdAt: Date.now(),
      lastUsed: Date.now()
    };
    
    this.currentProfile = profile;
    this.saveProfileToStorage(profile);
    this.emitEvent('profile-saved', profile);
    
    return profile;
  }

  /**
   * Load a calibration profile
   */
  loadProfile(profileId: string): boolean {
    try {
      const profile = this.loadProfileFromStorage(profileId);
      if (!profile) {
        return false;
      }

      // Apply profile settings to audio manager
      this.audioManager.setGain(profile.gain);
      this.audioManager.setNoiseGate({
        threshold: profile.noiseGateThreshold,
        enabled: true
      });
      
      // Update profile usage
      profile.lastUsed = Date.now();
      this.saveProfileToStorage(profile);
      
      this.currentProfile = profile;
      this.emitEvent('profile-loaded', profile);
      
      return true;
      
    } catch (error: any) {
      console.error('Failed to load profile:', error);
      this.emitEvent('error', error.message);
      return false;
    }
  }

  /**
   * Get all saved profiles
   */
  getProfiles(): CalibrationProfile[] {
    try {
      const profilesJson = localStorage.getItem('bpm-app-calibration-profiles');
      if (!profilesJson) {
        return [];
      }
      
      const profiles = JSON.parse(profilesJson);
      return Array.isArray(profiles) ? profiles : [];
      
    } catch (error) {
      console.error('Failed to load profiles:', error);
      return [];
    }
  }

  /**
   * Delete a calibration profile
   */
  deleteProfile(profileId: string): boolean {
    try {
      const profiles = this.getProfiles().filter(p => p.id !== profileId);
      localStorage.setItem('bpm-app-calibration-profiles', JSON.stringify(profiles));
      
      if (this.currentProfile?.id === profileId) {
        this.currentProfile = null;
      }
      
      return true;
      
    } catch (error: any) {
      console.error('Failed to delete profile:', error);
      return false;
    }
  }

  /**
   * Get current calibration progress
   */
  getProgress(): CalibrationProgress {
    return { ...this.progress };
  }

  /**
   * Get current profile
   */
  getCurrentProfile(): CalibrationProfile | null {
    return this.currentProfile ? { ...this.currentProfile } : null;
  }

  /**
   * Update calibration settings
   */
  updateSettings(updates: Partial<CalibrationSettings>): void {
    this.settings = { ...this.settings, ...updates };
  }

  /**
   * Get current settings
   */
  getSettings(): CalibrationSettings {
    return { ...this.settings };
  }

  /**
   * Quick calibration for immediate use
   */
  async quickCalibration(): Promise<boolean> {
    try {
      this.updateProgress({
        phase: 'signal-measurement',
        message: 'Measuring current audio levels...',
        progress: 0
      });
      
      // Take quick measurements (3 seconds)
      const measurements = await this.measureAudioLevels(3000);
      
      // Calculate optimal settings
      const recommendations = this.calculateOptimalSettings(measurements);
      
      // Apply recommendations
      this.audioManager.setGain(recommendations.gainAdjustment);
      this.audioManager.setNoiseGate({
        threshold: recommendations.noiseGateThreshold,
        enabled: true
      });
      
      this.updateProgress({
        phase: 'complete',
        message: 'Quick calibration complete',
        progress: 100,
        measurements: this.calculateMeasurementStats(measurements),
        recommendations
      });
      
      return true;
      
    } catch (error: any) {
      console.error('Quick calibration failed:', error);
      this.emitEvent('error', error.message);
      return false;
    }
  }

  // Private methods

  private async runCalibrationPhases(): Promise<void> {
    // Phase 1: Noise floor measurement
    this.updateProgress({
      phase: 'noise-measurement',
      message: 'Measuring noise floor - please remain quiet',
      progress: 10
    });
    
    const noiseMeasurements = await this.measureAudioLevels(this.settings.measurementDuration * 1000);
    
    // Phase 2: Signal measurement
    this.updateProgress({
      phase: 'signal-measurement', 
      message: 'Measuring signal levels - play at normal volume',
      progress: 40
    });
    
    const signalMeasurements = await this.measureAudioLevels(this.settings.measurementDuration * 1000);
    
    // Phase 3: Optimization
    this.updateProgress({
      phase: 'optimization',
      message: 'Calculating optimal settings...',
      progress: 80
    });
    
    const allMeasurements = [...noiseMeasurements, ...signalMeasurements];
    const measurements = this.calculateMeasurementStats(allMeasurements);
    const recommendations = this.calculateOptimalSettings(allMeasurements);
    
    // Apply optimal settings
    this.audioManager.setGain(recommendations.gainAdjustment);
    this.audioManager.setNoiseGate({
      threshold: recommendations.noiseGateThreshold,
      enabled: true
    });
    
    // Complete
    this.updateProgress({
      phase: 'complete',
      message: 'Calibration complete!',
      progress: 100,
      measurements,
      recommendations
    });
    
    this.isCalibrating = false;
    this.emitEvent('calibration-complete', { measurements, recommendations });
    
    // Auto-save profile if enabled
    if (this.settings.profileAutoSave) {
      const deviceName = this.getDeviceName(this.audioManager.getState().deviceId);
      const profileName = `${deviceName} - ${new Date().toLocaleDateString()}`;
      this.saveProfile(profileName);
    }
  }

  private measureAudioLevels(durationMs: number): Promise<AudioLevelData[]> {
    return new Promise((resolve) => {
      const measurements: AudioLevelData[] = [];
      const startTime = Date.now();
      
      const collectMeasurement = () => {
        const levels = this.audioManager.getCurrentLevels();
        if (levels) {
          measurements.push(levels);
        }
        
        const elapsed = Date.now() - startTime;
        const progress = Math.min(100, (elapsed / durationMs) * 100);
        
        this.updateProgress({
          progress: this.progress.progress + (progress - this.progress.progress) * 0.1
        });
        
        if (elapsed < durationMs) {
          setTimeout(collectMeasurement, 50); // 20Hz measurement rate
        } else {
          resolve(measurements);
        }
      };
      
      collectMeasurement();
    });
  }

  private calculateMeasurementStats(measurements: AudioLevelData[]): CalibrationProgress['measurements'] {
    if (measurements.length === 0) {
      return {
        noiseFloor: 0,
        peakLevel: 0,
        rmsLevel: 0,
        dynamicRange: 0,
        stability: 0
      };
    }
    
    const peaks = measurements.map(m => m.peak);
    const rmsValues = measurements.map(m => m.rms);
    
    const peakLevel = Math.max(...peaks);
    const avgRms = rmsValues.reduce((sum, rms) => sum + rms, 0) / rmsValues.length;
    const noiseFloor = Math.min(...rmsValues);
    const dynamicRange = this.linearToDb(peakLevel) - this.linearToDb(noiseFloor);
    
    // Calculate stability (coefficient of variation)
    const rmsMean = avgRms;
    const rmsVariance = rmsValues.reduce((sum, rms) => sum + Math.pow(rms - rmsMean, 2), 0) / rmsValues.length;
    const rmsStdDev = Math.sqrt(rmsVariance);
    const stability = rmsMean > 0 ? (rmsStdDev / rmsMean) : 1;
    
    return {
      noiseFloor: this.linearToDb(noiseFloor),
      peakLevel: this.linearToDb(peakLevel),
      rmsLevel: this.linearToDb(avgRms),
      dynamicRange,
      stability: Math.max(0, 100 - (stability * 100))
    };
  }

  private calculateOptimalSettings(measurements: AudioLevelData[]): CalibrationProgress['recommendations'] {
    const stats = this.calculateMeasurementStats(measurements);
    const target = this.settings.calibrationTarget;
    
    // Calculate gain adjustment needed
    const currentPeakDb = stats.peakLevel;
    const gainAdjustmentDb = target.targetPeakDb - currentPeakDb;
    const gainAdjustment = Math.max(0.1, Math.min(2.0, this.dbToLinear(gainAdjustmentDb)));
    
    // Calculate noise gate threshold (slightly above noise floor)
    const noiseGateThreshold = Math.max(target.noiseFloorDb, stats.noiseFloor + 6);
    
    // Calculate quality score
    let qualityScore = 100;
    
    // Penalize for noise floor too high
    if (stats.noiseFloor > target.noiseFloorDb) {
      qualityScore -= (stats.noiseFloor - target.noiseFloorDb) * 2;
    }
    
    // Penalize for insufficient dynamic range
    if (stats.dynamicRange < target.dynamicRangeDb) {
      qualityScore -= (target.dynamicRangeDb - stats.dynamicRange);
    }
    
    // Penalize for instability
    qualityScore -= (100 - stats.stability) * 0.5;
    
    qualityScore = Math.max(0, Math.min(100, qualityScore));
    
    return {
      gainAdjustment,
      noiseGateThreshold,
      qualityScore
    };
  }

  private setupLevelMonitoring(): void {
    this.levelUpdateListener = (event: Event) => {
      const customEvent = event as CustomEvent;
      if (customEvent.detail.type === 'level-update' && this.isCalibrating) {
        this.measurementBuffer.push(customEvent.detail.data);
      }
    };
    
    this.audioManager.addEventListener('audioinput', this.levelUpdateListener);
  }

  private updateProgress(updates: Partial<CalibrationProgress>): void {
    this.progress = { ...this.progress, ...updates };
    this.emitEvent('progress-update', this.progress);
    
    if (updates.phase) {
      this.emitEvent('phase-change', updates.phase);
    }
  }

  private generateProfileId(): string {
    return `profile-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private getDeviceName(deviceId: string | null): string {
    if (!deviceId) {
      return 'Default Device';
    }
    
    const devices = this.audioManager.getDevices();
    const device = devices.find(d => d.deviceId === deviceId);
    return device?.label || 'Unknown Device';
  }

  private saveProfileToStorage(profile: CalibrationProfile): void {
    try {
      const profiles = this.getProfiles();
      const existingIndex = profiles.findIndex(p => p.id === profile.id);
      
      if (existingIndex >= 0) {
        profiles[existingIndex] = profile;
      } else {
        profiles.push(profile);
      }
      
      localStorage.setItem('bpm-app-calibration-profiles', JSON.stringify(profiles));
      
    } catch (error) {
      console.error('Failed to save profile:', error);
      throw new Error('Failed to save calibration profile');
    }
  }

  private loadProfileFromStorage(profileId: string): CalibrationProfile | null {
    const profiles = this.getProfiles();
    return profiles.find(p => p.id === profileId) || null;
  }

  private emitEvent(type: CalibrationEventType, data: any): void {
    const event = new CustomEvent('calibration', {
      detail: {
        type,
        data,
        timestamp: Date.now()
      }
    });
    
    this.dispatchEvent(event);
  }

  private linearToDb(linear: number): number {
    return 20 * Math.log10(Math.max(linear, 1e-10));
  }

  private dbToLinear(db: number): number {
    return Math.pow(10, db / 20);
  }

  /**
   * Clean up resources
   */
  destroy(): void {
    this.stopCalibration();
    
    if (this.levelUpdateListener) {
      this.audioManager.removeEventListener('audioinput', this.levelUpdateListener);
      this.levelUpdateListener = null;
    }
  }
}