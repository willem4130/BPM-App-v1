/**
 * Audio Worklet Processor for Latency Testing
 * 
 * This processor provides precise latency measurements for mobile browser validation.
 * It measures:
 * 1. Input-to-output latency
 * 2. Processing overhead
 * 3. Buffer stability
 * 4. Real-time performance metrics
 */

class LatencyTestProcessor extends AudioWorkletProcessor {
    constructor() {
        super();
        
        // Initialize measurement state
        this.processingTimes = [];
        this.inputLevels = [];
        this.outputLevels = [];
        this.bufferUnderruns = 0;
        this.totalSamples = 0;
        this.measurementCount = 0;
        this.maxMeasurements = 1000;
        
        // Latency measurement
        this.inputTimestamp = 0;
        this.outputTimestamp = 0;
        this.latencyMeasurements = [];
        
        // Audio analysis
        this.previousInputEnergy = 0;
        this.previousOutputEnergy = 0;
        this.energyThreshold = 0.001;
        this.onsetDetected = false;
        
        // Performance monitoring
        this.lastProcessTime = currentTime;
        this.droppedFrames = 0;
        this.cpuUsage = 0;
        
        // Test signals
        this.testSignalActive = false;
        this.testSignalPhase = 0;
        this.testSignalFreq = 440; // Hz
        
        // Buffer analysis
        this.bufferSizes = [];
        this.expectedBufferSize = 128; // AudioWorklet default
        
        console.log('LatencyTestProcessor initialized');
        this.reportStatus('Processor initialized');
    }
    
    static get parameterDescriptors() {
        return [
            {
                name: 'testSignal',
                defaultValue: 0,
                minValue: 0,
                maxValue: 1
            },
            {
                name: 'gain',
                defaultValue: 0.5,
                minValue: 0,
                maxValue: 1
            }
        ];
    }
    
    process(inputs, outputs, parameters) {
        const startTime = performance.now();
        
        try {
            const input = inputs[0];
            const output = outputs[0];
            
            if (!input || !output) {
                return true;
            }
            
            const inputChannel = input[0];
            const outputChannel = output[0];
            
            if (!inputChannel || !outputChannel) {
                return true;
            }
            
            const bufferSize = inputChannel.length;
            this.bufferSizes.push(bufferSize);
            
            // Check for buffer size consistency
            if (bufferSize !== this.expectedBufferSize) {
                this.bufferUnderruns++;
            }
            
            // Process audio samples
            this.processAudioSamples(inputChannel, outputChannel, parameters);
            
            // Measure latency using onset detection
            this.measureLatency(inputChannel, outputChannel);
            
            // Record processing time
            const processingTime = performance.now() - startTime;
            this.processingTimes.push(processingTime);
            
            // Update counters
            this.totalSamples += bufferSize;
            this.measurementCount++;
            
            // Send periodic updates
            if (this.measurementCount % 50 === 0 || this.measurementCount >= this.maxMeasurements) {
                this.sendMeasurementUpdate();
            }
            
            // Check for completion
            if (this.measurementCount >= this.maxMeasurements) {
                this.sendFinalResults();
                return false; // Stop processing
            }
            
            return true;
            
        } catch (error) {
            this.reportError(`Processing error: ${error.message}`);
            return true;
        }
    }
    
    processAudioSamples(inputChannel, outputChannel, parameters) {
        const gain = parameters.gain[0];
        const testSignal = parameters.testSignal[0];
        const bufferSize = inputChannel.length;
        const sampleRate = 48000; // Assume standard rate
        
        for (let i = 0; i < bufferSize; i++) {
            let outputSample = inputChannel[i] * gain;
            
            // Add test signal if enabled
            if (testSignal > 0) {
                const testSample = Math.sin(this.testSignalPhase) * 0.1 * testSignal;
                outputSample = testSample;
                this.testSignalPhase += 2 * Math.PI * this.testSignalFreq / sampleRate;
                
                if (this.testSignalPhase >= 2 * Math.PI) {
                    this.testSignalPhase -= 2 * Math.PI;
                }
            }
            
            outputChannel[i] = outputSample;
        }
    }
    
