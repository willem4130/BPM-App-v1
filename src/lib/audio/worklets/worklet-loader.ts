/**
 * AudioWorklet Loader Module
 * 
 * Handles loading and registration of AudioWorklet processors
 * with proper error handling and fallback mechanisms
 */

export interface WorkletLoadOptions {
  maxRetries?: number;
  retryDelayMs?: number;
  timeoutMs?: number;
}

export interface WorkletProcessorInfo {
  name: string;
  url: string;
  isLoaded: boolean;
  loadTime?: number;
  error?: string;
}

export class WorkletLoader {
  private static instance: WorkletLoader;
  private loadedProcessors: Map<string, WorkletProcessorInfo> = new Map();
  private loadingPromises: Map<string, Promise<void>> = new Map();

  private constructor() {}

  static getInstance(): WorkletLoader {
    if (!WorkletLoader.instance) {
      WorkletLoader.instance = new WorkletLoader();
    }
    return WorkletLoader.instance;
  }

  /**
   * Check if AudioWorklet is supported
   */
  static isAudioWorkletSupported(): boolean {
    return (
      typeof AudioContext !== 'undefined' &&
      AudioContext.prototype.audioWorklet !== undefined &&
      typeof AudioWorkletNode !== 'undefined'
    );
  }

  /**
   * Load a worklet processor from URL or blob
   */
  async loadWorklet(
    audioContext: AudioContext,
    processorName: string,
    processorUrl: string,
    options: WorkletLoadOptions = {}
  ): Promise<void> {
    const {
      maxRetries = 3,
      retryDelayMs = 1000,
      timeoutMs = 10000
    } = options;

    // Return existing promise if already loading
    const existingPromise = this.loadingPromises.get(processorName);
    if (existingPromise) {
      return existingPromise;
    }

    // Return immediately if already loaded
    const existing = this.loadedProcessors.get(processorName);
    if (existing?.isLoaded) {
      return;
    }

    const loadPromise = this._loadWorkletWithRetry(
      audioContext,
      processorName,
      processorUrl,
      maxRetries,
      retryDelayMs,
      timeoutMs
    );

    this.loadingPromises.set(processorName, loadPromise);

    try {
      await loadPromise;
    } finally {
      this.loadingPromises.delete(processorName);
    }
  }

  /**
   * Load worklet processor from inline code
   */
  async loadWorkletFromCode(
    audioContext: AudioContext,
    processorName: string,
    processorCode: string,
    options: WorkletLoadOptions = {}
  ): Promise<void> {
    // Create blob URL from processor code
    const blob = new Blob([processorCode], { type: 'application/javascript' });
    const blobUrl = URL.createObjectURL(blob);

    try {
      await this.loadWorklet(audioContext, processorName, blobUrl, options);
      
      // Store processor info with blob URL
      const processorInfo = this.loadedProcessors.get(processorName);
      if (processorInfo) {
        processorInfo.url = `blob:${processorCode.slice(0, 50)}...`;
      }
    } finally {
      // Clean up blob URL after loading
      URL.revokeObjectURL(blobUrl);
    }
  }

  /**
   * Load the tempo processor specifically
   */
  async loadTempoProcessor(
    audioContext: AudioContext,
    options: WorkletLoadOptions = {}
  ): Promise<void> {
    const processorName = 'tempo-processor';
    
    // Try to load from public worklets directory first
    const publicUrl = '/worklets/tempo-processor.js';
    
    try {
      await this.loadWorklet(audioContext, processorName, publicUrl, options);
    } catch (error) {
      // Fallback to inline processor if public URL fails
      console.warn('Failed to load tempo processor from public URL, using inline code:', error);
      
      // Import the processor code dynamically
      const processorCode = await this._getInlineTempoProcessorCode();
      await this.loadWorkletFromCode(audioContext, processorName, processorCode, options);
    }
  }

  /**
   * Get processor info
   */
  getProcessorInfo(processorName: string): WorkletProcessorInfo | undefined {
    return this.loadedProcessors.get(processorName);
  }

  /**
   * Get all loaded processors
   */
  getAllProcessors(): WorkletProcessorInfo[] {
    return Array.from(this.loadedProcessors.values());
  }

  /**
   * Check if a processor is loaded
   */
  isProcessorLoaded(processorName: string): boolean {
    return this.loadedProcessors.get(processorName)?.isLoaded ?? false;
  }

  /**
   * Unload a processor (marks as unloaded, doesn't remove from AudioContext)
   */
  unloadProcessor(processorName: string): void {
    const processor = this.loadedProcessors.get(processorName);
    if (processor) {
      processor.isLoaded = false;
    }
  }

  /**
   * Clear all processor records
   */
  clear(): void {
    this.loadedProcessors.clear();
    this.loadingPromises.clear();
  }

