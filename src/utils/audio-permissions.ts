/**
 * Audio Permissions Utility
 * 
 * Handles cross-browser audio permission requests with proper error handling
 * and fallback strategies for different environments (iOS, Android, Desktop).
 */

export interface AudioPermissionResult {
  granted: boolean;
  error?: string;
  deviceCount?: number;
  constraints?: MediaTrackConstraints;
}

export interface AudioDevice {
  deviceId: string;
  label: string;
  groupId: string;
}

export interface AudioPermissionOptions {
  sampleRate?: number;
  channelCount?: number;
  echoCancellation?: boolean;
  noiseSuppression?: boolean;
  autoGainControl?: boolean;
  latency?: number;
}

/**
 * Request audio permissions with optimized constraints for low-latency recording
 */
export async function requestAudioPermission(
  options: AudioPermissionOptions = {}
): Promise<AudioPermissionResult> {
  // Validate environment
  if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    return {
      granted: false,
      error: 'getUserMedia not supported in this environment'
    };
  }

  try {
    // Build optimized constraints for low-latency audio
    const audioConstraints: any = {
      sampleRate: options.sampleRate || 48000,
      channelCount: options.channelCount || 1,
      echoCancellation: options.echoCancellation ?? false,
      noiseSuppression: options.noiseSuppression ?? false,
      autoGainControl: options.autoGainControl ?? false,
      // Additional constraints for better audio quality
      sampleSize: 16
    };

    // Add experimental/browser-specific constraints
    if (typeof AudioContext !== 'undefined') {
      // Experimental latency hint
      if (options.latency) {
        audioConstraints.latency = options.latency;
      }
      
      // Google Chrome specific constraints
      audioConstraints.googEchoCancellation = false;
      audioConstraints.googAutoGainControl = false;
      audioConstraints.googNoiseSuppression = false;
      audioConstraints.googHighpassFilter = false;
      audioConstraints.googTypingNoiseDetection = false;
    }

    const constraints: MediaStreamConstraints = {
      audio: audioConstraints,
      video: false
    };

    // Request permission
    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    
    // Get actual constraints that were applied
    const audioTrack = stream.getAudioTracks()[0];
    const actualConstraints = audioTrack.getConstraints();
    
    // Clean up the stream immediately (we just needed permission)
    stream.getTracks().forEach(track => track.stop());
    
    return {
      granted: true,
      constraints: actualConstraints,
      deviceCount: 1 // Will be updated by device enumeration
    };

  } catch (error: any) {
    return {
      granted: false,
      error: interpretPermissionError(error)
    };
  }
}

/**
 * Check current audio permission status without requesting
 */
export async function checkAudioPermissionStatus(): Promise<'granted' | 'denied' | 'prompt' | 'unsupported'> {
  if (typeof navigator === 'undefined' || !navigator.permissions) {
    return 'unsupported';
  }

  try {
    const permissionStatus = await navigator.permissions.query({ name: 'microphone' as PermissionName });
    return permissionStatus.state;
  } catch (error) {
    // Fallback: try to access getUserMedia to check implicitly
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach(track => track.stop());
      return 'granted';
    } catch {
      return 'denied';
    }
  }
}

/**
 * Enumerate available audio input devices
 */
export async function getAudioInputDevices(): Promise<AudioDevice[]> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
    throw new Error('Device enumeration not supported');
  }

  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
      .filter(device => device.kind === 'audioinput')
      .map(device => ({
        deviceId: device.deviceId,
        label: device.label || `Microphone ${device.deviceId.slice(0, 8)}`,
        groupId: device.groupId
      }));
  } catch (error: any) {
    throw new Error(`Failed to enumerate devices: ${error.message}`);
  }
}

/**
 * Request permission for a specific audio device
 */
export async function requestDevicePermission(
  deviceId: string,
  options: AudioPermissionOptions = {}
): Promise<AudioPermissionResult> {
  try {
    const audioConstraints: any = {
      deviceId: { exact: deviceId },
      sampleRate: options.sampleRate || 48000,
      channelCount: options.channelCount || 1,
      echoCancellation: options.echoCancellation ?? false,
      noiseSuppression: options.noiseSuppression ?? false,
      autoGainControl: options.autoGainControl ?? false
    };

    if (options.latency) {
      audioConstraints.latency = options.latency;
    }

    const constraints: MediaStreamConstraints = {
      audio: audioConstraints,
      video: false
    };

    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    const audioTrack = stream.getAudioTracks()[0];
    const actualConstraints = audioTrack.getConstraints();
    
    // Clean up
    stream.getTracks().forEach(track => track.stop());
    
    return {
      granted: true,
      constraints: actualConstraints
    };

  } catch (error: any) {
    return {
      granted: false,
      error: interpretPermissionError(error)
    };
  }
}

