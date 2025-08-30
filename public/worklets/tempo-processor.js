/**
 * AudioWorklet Processor for Real-time Tempo Detection - Public Version
 * 
 * This is the production version of the tempo processor that gets served
 * statically from the /public/worklets/ directory. It contains the same
 * functionality as the module version but as a standalone worklet file.
 * 
 * Features:
 * - Circular buffer for continuous audio stream processing
 * - Low-latency onset detection with adaptive thresholding
 * - Real-time BPM calculation with weighted averaging
 * - Memory-optimized design to minimize garbage collection
 * - Configurable sensitivity and stability parameters
 * - Message throttling to prevent main thread overload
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
        this.energyHistory = new Float32Array(8); // Last 8 energy values for smoothing
        this.energyIndex = 0;
        this.adaptiveThreshold = 0.015; // Base threshold for onset detection
        this.peakDecay = 0.995; // Peak decay rate for adaptive thresholding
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
        this.sampleRate = 48000; // Will be updated from global sampleRate
        
        // Constants for optimization (avoid repeated calculations)
        this.MIN_INTERVAL_MS = 200;  // 300 BPM maximum
        this.MAX_INTERVAL_MS = 2000; // 30 BPM minimum
        this.OUTLIER_THRESHOLD = 0.35; // 35% deviation allowed for outlier detection
        this.CONFIDENCE_DECAY = 0.98; // Confidence smoothing factor
        this.MS_TO_SECONDS = 1000;
        this.SECONDS_TO_MS = 1000;
        this.SECONDS_IN_MINUTE = 60;
        
        // Message throttling to prevent main thread overload
        this.lastMessageTime = 0;
        this.messageThrottleMs = 50; // Maximum 20 messages per second
        
        // Performance monitoring
        this.frameCounter = 0;
        this.totalProcessingTime = 0;
        
        // Send initialization confirmation
        this.port.postMessage({
            type: 'status',
            message: 'TempoProcessor initialized successfully',
            timestamp: currentTime,
            config: {
                bufferSize: this.bufferSize,
                sampleRate: this.sampleRate,
                minInterval: this.MIN_INTERVAL_MS,
                maxInterval: this.MAX_INTERVAL_MS
            }
        });
    }
    
    static get parameterDescriptors() {
        return [
            {
                name: 'sensitivity',
                defaultValue: 0.3,
                minValue: 0.1,
                maxValue: 0.9,
                automationRate: 'k-rate' // Control rate for efficiency
            },
            {
                name: 'stabilityFactor',
                defaultValue: 0.5,
                minValue: 0.2,
                maxValue: 0.8,
                automationRate: 'k-rate'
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
            
            // Update sample rate from the global AudioWorklet context
            this.sampleRate = sampleRate;
            
            // Fill circular buffer with incoming audio samples
            this.fillCircularBuffer(inputChannel);
            
            // Only perform analysis if buffer is sufficiently filled
            if (this.bufferFilled) {
                // Get current parameter values (k-rate)
                const sensitivity = parameters.sensitivity[0];
                const stabilityFactor = parameters.stabilityFactor[0];
                
                // Perform onset detection
                const onsetDetected = this.detectOnset(sensitivity);
                
                if (onsetDetected) {
                    this.processOnset(stabilityFactor);
                }
            }
            
            // Send periodic updates (throttled to prevent overload)
            this.sendThrottledUpdate();
            
            // Update performance metrics
            this.updatePerformanceMetrics();
            
            return true; // Continue processing
            
        } catch (error) {
            // Handle errors gracefully and continue processing
            this.port.postMessage({
                type: 'error',
                message: `Processing error: ${error.message}`,
                timestamp: currentTime,
                frameCount: this.frameCounter
            });
            return true;
        }
    }
    
    /**
     * Fill circular buffer with incoming audio samples
     * Optimized for minimal CPU overhead
     */
    fillCircularBuffer(inputChannel) {
        const bufferLength = inputChannel.length;
        
        for (let i = 0; i < bufferLength; i++) {
            this.audioBuffer[this.bufferIndex] = inputChannel[i];
            this.bufferIndex = (this.bufferIndex + 1) % this.bufferSize;
            
            // Mark buffer as filled when we complete the first full cycle
            if (!this.bufferFilled && this.bufferIndex === 0) {
                this.bufferFilled = true;
            }
        }
    }
    
    /**
     * Detect onset using energy-based spectral flux method
     * with adaptive thresholding for varying input levels
     */
    detectOnset(sensitivity) {
        // Calculate RMS energy from the circular buffer
        let energy = 0;
        for (let i = 0; i < this.bufferSize; i++) {
            const sample = this.audioBuffer[i];
            energy += sample * sample;
        }
        energy = Math.sqrt(energy / this.bufferSize);
        
        // Update energy history for smoothing (circular buffer)
        this.energyHistory[this.energyIndex] = energy;
        this.energyIndex = (this.energyIndex + 1) % this.energyHistory.length;
        
        // Calculate spectral flux (positive energy derivative)
        const energyFlux = Math.max(0, energy - this.previousEnergy);
        
        // Update adaptive threshold based on peak tracking
        if (energy > this.maxPeak) {
            this.maxPeak = energy;
        } else {
            this.maxPeak *= this.peakDecay; // Gradual decay of peak level
        }
        
        // Calculate sensitivity-adjusted threshold
        const adaptiveThreshold = Math.max(
            this.adaptiveThreshold, // Minimum threshold
            this.maxPeak * sensitivity // Dynamic threshold based on recent peaks
        );
        
        // Onset detection criteria:
        // 1. Energy flux exceeds threshold (transient detection)
        // 2. Current energy is substantial (avoid noise)
        const isOnset = energyFlux > adaptiveThreshold && 
                       energy > (adaptiveThreshold * 0.5);
        
        // Update previous energy with slight decay for stability
        this.previousEnergy = energy * 0.9;
        
        return isOnset;
    }
    
    /**
     * Process detected onset for tempo calculation
     */
    processOnset(stabilityFactor) {
        const currentTime = performance.now();
        
        // Prevent processing onsets that are too close together
        if (currentTime - this.lastOnsetTime < this.MIN_INTERVAL_MS) {
            return;
        }
        
        // Send immediate onset notification to main thread
        this.port.postMessage({
            type: 'onset',
            data: {
                time: currentTime,
                interval: this.lastOnsetTime > 0 ? currentTime - this.lastOnsetTime : 0,
                bpm: this.currentBPM,
                confidence: this.confidence,
                energy: this.maxPeak
            }
        });
        
        // Update tempo calculation if we have a previous onset
        if (this.lastOnsetTime > 0) {
            const interval = currentTime - this.lastOnsetTime;
            
            // Validate interval is within reasonable tempo range
            if (interval >= this.MIN_INTERVAL_MS && interval <= this.MAX_INTERVAL_MS) {
                
                // Check for outliers based on recent tempo history
                const isOutlier = this.isOutlierInterval(interval, stabilityFactor);
                
                if (!isOutlier) {
                    // Add interval to circular buffer history
                    this.beatIntervals[this.intervalIndex] = interval;
                    this.intervalIndex = (this.intervalIndex + 1) % this.beatIntervals.length;
                    this.intervalCount = Math.min(this.intervalCount + 1, this.beatIntervals.length);
                    
                    // Calculate new BPM from weighted average
                    this.calculateBPM();
                }
            }
        }
        
        this.lastOnsetTime = currentTime;
    }
    
    /**
     * Determine if an interval is an outlier based on recent tempo history
     * Uses stability factor to control how strict the outlier detection is
     */
    isOutlierInterval(interval, stabilityFactor) {
        if (this.intervalCount < 2) {
            return false; // Need at least 2 intervals for comparison
        }
        
        // Calculate average of recent intervals
        let sum = 0;
        const count = Math.min(this.intervalCount, this.beatIntervals.length);
        
        for (let i = 0; i < count; i++) {
            sum += this.beatIntervals[i];
        }
        const average = sum / count;
        
        // Calculate relative deviation from average
        const deviation = Math.abs(interval - average) / average;
        
        // Stability factor affects how strict outlier detection is
        // Higher stability = stricter outlier rejection
        const threshold = this.OUTLIER_THRESHOLD * (1 - stabilityFactor * 0.5);
        
        return deviation > threshold;
    }
    
    /**
     * Calculate BPM using weighted average of recent intervals
     * Recent beats are weighted more heavily for responsive tempo tracking
     */
    calculateBPM() {
        if (this.intervalCount < 2) {
            return;
        }
        
        const count = Math.min(this.intervalCount, this.beatIntervals.length);
        let weightedSum = 0;
        let weightSum = 0;
        
        // Apply exponential weights (more recent intervals weighted higher)
        for (let i = 0; i < count; i++) {
            const weight = Math.pow(1.5, i); // Exponential weighting
            weightedSum += this.beatIntervals[i] * weight;
            weightSum += weight;
        }
        
        const averageInterval = weightedSum / weightSum;
        
        // Convert interval to BPM (60 seconds * 1000 ms / interval in ms)
        this.currentBPM = (this.SECONDS_IN_MINUTE * this.SECONDS_TO_MS) / averageInterval;
        
        // Calculate confidence based on interval consistency
        this.calculateConfidence(averageInterval, count);
    }
    
    /**
     * Calculate confidence metric based on tempo consistency
     * Higher confidence indicates more stable/consistent tempo detection
     */
    calculateConfidence(averageInterval, count) {
        if (count < 2) {
            this.confidence = 0;
            return;
        }
        
        // Calculate variance of intervals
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
        
        // Apply smoothing to confidence for stable UI updates
        this.confidence = this.confidence * this.CONFIDENCE_DECAY + 
                         newConfidence * (1 - this.CONFIDENCE_DECAY);
    }
    
    /**
     * Send throttled updates to prevent main thread overload
     * Only sends updates at a controlled rate regardless of processing frequency
     */
    sendThrottledUpdate() {
        const currentTime = performance.now();
        
        if (currentTime - this.lastMessageTime >= this.messageThrottleMs) {
            const processingTime = currentTime - this.processingStartTime;
            const avgProcessingTime = this.totalProcessingTime / Math.max(1, this.frameCounter);
            
            this.port.postMessage({
                type: 'update',
                data: {
                    bpm: this.currentBPM,
                    confidence: this.confidence,
                    processingTime: processingTime,
                    avgProcessingTime: avgProcessingTime,
                    bufferFilled: this.bufferFilled,
                    intervalCount: this.intervalCount,
                    threshold: this.adaptiveThreshold,
                    maxPeak: this.maxPeak,
                    frameCount: this.frameCounter
                }
            });
            
            this.lastMessageTime = currentTime;
        }
    }
    
    /**
     * Update internal performance metrics
     */
    updatePerformanceMetrics() {
        const processingTime = performance.now() - this.processingStartTime;
        this.totalProcessingTime += processingTime;
        this.frameCounter++;
        
        // Log performance warning if processing is taking too long
        if (processingTime > 10) { // More than 10ms is concerning
            console.warn(`⚠️ High processing time: ${processingTime.toFixed(2)}ms`);
        }
    }
}

// Register the processor with AudioWorklet system
registerProcessor('tempo-processor', TempoProcessor);