  /**
   * Internal method to load worklet with retry logic
   */
  private async _loadWorkletWithRetry(
    audioContext: AudioContext,
    processorName: string,
    processorUrl: string,
    maxRetries: number,
    retryDelayMs: number,
    timeoutMs: number
  ): Promise<void> {
    const startTime = performance.now();
    let lastError: Error | undefined;

    // Initialize processor info
    const processorInfo: WorkletProcessorInfo = {
      name: processorName,
      url: processorUrl,
      isLoaded: false
    };
    this.loadedProcessors.set(processorName, processorInfo);

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        // Create timeout promise
        const timeoutPromise = new Promise<never>((_, reject) => {
          setTimeout(() => reject(new Error(`Worklet load timeout after ${timeoutMs}ms`)), timeoutMs);
        });

        // Load worklet with timeout
        await Promise.race([
          audioContext.audioWorklet.addModule(processorUrl),
          timeoutPromise
        ]);

        // Success - update processor info
        const loadTime = performance.now() - startTime;
        processorInfo.isLoaded = true;
        processorInfo.loadTime = loadTime;
        delete processorInfo.error;

        console.log(`✅ Worklet '${processorName}' loaded successfully in ${loadTime.toFixed(2)}ms`);
        return;

      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        console.warn(`⚠️ Worklet load attempt ${attempt + 1} failed:`, lastError.message);

        // Don't retry on the last attempt
        if (attempt < maxRetries) {
          await this._delay(retryDelayMs);
        }
      }
    }

    // All attempts failed
    processorInfo.error = lastError?.message ?? 'Unknown error';
    processorInfo.isLoaded = false;

    throw new Error(`Failed to load worklet '${processorName}' after ${maxRetries + 1} attempts: ${lastError?.message}`);
  }

  /**
   * Get inline tempo processor code as fallback
   */
  private async _getInlineTempoProcessorCode(): Promise<string> {
    // This is a simplified version of the tempo processor for inline use
    return `
/**
 * Inline Tempo Processor - Fallback Implementation
 */
class TempoProcessor extends AudioWorkletProcessor {
    constructor() {
        super();
        
        // Simplified state for fallback
        this.previousEnergy = 0;
        this.lastOnsetTime = 0;
        this.beatIntervals = [];
        this.maxHistory = 8;
        this.adaptiveThreshold = 0.015;
        this.maxPeak = 0;
        
        this.port.postMessage({
            type: 'status',
            message: 'Inline TempoProcessor initialized (fallback)',
            timestamp: currentTime
        });
    }
    
    static get parameterDescriptors() {
        return [
            { name: 'sensitivity', defaultValue: 0.3, minValue: 0.1, maxValue: 0.9 },
            { name: 'stabilityFactor', defaultValue: 0.5, minValue: 0.2, maxValue: 0.8 }
        ];
    }
    
    process(inputs, outputs, parameters) {
        try {
            const input = inputs[0];
            if (!input || !input[0]) return true;
            
            const inputChannel = input[0];
            const sensitivity = parameters.sensitivity[0];
            
            // Simple energy calculation
            let energy = 0;
            for (let i = 0; i < inputChannel.length; i++) {
                energy += inputChannel[i] * inputChannel[i];
            }
            energy = Math.sqrt(energy / inputChannel.length);
            
            // Adaptive threshold
            if (energy > this.maxPeak) {
                this.maxPeak = energy;
            } else {
                this.maxPeak *= 0.995;
            }
            
            const threshold = Math.max(this.adaptiveThreshold, this.maxPeak * sensitivity);
            const energyFlux = Math.max(0, energy - this.previousEnergy);
            
            // Onset detection
            if (energyFlux > threshold && energy > threshold * 0.5) {
                const currentTime = performance.now();
                
                if (currentTime - this.lastOnsetTime > 200) { // Min 200ms interval
                    if (this.lastOnsetTime > 0) {
                        const interval = currentTime - this.lastOnsetTime;
                        if (interval >= 200 && interval <= 2000) {
                            this.beatIntervals.push(interval);
                            if (this.beatIntervals.length > this.maxHistory) {
                                this.beatIntervals.shift();
                            }
                            
                            // Calculate BPM
                            if (this.beatIntervals.length >= 2) {
                                const avgInterval = this.beatIntervals.reduce((a, b) => a + b) / this.beatIntervals.length;
                                const bpm = 60000 / avgInterval;
                                
                                this.port.postMessage({
                                    type: 'update',
                                    data: {
                                        bpm: bpm,
                                        confidence: Math.min(100, this.beatIntervals.length * 20),
                                        processingTime: 1,
                                        bufferFilled: true,
                                        intervalCount: this.beatIntervals.length
                                    }
                                });
                            }
                        }
                    }
                    this.lastOnsetTime = currentTime;
                }
            }
            
            this.previousEnergy = energy * 0.9;
            return true;
            
        } catch (error) {
            this.port.postMessage({
                type: 'error',
                message: error.message,
                timestamp: currentTime
            });
            return true;
        }
    }
}

registerProcessor('tempo-processor', TempoProcessor);
    `.trim();
  }

  /**
   * Utility delay function
   */
  private _delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

/**
 * Convenience function to get worklet loader instance
 */
export function getWorkletLoader(): WorkletLoader {
  return WorkletLoader.getInstance();
}

/**
 * Convenience function to check AudioWorklet support
 */
export function isAudioWorkletSupported(): boolean {
  return WorkletLoader.isAudioWorkletSupported();
}