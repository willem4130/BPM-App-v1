/**
 * AudioFileProcessor
 * 
 * Processes audio files for tempo detection.
 * Decodes audio files into AudioBuffer for analysis.
 * Supports various audio formats through Web Audio API.
 */

import type { TempoData } from './AudioWorkletManager';

export interface ProcessingProgress {
  stage: 'loading' | 'decoding' | 'analyzing' | 'complete';
  progress: number; // 0-100
  message: string;
}

export interface FileProcessingResult {
  fileName: string;
  duration: number; // in seconds
  sampleRate: number;
  numberOfChannels: number;
  tempoData: TempoData[];
  averageBPM: number;
  sections: TempoSection[];
}

export interface TempoSection {
  startTime: number;
  endTime: number;
  bpm: number;
  confidence: number;
  label?: string; // e.g., "Intro", "Verse", "Chorus"
}

export class AudioFileProcessor {
  private audioContext: AudioContext | null = null;
  private isProcessing = false;
  private abortController: AbortController | null = null;

  constructor() {
    // Initialize AudioContext lazily
  }

  /**
   * Initialize or get existing AudioContext
   */
  private getAudioContext(): AudioContext {
    if (!this.audioContext) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      this.audioContext = new AudioContextClass();
    }
    return this.audioContext;
  }

  /**
   * Process an audio file for tempo detection
   */
  async processFile(
    file: File,
    onProgress?: (progress: ProcessingProgress) => void
  ): Promise<FileProcessingResult> {
    if (this.isProcessing) {
      throw new Error('Already processing a file');
    }

    this.isProcessing = true;
    this.abortController = new AbortController();

    try {
      // Stage 1: Load file
      onProgress?.({
        stage: 'loading',
        progress: 0,
        message: 'Loading audio file...'
      });

      const arrayBuffer = await this.loadFile(file);
      
      if (this.abortController.signal.aborted) {
        throw new Error('Processing cancelled');
      }

      onProgress?.({
        stage: 'loading',
        progress: 100,
        message: 'File loaded successfully'
      });

      // Stage 2: Decode audio
      onProgress?.({
        stage: 'decoding',
        progress: 0,
        message: 'Decoding audio data...'
      });

      const audioBuffer = await this.decodeAudio(arrayBuffer);
      
      if (this.abortController.signal.aborted) {
        throw new Error('Processing cancelled');
      }

      onProgress?.({
        stage: 'decoding',
        progress: 100,
        message: 'Audio decoded successfully'
      });

      // Stage 3: Analyze tempo
      onProgress?.({
        stage: 'analyzing',
        progress: 0,
        message: 'Analyzing tempo...'
      });

      const result = await this.analyzeAudioBuffer(
        audioBuffer,
        file.name,
        (progress) => {
          onProgress?.({
            stage: 'analyzing',
            progress,
            message: `Analyzing tempo... ${progress}%`
          });
        }
      );

      onProgress?.({
        stage: 'complete',
        progress: 100,
        message: 'Analysis complete!'
      });

      return result;

    } finally {
      this.isProcessing = false;
      this.abortController = null;
    }
  }

  /**
   * Cancel ongoing processing
   */
  cancelProcessing(): void {
    if (this.abortController) {
      this.abortController.abort();
    }
  }

  /**
   * Load file into ArrayBuffer
   */
  private async loadFile(file: File): Promise<ArrayBuffer> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = (e) => {
        if (e.target?.result instanceof ArrayBuffer) {
          resolve(e.target.result);
        } else {
          reject(new Error('Failed to read file as ArrayBuffer'));
        }
      };
      
      reader.onerror = () => {
        reject(new Error('Failed to read file'));
      };
      
      reader.readAsArrayBuffer(file);
    });
  }

  /**
   * Decode audio data using Web Audio API
   */
  private async decodeAudio(arrayBuffer: ArrayBuffer): Promise<AudioBuffer> {
    const context = this.getAudioContext();
    
    try {
      // Modern promise-based API
      return await context.decodeAudioData(arrayBuffer);
    } catch (error) {
      // Fallback to callback-based API for older browsers
      return new Promise((resolve, reject) => {
        context.decodeAudioData(
          arrayBuffer,
          (buffer) => resolve(buffer),
          (error) => reject(error)
        );
      });
    }
  }

  /**
   * Analyze AudioBuffer for tempo
   */
  private async analyzeAudioBuffer(
    audioBuffer: AudioBuffer,
    fileName: string,
    onProgress?: (progress: number) => void
  ): Promise<FileProcessingResult> {
    const sampleRate = audioBuffer.sampleRate;
    const duration = audioBuffer.duration;
    const channelData = audioBuffer.getChannelData(0); // Use first channel for analysis
    
    // Divide audio into chunks for analysis
    const chunkDuration = 2; // Analyze 2-second chunks
    const chunkSize = Math.floor(sampleRate * chunkDuration);
    const numChunks = Math.ceil(channelData.length / chunkSize);
    
    const tempoData: TempoData[] = [];
    const sections: TempoSection[] = [];
    
    // Process each chunk
    for (let i = 0; i < numChunks; i++) {
      if (this.abortController?.signal.aborted) {
        throw new Error('Processing cancelled');
      }

      const startIdx = i * chunkSize;
      const endIdx = Math.min(startIdx + chunkSize, channelData.length);
      const chunk = channelData.slice(startIdx, endIdx);
      
      // Analyze chunk for tempo
      const chunkTempo = await this.analyzeChunk(chunk, sampleRate);
      
      if (chunkTempo.bpm > 0) {
        const startTime = startIdx / sampleRate;
        const endTime = endIdx / sampleRate;
        
        tempoData.push({
          bpm: chunkTempo.bpm,
          confidence: chunkTempo.confidence,
          processingTime: chunkTempo.processingTime || 0,
          bufferFilled: true,
          intervalCount: chunkTempo.intervalCount || 1
        });
        
        // Create or extend section
        if (sections.length === 0 || 
            Math.abs(sections[sections.length - 1].bpm - chunkTempo.bpm) > 5) {
          // New section if BPM changes significantly
          sections.push({
            startTime,
            endTime,
            bpm: chunkTempo.bpm,
            confidence: chunkTempo.confidence
          });
        } else {
          // Extend current section
          const currentSection = sections[sections.length - 1];
          currentSection.endTime = endTime;
          // Update average BPM for section
          const sectionDuration = currentSection.endTime - currentSection.startTime;
          const newDuration = endTime - startTime;
          currentSection.bpm = (
            (currentSection.bpm * sectionDuration + chunkTempo.bpm * newDuration) /
            (sectionDuration + newDuration)
          );
        }
      }
      
      // Report progress
      const progress = Math.round((i + 1) / numChunks * 100);
      onProgress?.(progress);
    }
    
    // Calculate average BPM
    const averageBPM = tempoData.length > 0
      ? tempoData.reduce((sum, t) => sum + t.bpm, 0) / tempoData.length
      : 0;
    
    // Label sections (basic heuristic)
    this.labelSections(sections, duration);
    
    return {
      fileName,
      duration,
      sampleRate,
      numberOfChannels: audioBuffer.numberOfChannels,
      tempoData,
      averageBPM: Math.round(averageBPM * 100) / 100,
      sections
    };
  }

  /**
   * Analyze a chunk of audio for tempo
   */
  private async analyzeChunk(
    audioData: Float32Array,
    sampleRate: number
  ): Promise<TempoData> {
    // Onset detection using spectral flux
    const onsets = this.detectOnsets(audioData, sampleRate);
    
    if (onsets.length < 4) {
      // Not enough onsets for reliable tempo detection
      return {
        bpm: 0,
        confidence: 0,
        processingTime: 0,
        bufferFilled: false,
        intervalCount: 0
      };
    }
    
    // Calculate intervals between onsets
    const intervals: number[] = [];
    for (let i = 1; i < onsets.length; i++) {
      intervals.push(onsets[i] - onsets[i - 1]);
    }
    
    // Find most common interval (tempo)
    const tempo = this.calculateTempoFromIntervals(intervals, sampleRate);
    
    return tempo;
  }

  /**
   * Detect onsets in audio data using spectral flux
   */
  private detectOnsets(audioData: Float32Array, sampleRate: number): number[] {
    const windowSize = 2048;
    const hopSize = windowSize / 2;
    const onsets: number[] = [];
    
    // Simple energy-based onset detection
    let previousEnergy = 0;
    
    for (let i = 0; i < audioData.length - windowSize; i += hopSize) {
      const window = audioData.slice(i, i + windowSize);
      
      // Calculate energy
      const energy = window.reduce((sum, sample) => sum + sample * sample, 0);
      
      // Detect onset (energy increase)
      if (energy > previousEnergy * 1.5 && energy > 0.01) {
        onsets.push(i);
      }
      
      previousEnergy = energy;
    }
    
    return onsets;
  }

  /**
   * Calculate tempo from onset intervals
   */
  private calculateTempoFromIntervals(
    intervals: number[],
    sampleRate: number
  ): TempoData {
    if (intervals.length === 0) {
      return { bpm: 0, confidence: 0, processingTime: 0, bufferFilled: false, intervalCount: 0 };
    }
    
    // Convert intervals to BPMs
    const bpms = intervals.map(interval => {
      const seconds = interval / sampleRate;
      return 60 / seconds;
    });
    
    // Filter to reasonable BPM range (60-180)
    const validBpms = bpms.filter(bpm => bpm >= 60 && bpm <= 180);
    
    if (validBpms.length === 0) {
      // Try doubling/halving
      const doubled = bpms.map(b => b * 2).filter(bpm => bpm >= 60 && bpm <= 180);
      const halved = bpms.map(b => b / 2).filter(bpm => bpm >= 60 && bpm <= 180);
      
      if (doubled.length > halved.length) {
        validBpms.push(...doubled);
      } else if (halved.length > 0) {
        validBpms.push(...halved);
      }
    }
    
    if (validBpms.length === 0) {
      return { bpm: 0, confidence: 0, processingTime: 0, bufferFilled: false, intervalCount: 0 };
    }
    
    // Calculate average BPM
    const avgBpm = validBpms.reduce((sum, bpm) => sum + bpm, 0) / validBpms.length;
    
    // Calculate confidence based on consistency
    const variance = validBpms.reduce((sum, bpm) => sum + Math.pow(bpm - avgBpm, 2), 0) / validBpms.length;
    const stdDev = Math.sqrt(variance);
    const confidence = Math.max(0, 1 - (stdDev / avgBpm));
    
    return {
      bpm: Math.round(avgBpm * 100) / 100,
      confidence: Math.round(confidence * 100) / 100,
      processingTime: 0,
      bufferFilled: true,
      intervalCount: intervals.length
    };
  }

  /**
   * Label sections based on position in song
   */
  private labelSections(sections: TempoSection[], duration: number): void {
    if (sections.length === 0) return;
    
    // Simple heuristic labeling
    sections.forEach((section, index) => {
      const position = section.startTime / duration;
      
      if (position < 0.1) {
        section.label = 'Intro';
      } else if (position > 0.9) {
        section.label = 'Outro';
      } else if (index % 2 === 0) {
        section.label = `Verse ${Math.floor(index / 2) + 1}`;
      } else {
        section.label = `Chorus ${Math.floor(index / 2) + 1}`;
      }
    });
  }

  /**
   * Clean up resources
   */
  dispose(): void {
    this.cancelProcessing();
    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }
  }
}

export default AudioFileProcessor;