/**
 * Handle iOS audio activation requirement
 */
export async function activateIOSAudio(): Promise<boolean> {
  // Detect iOS
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || 
               (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  
  if (!isIOS) {
    return true; // Not iOS, no activation needed
  }

  try {
    // Create a minimal AudioContext to activate audio on iOS
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) {
      return false;
    }

    const audioContext = new AudioContextClass();
    
    // iOS requires a user gesture to unlock audio
    // This function should be called from a user interaction
    if (audioContext.state === 'suspended') {
      await audioContext.resume();
    }

    // Play a silent sound to fully activate audio
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    gainNode.gain.value = 0; // Silent
    oscillator.frequency.value = 440;
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.01); // Very brief
    
    // Clean up
    setTimeout(() => {
      audioContext.close().catch(() => {
        // Ignore cleanup errors
      });
    }, 100);

    return true;
  } catch (error) {
    console.warn('iOS audio activation failed:', error);
    return false;
  }
}

/**
 * Check if low-latency audio features are supported
 */
export function checkLowLatencySupport(): {
  audioWorklet: boolean;
  webAudio: boolean;
  constraintsAPI: boolean;
  latencyHints: boolean;
} {
  const audioWorklet = typeof AudioWorkletNode !== 'undefined';
  const webAudio = typeof AudioContext !== 'undefined' || typeof (window as any).webkitAudioContext !== 'undefined';
  const constraintsAPI = typeof navigator !== 'undefined' && 
                        !!navigator.mediaDevices && 
                        !!navigator.mediaDevices.getSupportedConstraints;
  
  let latencyHints = false;
  if (constraintsAPI) {
    const supportedConstraints = navigator.mediaDevices.getSupportedConstraints();
    latencyHints = 'latency' in supportedConstraints;
  }

  return {
    audioWorklet,
    webAudio,
    constraintsAPI,
    latencyHints
  };
}

/**
 * Interpret getUserMedia errors into user-friendly messages
 */
function interpretPermissionError(error: any): string {
  const errorName = error.name || '';
  const errorMessage = error.message || '';

  switch (errorName) {
    case 'NotAllowedError':
      return 'Microphone access denied. Please allow microphone permission in your browser settings.';
    
    case 'NotFoundError':
      return 'No microphone found. Please connect a microphone and try again.';
    
    case 'NotReadableError':
      return 'Microphone is being used by another application. Please close other apps using your microphone.';
    
    case 'OverconstrainedError':
      return 'Microphone does not support the requested audio quality. Try adjusting settings.';
    
    case 'SecurityError':
      return 'Microphone access blocked for security reasons. Please ensure you\'re using HTTPS.';
    
    case 'AbortError':
      return 'Microphone request was cancelled.';
    
    case 'TypeError':
      return 'Browser does not support microphone access.';
    
    default:
      // Try to extract useful info from the error message
      if (errorMessage.includes('Permission denied')) {
        return 'Microphone permission denied. Please allow access in browser settings.';
      }
      if (errorMessage.includes('not found')) {
        return 'Microphone not found. Please check your microphone connection.';
      }
      if (errorMessage.includes('secure origin')) {
        return 'Microphone access requires HTTPS. Please use a secure connection.';
      }
      
      return `Microphone access error: ${errorMessage || 'Unknown error'}`;
  }
}

/**
 * Create optimized audio stream with specific device and options
 */
export async function createOptimizedAudioStream(
  deviceId?: string,
  options: AudioPermissionOptions = {}
): Promise<MediaStream> {
  const audioConstraints: any = {
    ...(deviceId && { deviceId: { exact: deviceId } }),
    sampleRate: options.sampleRate || 48000,
    channelCount: options.channelCount || 1,
    echoCancellation: options.echoCancellation ?? false,
    noiseSuppression: options.noiseSuppression ?? false,
    autoGainControl: options.autoGainControl ?? false,
    // Additional low-latency hints
    googEchoCancellation: false,
    googAutoGainControl: false,
    googNoiseSuppression: false,
    googHighpassFilter: false
  };

  if (options.latency) {
    audioConstraints.latency = options.latency;
  }

  const constraints: MediaStreamConstraints = {
    audio: audioConstraints,
    video: false
  };

  try {
    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    return stream;
  } catch (error: any) {
    throw new Error(interpretPermissionError(error));
  }
}