/**
 * AudioWorklet Processor for Real-time Tempo Detection
 * 
 * Features:
 * - Circular buffer for continuous audio stream
 * - Low-latency onset detection
 * - Real-time BPM calculation
 * - Memory-optimized for minimal garbage collection
 * - Adaptive threshold for various input levels
 */

class TempoProcessor extends AudioWorkletProcessor {
    constructor() {
        super();
        
        // Circular buffer for audio analysis (4096 samples = ~85ms at 48kHz)
        this.bufferSize = 4096;
        this.audioBuffer = new Float32Array(this.bufferSize);
        this.bufferIndex = 0;
        this.bufferFilled = false;
        
        // Onset detection state
        this.previousEnergy = 0;
        this.energyHistory = new Float32Array(8); // Last 8 energy values
        this.energyIndex = 0;
        this.adaptiveThreshold = 0.015;
        this.peakDecay = 0.95;
        this.maxPeak = 0;
        
        // Tempo detection state
        this.lastOnsetTime = 0;
        this.beatIntervals = new Float32Array(8); // Fixed-size for GC optimization
        this.intervalIndex = 0;
        this.intervalCount = 0;
        this.currentBPM = 0;
        this.confidence = 0;
        
        // Processing metrics
        this.processingStartTime = 0;
        this.sampleRate = 48000; // Will be updated in process()
        
        // Constants for optimization
        this.MIN_INTERVAL_MS = 200;  // 300 BPM max
        this.MAX_INTERVAL_MS = 2000; // 30 BPM min
        this.OUTLIER_THRESHOLD = 0.35; // 35% deviation allowed
        this.CONFIDENCE_DECAY = 0.98;
        this.MS_TO_SECONDS = 1000;
        this.SECONDS_TO_MS = 1000;
        this.SECONDS_IN_MINUTE = 60;
        
        // Message throttling to prevent overload
        this.lastMessageTime = 0;
        this.messageThrottleMs = 50; // Max 20 messages/second
        
        this.port.postMessage({
            type: 'status',
            message: 'TempoProcessor initialized',
            timestamp: currentTime
        });
    }
    
    static get parameterDescriptors() {
        return [
            {
                name: 'sensitivity',
                defaultValue: 0.3,
                minValue: 0.1,
                maxValue: 0.9
            },
            {
                name: 'stabilityFactor',
                defaultValue: 0.5,
                minValue: 0.2,
                maxValue: 0.8
            }
        ];
    }
    
    process(inputs, outputs, parameters) {
        this.processingStartTime = performance.now();
        
        try {
            const input = inputs[0];
            if (!input || !input[0]) {
                return true;
            }
            
            const inputChannel = input[0];
            const bufferLength = inputChannel.length;
            
            // Update sample rate from context
            this.sampleRate = sampleRate;
            
            // Process audio samples into circular buffer
            this.fillCircularBuffer(inputChannel);
            
            // Only analyze if buffer is filled
            if (this.bufferFilled) {
                // Get current parameters
                const sensitivity = parameters.sensitivity[0];
                const stabilityFactor = parameters.stabilityFactor[0];
                
                // Perform onset detection
                const onset = this.detectOnset(sensitivity);
                
                if (onset) {
                    this.processOnset(stabilityFactor);
                }
            }
            
            // Send periodic updates (throttled)
            this.sendThrottledUpdate();
            
            return true;
            
        } catch (error) {
            this.port.postMessage({
                type: 'error',
                message: `Processing error: ${error.message}`,
                timestamp: currentTime
            });
            return true; // Continue processing even on error
        }
    }
    
    /**
     * Fill circular buffer with incoming audio samples
     */
    fillCircularBuffer(inputChannel) {
        const bufferLength = inputChannel.length;
        
        for (let i = 0; i < bufferLength; i++) {
            this.audioBuffer[this.bufferIndex] = inputChannel[i];
            this.bufferIndex = (this.bufferIndex + 1) % this.bufferSize;
            
            // Mark buffer as filled when we complete first cycle
            if (!this.bufferFilled && this.bufferIndex === 0) {
                this.bufferFilled = true;
            }
        }
    }
    
    /**
     * Detect onset using spectral flux and adaptive thresholding
     */
    detectOnset(sensitivity) {
        // Calculate RMS energy from circular buffer
        let energy = 0;
        for (let i = 0; i < this.bufferSize; i++) {
            const sample = this.audioBuffer[i];
            energy += sample * sample;
        }
        energy = Math.sqrt(energy / this.bufferSize);
        
        // Update energy history
        this.energyHistory[this.energyIndex] = energy;
        this.energyIndex = (this.energyIndex + 1) % this.energyHistory.length;
        
        // Calculate energy flux (derivative)
        const energyFlux = Math.max(0, energy - this.previousEnergy);
        
        // Update adaptive threshold based on recent peak
        if (energy > this.maxPeak) {
            this.maxPeak = energy;
        } else {
            this.maxPeak *= this.peakDecay;
        }
        
        // Sensitivity-adjusted threshold
        const threshold = Math.max(
            this.adaptiveThreshold,
            this.maxPeak * sensitivity
        );
        
        // Onset detection: energy flux exceeds threshold
        const isOnset = energyFlux > threshold && energy > (threshold * 0.5);
        
        // Update previous energy with decay
        this.previousEnergy = energy * 0.9;
        
        return isOnset;
    }
    