    measureLatency(inputChannel, outputChannel) {
        // Calculate RMS energy for onset detection
        const inputEnergy = this.calculateRMS(inputChannel);
        const outputEnergy = this.calculateRMS(outputChannel);
        
        this.inputLevels.push(inputEnergy);
        this.outputLevels.push(outputEnergy);
        
        // Detect input onset (sudden energy increase)
        const inputOnset = inputEnergy > this.energyThreshold && 
                          (inputEnergy - this.previousInputEnergy) > (this.energyThreshold * 2);
        
        // Detect output onset
        const outputOnset = outputEnergy > this.energyThreshold &&
                           (outputEnergy - this.previousOutputEnergy) > (this.energyThreshold * 2);
        
        if (inputOnset && !this.onsetDetected) {
            this.inputTimestamp = currentTime;
            this.onsetDetected = true;
        }
        
        if (outputOnset && this.onsetDetected && this.inputTimestamp > 0) {
            this.outputTimestamp = currentTime;
            const latency = (this.outputTimestamp - this.inputTimestamp) * 1000; // Convert to ms
            
            // Only record reasonable latency values (0.1ms to 1000ms)
            if (latency >= 0.1 && latency <= 1000) {
                this.latencyMeasurements.push(latency);
            }
            
            // Reset for next measurement
            this.onsetDetected = false;
            this.inputTimestamp = 0;
        }
        
        // Update previous energy values
        this.previousInputEnergy = inputEnergy * 0.9; // Decay factor
        this.previousOutputEnergy = outputEnergy * 0.9;
    }
    
    calculateRMS(samples) {
        let sum = 0;
        for (let i = 0; i < samples.length; i++) {
            sum += samples[i] * samples[i];
        }
        return Math.sqrt(sum / samples.length);
    }
    
    sendMeasurementUpdate() {
        try {
            const recentProcessingTimes = this.processingTimes.slice(-50);
            const avgProcessingTime = recentProcessingTimes.reduce((sum, time) => sum + time, 0) / recentProcessingTimes.length;
            
            const recentLatencies = this.latencyMeasurements.slice(-10);
            const avgLatency = recentLatencies.length > 0 ? 
                recentLatencies.reduce((sum, lat) => sum + lat, 0) / recentLatencies.length : 0;
            
            const recentBufferSizes = this.bufferSizes.slice(-50);
            const avgBufferSize = recentBufferSizes.reduce((sum, size) => sum + size, 0) / recentBufferSizes.length;
            
            // Calculate stability metrics
            const bufferStability = this.calculateStability(recentBufferSizes);
            const processingStability = this.calculateStability(recentProcessingTimes);
            
            this.port.postMessage({
                type: 'update',
                data: {
                    latency: avgLatency,
                    processingTime: avgProcessingTime,
                    bufferSize: avgBufferSize,
                    bufferStability: bufferStability,
                    processingStability: processingStability,
                    measurementCount: this.measurementCount,
                    bufferUnderruns: this.bufferUnderruns,
                    droppedFrames: this.droppedFrames,
                    totalSamples: this.totalSamples
                }
            });
        } catch (error) {
            this.reportError(`Update error: ${error.message}`);
        }
    }
    
