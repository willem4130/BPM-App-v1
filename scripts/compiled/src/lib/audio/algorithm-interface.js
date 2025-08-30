"use strict";
/**
 * Tempo Detection Algorithm Interface
 *
 * Provides a standardized interface for tempo detection algorithms to enable
 * easy swapping and comparison. Each algorithm must implement this interface
 * to participate in benchmarking and production use.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.AlgorithmUtils = exports.AlgorithmFactory = exports.TempoDetectionAlgorithm = void 0;
/**
 * Base interface for tempo detection algorithms
 */
class TempoDetectionAlgorithm {
    constructor(parameters) {
        this.isInitialized = false;
        this.parameters = parameters;
        this.metrics = {
            avgProcessingTime: 0,
            maxProcessingTime: 0,
            cpuUsage: 0,
            memoryUsage: 0,
            buffersProcessed: 0
        };
    }
    /**
     * Get current performance metrics
     */
    getMetrics() {
        return { ...this.metrics };
    }
    /**
     * Update algorithm parameters dynamically
     */
    updateParameters(newParameters) {
        this.parameters = { ...this.parameters, ...newParameters };
    }
    /**
     * Validate input parameters
     */
    validateParameters() {
        const { sampleRate, bufferSize, minBpm, maxBpm, sensitivity } = this.parameters;
        if (!sampleRate || sampleRate < 8000 || sampleRate > 192000) {
            throw new Error(`Invalid sample rate: ${sampleRate}. Must be between 8000-192000 Hz`);
        }
        if (!bufferSize || bufferSize < 64 || bufferSize > 8192) {
            throw new Error(`Invalid buffer size: ${bufferSize}. Must be between 64-8192 samples`);
        }
        if (minBpm >= maxBpm || minBpm < 30 || maxBpm > 300) {
            throw new Error(`Invalid BPM range: ${minBpm}-${maxBpm}. Must be 30-300 BPM with minBpm < maxBpm`);
        }
        if (sensitivity < 0 || sensitivity > 1) {
            throw new Error(`Invalid sensitivity: ${sensitivity}. Must be between 0-1`);
        }
    }
    /**
     * Update performance metrics
     */
    updateMetrics(processingTime) {
        this.metrics.buffersProcessed++;
        // Update processing time metrics
        const totalTime = this.metrics.avgProcessingTime * (this.metrics.buffersProcessed - 1) + processingTime;
        this.metrics.avgProcessingTime = totalTime / this.metrics.buffersProcessed;
        this.metrics.maxProcessingTime = Math.max(this.metrics.maxProcessingTime, processingTime);
        // Estimate CPU usage (rough approximation)
        const bufferDurationMs = (this.parameters.bufferSize / this.parameters.sampleRate) * 1000;
        this.metrics.cpuUsage = Math.min(100, (processingTime / bufferDurationMs) * 100);
        // Memory usage would need to be measured externally or estimated based on algorithm
        // For now, provide a rough estimate based on buffer sizes and internal state
        this.metrics.memoryUsage = this.estimateMemoryUsage();
    }
    /**
     * Estimate memory usage (override in subclasses for accuracy)
     */
    estimateMemoryUsage() {
        // Base memory estimate: buffers + basic state
        return this.parameters.bufferSize * 4 + 1024; // 4 bytes per sample + 1KB overhead
    }
}
exports.TempoDetectionAlgorithm = TempoDetectionAlgorithm;
/**
 * Algorithm factory for creating and comparing different algorithms
 */
class AlgorithmFactory {
    static register(name, algorithmClass) {
        this.algorithms.set(name, algorithmClass);
    }
    static create(name, parameters) {
        const AlgorithmClass = this.algorithms.get(name);
        if (!AlgorithmClass) {
            throw new Error(`Algorithm not found: ${name}. Available: ${Array.from(this.algorithms.keys()).join(', ')}`);
        }
        return new AlgorithmClass(parameters);
    }
    static getAvailableAlgorithms() {
        return Array.from(this.algorithms.keys());
    }
}
exports.AlgorithmFactory = AlgorithmFactory;
AlgorithmFactory.algorithms = new Map();
/**
 * Utility functions for algorithm development and testing
 */
class AlgorithmUtils {
    /**
     * Convert frequency to BPM
     */
    static frequencyToBpm(frequency) {
        return frequency * 60;
    }
    /**
     * Convert BPM to frequency
     */
    static bpmToFrequency(bpm) {
        return bpm / 60;
    }
    /**
     * Calculate RMS energy of audio buffer
     */
    static calculateRMS(buffer) {
        let sum = 0;
        for (let i = 0; i < buffer.length; i++) {
            sum += buffer[i] * buffer[i];
        }
        return Math.sqrt(sum / buffer.length);
    }
    /**
     * Apply Hanning window to buffer
     */
    static applyHanningWindow(buffer) {
        const windowed = new Float32Array(buffer.length);
        const N = buffer.length;
        for (let i = 0; i < N; i++) {
            const window = 0.5 * (1 - Math.cos(2 * Math.PI * i / (N - 1)));
            windowed[i] = buffer[i] * window;
        }
        return windowed;
    }
    /**
     * Find peaks in an array
     */
    static findPeaks(data, threshold = 0.5, minDistance = 1) {
        const peaks = [];
        for (let i = minDistance; i < data.length - minDistance; i++) {
            if (data[i] > threshold) {
                let isPeak = true;
                // Check if it's higher than neighbors
                for (let j = i - minDistance; j <= i + minDistance; j++) {
                    if (j !== i && data[j] >= data[i]) {
                        isPeak = false;
                        break;
                    }
                }
                if (isPeak) {
                    peaks.push(i);
                }
            }
        }
        return peaks;
    }
    /**
     * Calculate median of array
     */
    static median(values) {
        const sorted = [...values].sort((a, b) => a - b);
        const mid = Math.floor(sorted.length / 2);
        return sorted.length % 2 === 0
            ? (sorted[mid - 1] + sorted[mid]) / 2
            : sorted[mid];
    }
    /**
     * Calculate standard deviation
     */
    static standardDeviation(values) {
        const mean = values.reduce((sum, val) => sum + val, 0) / values.length;
        const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
        return Math.sqrt(variance);
    }
}
exports.AlgorithmUtils = AlgorithmUtils;