    /**
     * Process detected onset for tempo calculation
     */
    processOnset(stabilityFactor) {
        const currentTime = performance.now();
        
        // Prevent too frequent onsets
        if (currentTime - this.lastOnsetTime < this.MIN_INTERVAL_MS) {
            return;
        }
        
        // Calculate interval
        if (this.lastOnsetTime > 0) {
            const interval = currentTime - this.lastOnsetTime;
            
            // Validate interval range
            if (interval >= this.MIN_INTERVAL_MS && interval <= this.MAX_INTERVAL_MS) {
                
                // Check for outliers if we have history
                const isOutlier = this.isOutlierInterval(interval, stabilityFactor);
                
                if (!isOutlier) {
                    // Add to interval history (circular buffer)
                    this.beatIntervals[this.intervalIndex] = interval;
                    this.intervalIndex = (this.intervalIndex + 1) % this.beatIntervals.length;
                    this.intervalCount = Math.min(this.intervalCount + 1, this.beatIntervals.length);
                    
                    // Calculate BPM from weighted average
                    this.calculateBPM();
                }
            }
        }
        
        this.lastOnsetTime = currentTime;
        
        // Send immediate onset notification
        this.port.postMessage({
            type: 'onset',
            data: {
                time: currentTime,
                interval: this.lastOnsetTime > 0 ? currentTime - this.lastOnsetTime : 0,
                bpm: this.currentBPM,
                confidence: this.confidence
            }
        });
    }
    
    /**
     * Check if interval is an outlier based on recent history
     */
    isOutlierInterval(interval, stabilityFactor) {
        if (this.intervalCount < 2) {
            return false;
        }
        
        // Calculate average of recent intervals
        let sum = 0;
        const count = Math.min(this.intervalCount, this.beatIntervals.length);
        
        for (let i = 0; i < count; i++) {
            sum += this.beatIntervals[i];
        }
        const average = sum / count;
        
        // Calculate deviation percentage
        const deviation = Math.abs(interval - average) / average;
        
        // Stability factor affects outlier threshold (higher = stricter)
        const threshold = this.OUTLIER_THRESHOLD * (1 - stabilityFactor * 0.5);
        
        return deviation > threshold;
    }
    
    /**
     * Calculate BPM using weighted average of recent intervals
     */
    calculateBPM() {
        if (this.intervalCount < 2) {
            return;
        }
        
        const count = Math.min(this.intervalCount, this.beatIntervals.length);
        let weightedSum = 0;
        let weightSum = 0;
        
        // Apply exponential weights (more recent = higher weight)
        for (let i = 0; i < count; i++) {
            const age = (count - i);
            const weight = Math.pow(1.5, i); // More recent beats weighted higher
            
            weightedSum += this.beatIntervals[i] * weight;
            weightSum += weight;
        }
        
        const averageInterval = weightedSum / weightSum;
        this.currentBPM = (this.SECONDS_IN_MINUTE * this.SECONDS_TO_MS) / averageInterval;
        
        // Calculate confidence based on interval consistency
        this.calculateConfidence(averageInterval, count);
    }
    
    /**
     * Calculate confidence based on interval variance
     */
    calculateConfidence(averageInterval, count) {
        if (count < 2) {
            this.confidence = 0;
            return;
        }
        
        // Calculate variance
        let variance = 0;
        for (let i = 0; i < count; i++) {
            const diff = this.beatIntervals[i] - averageInterval;
            variance += diff * diff;
        }
        variance /= count;
        
        const stdDev = Math.sqrt(variance);
        const coefficientOfVariation = stdDev / averageInterval;
        
        // Convert to confidence percentage (100% = perfectly consistent)
        const newConfidence = Math.max(0, Math.min(100, 100 - (coefficientOfVariation * 100)));
        
        // Apply decay to smooth confidence changes
        this.confidence = this.confidence * this.CONFIDENCE_DECAY + newConfidence * (1 - this.CONFIDENCE_DECAY);
    }
    
    /**
     * Send throttled updates to prevent message overload
     */
    sendThrottledUpdate() {
        const currentTime = performance.now();
        
        if (currentTime - this.lastMessageTime >= this.messageThrottleMs) {
            const processingTime = currentTime - this.processingStartTime;
            
            this.port.postMessage({
                type: 'update',
                data: {
                    bpm: this.currentBPM,
                    confidence: this.confidence,
                    processingTime: processingTime,
                    bufferFilled: this.bufferFilled,
                    intervalCount: this.intervalCount,
                    threshold: this.adaptiveThreshold,
                    maxPeak: this.maxPeak
                }
            });
            
            this.lastMessageTime = currentTime;
        }
    }
}

// Register the processor
registerProcessor('tempo-processor', TempoProcessor);