    sendFinalResults() {
        try {
            const avgProcessingTime = this.processingTimes.reduce((sum, time) => sum + time, 0) / this.processingTimes.length;
            const maxProcessingTime = Math.max(...this.processingTimes);
            const minProcessingTime = Math.min(...this.processingTimes);
            
            const avgLatency = this.latencyMeasurements.length > 0 ?
                this.latencyMeasurements.reduce((sum, lat) => sum + lat, 0) / this.latencyMeasurements.length : 0;
            const maxLatency = this.latencyMeasurements.length > 0 ? Math.max(...this.latencyMeasurements) : 0;
            const minLatency = this.latencyMeasurements.length > 0 ? Math.min(...this.latencyMeasurements) : 0;
            
            const avgBufferSize = this.bufferSizes.reduce((sum, size) => sum + size, 0) / this.bufferSizes.length;
            
            // Calculate comprehensive stability metrics
            const processingStability = this.calculateStability(this.processingTimes);
            const latencyStability = this.latencyMeasurements.length > 1 ? 
                this.calculateStability(this.latencyMeasurements) : 0;
            const bufferStability = this.calculateStability(this.bufferSizes);
            
            // Calculate underrun percentage
            const underrunPercentage = (this.bufferUnderruns / this.measurementCount) * 100;
            
            // Calculate CPU usage estimate
            const avgSamplesPerSecond = 48000; // Assume 48kHz
            const avgProcessingPerSecond = (avgProcessingTime / 1000) * (avgSamplesPerSecond / avgBufferSize);
            const cpuUsageEstimate = avgProcessingPerSecond * 100;
            
            this.port.postMessage({
                type: 'final',
                data: {
                    // Latency metrics
                    avgLatency: avgLatency,
                    maxLatency: maxLatency,
                    minLatency: minLatency,
                    latencyStability: latencyStability,
                    latencyMeasurements: this.latencyMeasurements.length,
                    
                    // Processing metrics
                    avgProcessingTime: avgProcessingTime,
                    maxProcessingTime: maxProcessingTime,
                    minProcessingTime: minProcessingTime,
                    processingStability: processingStability,
                    
                    // Buffer metrics
                    avgBufferSize: avgBufferSize,
                    bufferStability: bufferStability,
                    bufferUnderruns: this.bufferUnderruns,
                    underrunPercentage: underrunPercentage,
                    
                    // Performance metrics
                    droppedFrames: this.droppedFrames,
                    totalSamples: this.totalSamples,
                    measurementCount: this.measurementCount,
                    cpuUsageEstimate: cpuUsageEstimate,
                    
                    // Audio levels
                    avgInputLevel: this.inputLevels.reduce((sum, level) => sum + level, 0) / this.inputLevels.length,
                    maxInputLevel: Math.max(...this.inputLevels),
                    avgOutputLevel: this.outputLevels.reduce((sum, level) => sum + level, 0) / this.outputLevels.length,
                    maxOutputLevel: Math.max(...this.outputLevels),
                    
                    // Test metadata
                    testDuration: this.totalSamples / 48000, // seconds
                    timestamp: Date.now()
                }
            });
        } catch (error) {
            this.reportError(`Final results error: ${error.message}`);
        }
    }
    
    calculateStability(values) {
        if (values.length < 2) return 0;
        
        const mean = values.reduce((sum, val) => sum + val, 0) / values.length;
        const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
        const stdDev = Math.sqrt(variance);
        const coefficientOfVariation = stdDev / mean;
        
        // Convert to stability percentage (100% = perfectly stable)
        return Math.max(0, Math.min(100, 100 - (coefficientOfVariation * 100)));
    }
    
    reportStatus(message) {
        this.port.postMessage({
            type: 'status',
            message: message,
            timestamp: Date.now()
        });
    }
    
    reportError(message) {
        this.port.postMessage({
            type: 'error',
            message: message,
            timestamp: Date.now()
        });
        console.error(`LatencyTestProcessor: ${message}`);
    }
}

// Enhanced processor with additional test modes
class AdvancedLatencyTestProcessor extends LatencyTestProcessor {
    constructor() {
        super();
        
        // Additional test modes
        this.testMode = 'passthrough'; // 'passthrough', 'impulse', 'sweep', 'noise'
        this.impulseScheduled = false;
        this.sweepPhase = 0;
        this.sweepStartFreq = 20;
        this.sweepEndFreq = 20000;
        this.sweepDuration = 5; // seconds
        
        // Cross-correlation for precise latency measurement
        this.impulseBuffer = new Float32Array(4800); // 100ms at 48kHz
        this.impulseIndex = 0;
        this.correlationBuffer = new Float32Array(9600); // 200ms buffer
        this.correlationIndex = 0;
        
        console.log('AdvancedLatencyTestProcessor initialized');
    }
    
    static get parameterDescriptors() {
        return [
            ...super.parameterDescriptors,
            {
                name: 'testMode',
                defaultValue: 0, // 0=passthrough, 1=impulse, 2=sweep, 3=noise
                minValue: 0,
                maxValue: 3
            },
            {
                name: 'triggerImpulse',
                defaultValue: 0,
                minValue: 0,
                maxValue: 1
            }
        ];
    }
    
    processAudioSamples(inputChannel, outputChannel, parameters) {
        const testMode = Math.floor(parameters.testMode[0]);
        const triggerImpulse = parameters.triggerImpulse[0] > 0.5;
        const gain = parameters.gain[0];
        const bufferSize = inputChannel.length;
        const sampleRate = 48000;
        
        switch (testMode) {
            case 0: // Passthrough
                super.processAudioSamples(inputChannel, outputChannel, parameters);
                break;
                
            case 1: // Impulse response test
                this.processImpulseTest(inputChannel, outputChannel, triggerImpulse, gain);
                break;
                
            case 2: // Frequency sweep
                this.processFrequencySweep(inputChannel, outputChannel, sampleRate, bufferSize);
                break;
                
            case 3: // White noise test
                this.processNoiseTest(inputChannel, outputChannel, gain);
                break;
                
            default:
                super.processAudioSamples(inputChannel, outputChannel, parameters);
        }
    }
    
    processImpulseTest(inputChannel, outputChannel, trigger, gain) {
        const bufferSize = inputChannel.length;
        
        for (let i = 0; i < bufferSize; i++) {
            let outputSample = inputChannel[i] * gain;
            
            // Generate impulse on trigger
            if (trigger && !this.impulseScheduled) {
                this.impulseScheduled = true;
                this.impulseIndex = 0;
                this.correlationIndex = 0;
                console.log('Impulse triggered for latency measurement');
            }
            
            // Output impulse
            if (this.impulseScheduled && this.impulseIndex < this.impulseBuffer.length) {
                if (this.impulseIndex === 0) {
                    outputSample = 0.5; // Sharp impulse
                } else {
                    outputSample = 0; // Silence after impulse
                }
                
                this.impulseBuffer[this.impulseIndex] = outputSample;
                this.impulseIndex++;
                
                if (this.impulseIndex >= this.impulseBuffer.length) {
                    this.impulseScheduled = false;
                    this.performCorrelationAnalysis();
                }
            }
            
            // Store samples for correlation analysis
            if (this.correlationIndex < this.correlationBuffer.length) {
                this.correlationBuffer[this.correlationIndex] = inputChannel[i];
                this.correlationIndex++;
            }
            
            outputChannel[i] = outputSample;
        }
    }
    
    processFrequencySweep(inputChannel, outputChannel, sampleRate, bufferSize) {
        const sweepRate = (this.sweepEndFreq - this.sweepStartFreq) / (this.sweepDuration * sampleRate);
        
        for (let i = 0; i < bufferSize; i++) {
            const currentFreq = this.sweepStartFreq + (this.sweepPhase * sweepRate);
            const sweepSample = Math.sin(2 * Math.PI * currentFreq * this.sweepPhase / sampleRate) * 0.1;
            
            outputChannel[i] = sweepSample + (inputChannel[i] * 0.1); // Mix with input
            this.sweepPhase++;
            
            // Reset sweep
            if (currentFreq >= this.sweepEndFreq) {
                this.sweepPhase = 0;
            }
        }
    }
    
    processNoiseTest(inputChannel, outputChannel, gain) {
        const bufferSize = inputChannel.length;
        
        for (let i = 0; i < bufferSize; i++) {
            const noiseSample = (Math.random() - 0.5) * 0.1; // White noise
            outputChannel[i] = noiseSample + (inputChannel[i] * gain);
        }
    }
    
    performCorrelationAnalysis() {
        // Cross-correlate impulse response to find precise latency
        let maxCorrelation = 0;
        let bestDelay = 0;
        
        // Search for correlation peak
        for (let delay = 0; delay < this.correlationBuffer.length - this.impulseBuffer.length; delay++) {
            let correlation = 0;
            
            for (let i = 0; i < this.impulseBuffer.length; i++) {
                correlation += this.impulseBuffer[i] * this.correlationBuffer[delay + i];
            }
            
            if (correlation > maxCorrelation) {
                maxCorrelation = correlation;
                bestDelay = delay;
            }
        }
        
        if (maxCorrelation > 0.1) { // Threshold for valid correlation
            const latencyMs = (bestDelay / 48000) * 1000;
            this.latencyMeasurements.push(latencyMs);
            
            this.port.postMessage({
                type: 'impulse-result',
                data: {
                    latency: latencyMs,
                    correlation: maxCorrelation,
                    delay: bestDelay
                }
            });
        }
    }
}

// Register both processors
registerProcessor('latency-test-processor', LatencyTestProcessor);
registerProcessor('advanced-latency-test-processor', AdvancedLatencyTestProcessor);