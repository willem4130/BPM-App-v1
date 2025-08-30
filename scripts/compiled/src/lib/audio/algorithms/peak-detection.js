"use strict";
/**
 * Peak Detection with Energy History Algorithm
 *
 * Uses energy-based peak detection with adaptive thresholding and historical
 * analysis to detect beats and estimate tempo. This approach is optimized
 * for real-time performance and works well with percussive content.
 *
 * Algorithm Overview:
 * 1. Calculate multi-band energy (low, mid, high frequencies)
 * 2. Apply adaptive peak detection with energy history
 * 3. Track peak intervals and build tempo histogram
 * 4. Use statistical analysis to find most likely tempo
 * 5. Apply smoothing and confidence scoring
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.PeakDetectionAlgorithm = void 0;
const algorithm_interface_1 = require("../algorithm-interface");
class PeakDetectionAlgorithm extends algorithm_interface_1.TempoDetectionAlgorithm {
    constructor(parameters) {
        super(parameters);
        this.historyLength = 100;
        // Algorithm parameters
        this.energySmoothing = 0.3;
        this.thresholdAdaptation = 0.1;
        this.peakSensitivity = 1.5; // Multiplier for adaptive threshold
        this.confidenceDecay = 0.98;
        this.histogramBinSize = 2; // BPM bins for histogram
        // Calculate timing constraints
        this.minPeakInterval = (60 / parameters.maxBpm) * 1000; // ms
        this.maxPeakInterval = (60 / parameters.minBpm) * 1000; // ms
        this.state = {
            energyHistory: [],
            peaks: [],
            intervals: [],
            tempoHistogram: new Map(),
            adaptiveThresholds: { low: 0.1, mid: 0.1, high: 0.1, total: 0.1 },
            lastPeakTime: 0,
            frameCount: 0,
            smoothedEnergy: { low: 0, mid: 0, high: 0, total: 0 }
        };
    }
    async initialize() {
        this.validateParameters();
        // Configure algorithm-specific parameters
        const config = this.parameters;
        this.energySmoothing = config.energySmoothing || 0.3;
        this.thresholdAdaptation = config.thresholdAdaptation || 0.1;
        this.peakSensitivity = config.peakSensitivity || 1.5;
        this.confidenceDecay = config.confidenceDecay || 0.98;
        this.histogramBinSize = config.histogramBinSize || 2;
        this.isInitialized = true;
    }
    async processBuffer(audioBuffer, timestamp) {
        const startTime = performance.now();
        if (!this.isInitialized) {
            throw new Error('Algorithm not initialized');
        }
        try {
            // Calculate multi-band energy
            const energy = this.calculateMultiBandEnergy(audioBuffer);
            // Update smoothed energy and adaptive thresholds
            this.updateEnergyHistory(energy);
            this.updateAdaptiveThresholds();
            // Detect peaks
            const peakDetected = this.detectPeak(energy, timestamp);
            // Analyze tempo if we have enough data
            const result = this.analyzeTempoFromPeaks(timestamp);
            // Update metrics and state
            const processingTime = performance.now() - startTime;
            this.updateMetrics(processingTime);
            this.state.frameCount++;
            return {
                ...result,
                latency: processingTime,
                metadata: {
                    ...result.metadata,
                    energy,
                    peakDetected,
                    thresholds: { ...this.state.adaptiveThresholds },
                    frameCount: this.state.frameCount
                }
            };
        }
        catch (error) {
            throw new Error(`Peak detection processing error: ${error.message}`);
        }
    }
    reset() {
        this.state = {
            energyHistory: [],
            peaks: [],
            intervals: [],
            tempoHistogram: new Map(),
            adaptiveThresholds: { low: 0.1, mid: 0.1, high: 0.1, total: 0.1 },
            lastPeakTime: 0,
            frameCount: 0,
            smoothedEnergy: { low: 0, mid: 0, high: 0, total: 0 }
        };
    }
    getCapabilities() {
        return {
            name: 'Peak Detection with Energy History',
            version: '1.0.0',
            supportedSampleRates: [22050, 44100, 48000, 96000],
            optimalBufferSizes: [128, 256, 512, 1024],
            bpmRange: [30, 300],
            realTimeCapable: true,
            noiseResilience: 6, // Moderate noise resilience, sensitive to energy changes
            polyrhythmSupport: 5 // Limited polyrhythm support, focuses on dominant rhythm
        };
    }
    calculateMultiBandEnergy(audioBuffer) {
        const sampleRate = this.parameters.sampleRate;
        const bufferSize = audioBuffer.length;
        // Simple frequency band separation using time-domain filtering approximation
        // In production, use proper FFT-based filtering or IIR filters
        let totalEnergy = 0;
        let lowEnergy = 0;
        let midEnergy = 0;
        let highEnergy = 0;
        // Calculate total RMS energy
        for (let i = 0; i < bufferSize; i++) {
            const sample = audioBuffer[i];
            totalEnergy += sample * sample;
        }
        totalEnergy = Math.sqrt(totalEnergy / bufferSize);
        // Approximate frequency band separation using derivative analysis
        // Low frequencies: smooth changes
        // High frequencies: rapid changes
        let smoothSum = 0;
        let roughSum = 0;
        let midSum = 0;
        for (let i = 1; i < bufferSize - 1; i++) {
            const current = audioBuffer[i];
            const prev = audioBuffer[i - 1];
            const next = audioBuffer[i + 1];
            // Low frequency approximation (smooth changes)
            const smoothness = Math.abs(current - (prev + next) / 2);
            smoothSum += current * current * (1 - Math.min(1, smoothness * 10));
            // High frequency approximation (rapid changes)  
            const roughness = Math.abs(current - prev) + Math.abs(next - current);
            roughSum += current * current * Math.min(1, roughness * 5);
            // Mid frequency (residual)
            midSum += current * current;
        }
        lowEnergy = Math.sqrt(smoothSum / (bufferSize - 2));
        highEnergy = Math.sqrt(roughSum / (bufferSize - 2));
        midEnergy = Math.sqrt(Math.max(0, midSum - smoothSum - roughSum) / (bufferSize - 2));
        return {
            low: lowEnergy,
            mid: midEnergy,
            high: highEnergy,
            total: totalEnergy
        };
    }
    updateEnergyHistory(energy) {
        // Update smoothed energy
        if (this.state.frameCount === 0) {
            this.state.smoothedEnergy = { ...energy };
        }
        else {
            const alpha = this.energySmoothing;
            this.state.smoothedEnergy.low = energy.low * alpha + this.state.smoothedEnergy.low * (1 - alpha);
            this.state.smoothedEnergy.mid = energy.mid * alpha + this.state.smoothedEnergy.mid * (1 - alpha);
            this.state.smoothedEnergy.high = energy.high * alpha + this.state.smoothedEnergy.high * (1 - alpha);
            this.state.smoothedEnergy.total = energy.total * alpha + this.state.smoothedEnergy.total * (1 - alpha);
        }
        // Store energy history
        this.state.energyHistory.push(energy);
        // Maintain history length
        if (this.state.energyHistory.length > this.historyLength) {
            this.state.energyHistory.shift();
        }
    }
    updateAdaptiveThresholds() {
        if (this.state.energyHistory.length < 10) {
            return; // Need some history to adapt
        }
        // Calculate recent energy statistics
        const recentHistory = this.state.energyHistory.slice(-20);
        const avgEnergy = {
            low: recentHistory.reduce((sum, e) => sum + e.low, 0) / recentHistory.length,
            mid: recentHistory.reduce((sum, e) => sum + e.mid, 0) / recentHistory.length,
            high: recentHistory.reduce((sum, e) => sum + e.high, 0) / recentHistory.length,
            total: recentHistory.reduce((sum, e) => sum + e.total, 0) / recentHistory.length
        };
        const stdDevEnergy = {
            low: algorithm_interface_1.AlgorithmUtils.standardDeviation(recentHistory.map(e => e.low)),
            mid: algorithm_interface_1.AlgorithmUtils.standardDeviation(recentHistory.map(e => e.mid)),
            high: algorithm_interface_1.AlgorithmUtils.standardDeviation(recentHistory.map(e => e.high)),
            total: algorithm_interface_1.AlgorithmUtils.standardDeviation(recentHistory.map(e => e.total))
        };
        // Adapt thresholds based on statistics
        const adaptRate = this.thresholdAdaptation;
        this.state.adaptiveThresholds.low = this.state.adaptiveThresholds.low * (1 - adaptRate) +
            (avgEnergy.low + stdDevEnergy.low * 0.5) * adaptRate;
        this.state.adaptiveThresholds.mid = this.state.adaptiveThresholds.mid * (1 - adaptRate) +
            (avgEnergy.mid + stdDevEnergy.mid * 0.5) * adaptRate;
        this.state.adaptiveThresholds.high = this.state.adaptiveThresholds.high * (1 - adaptRate) +
            (avgEnergy.high + stdDevEnergy.high * 0.5) * adaptRate;
        this.state.adaptiveThresholds.total = this.state.adaptiveThresholds.total * (1 - adaptRate) +
            (avgEnergy.total + stdDevEnergy.total * 0.5) * adaptRate;
    }
    detectPeak(energy, timestamp) {
        const currentTime = timestamp * 1000; // Convert to ms
        // Check minimum interval constraint
        if (currentTime - this.state.lastPeakTime < this.minPeakInterval) {
            return false;
        }
        // Multi-band peak detection
        const thresholds = this.state.adaptiveThresholds;
        const sensitivity = this.peakSensitivity;
        // Each band contributes to peak detection
        const lowPeak = energy.low > thresholds.low * sensitivity;
        const midPeak = energy.mid > thresholds.mid * sensitivity;
        const highPeak = energy.high > thresholds.high * sensitivity;
        const totalPeak = energy.total > thresholds.total * sensitivity;
        // Weighted combination (emphasize mid and high for percussion)
        const peakScore = (lowPeak ? 0.2 : 0) +
            (midPeak ? 0.4 : 0) +
            (highPeak ? 0.3 : 0) +
            (totalPeak ? 0.1 : 0);
        // Require minimum score for peak detection
        if (peakScore >= 0.6) {
            // Calculate peak confidence based on energy ratios
            const confidence = Math.min(1, (energy.total / thresholds.total +
                energy.mid / thresholds.mid +
                energy.high / thresholds.high) / 3 - 1);
            const peak = {
                timestamp: currentTime / 1000, // Convert back to seconds
                energy: energy.total,
                bands: { ...energy },
                confidence: Math.max(0, confidence)
            };
            this.state.peaks.push(peak);
            this.state.lastPeakTime = currentTime;
            // Maintain peak buffer size
            if (this.state.peaks.length > 50) {
                this.state.peaks.shift();
            }
            // Update intervals if we have a previous peak
            if (this.state.peaks.length > 1) {
                const prevPeak = this.state.peaks[this.state.peaks.length - 2];
                const interval = peak.timestamp - prevPeak.timestamp;
                // Validate interval
                if (interval >= this.minPeakInterval / 1000 && interval <= this.maxPeakInterval / 1000) {
                    this.state.intervals.push(interval);
                    this.updateTempoHistogram(interval);
                    // Maintain interval buffer size
                    if (this.state.intervals.length > 30) {
                        this.state.intervals.shift();
                    }
                }
            }
            return true;
        }
        return false;
    }
    updateTempoHistogram(interval) {
        const bpm = 60 / interval;
        const binSize = this.histogramBinSize;
        const bpmBin = Math.round(bpm / binSize) * binSize;
        // Only consider BPMs in valid range
        if (bpmBin < this.parameters.minBpm || bpmBin > this.parameters.maxBpm) {
            return;
        }
        if (!this.state.tempoHistogram.has(bpmBin)) {
            this.state.tempoHistogram.set(bpmBin, {
                bpm: bpmBin,
                count: 0,
                confidence: 0,
                intervals: [],
                avgInterval: 0
            });
        }
        const candidate = this.state.tempoHistogram.get(bpmBin);
        candidate.count++;
        candidate.intervals.push(interval);
        candidate.avgInterval = candidate.intervals.reduce((sum, i) => sum + i, 0) / candidate.intervals.length;
        // Update confidence based on consistency
        const stdDev = algorithm_interface_1.AlgorithmUtils.standardDeviation(candidate.intervals);
        const consistency = Math.max(0, 1 - (stdDev / candidate.avgInterval));
        candidate.confidence = consistency * Math.min(1, candidate.count / 5); // Normalize by count
        // Keep interval history bounded
        if (candidate.intervals.length > 10) {
            candidate.intervals.shift();
        }
        // Decay old histogram entries
        for (const [key, value] of this.state.tempoHistogram.entries()) {
            value.confidence *= this.confidenceDecay;
            if (value.confidence < 0.01) {
                this.state.tempoHistogram.delete(key);
            }
        }
    }
    analyzeTempoFromPeaks(timestamp) {
        if (this.state.peaks.length < 3) {
            return {
                bpm: 0,
                confidence: 0,
                latency: 0,
                onsets: this.state.peaks.map(p => p.timestamp),
                intervals: [],
                metadata: {
                    reason: 'insufficient_peaks',
                    peakCount: this.state.peaks.length,
                    histogramSize: this.state.tempoHistogram.size
                }
            };
        }
        // Get best tempo candidate from histogram
        let bestCandidate = null;
        let bestScore = 0;
        for (const candidate of this.state.tempoHistogram.values()) {
            // Score based on count, confidence, and recency
            const countScore = Math.min(1, candidate.count / 10);
            const confidenceScore = candidate.confidence;
            const totalScore = countScore * 0.6 + confidenceScore * 0.4;
            if (totalScore > bestScore) {
                bestScore = totalScore;
                bestCandidate = candidate;
            }
        }
        if (!bestCandidate) {
            return {
                bpm: 0,
                confidence: 0,
                latency: 0,
                onsets: this.state.peaks.map(p => p.timestamp),
                intervals: this.state.intervals.slice(-10),
                metadata: { reason: 'no_valid_candidates', histogramSize: this.state.tempoHistogram.size }
            };
        }
        // Calculate overall confidence
        const recentIntervals = this.state.intervals.slice(-5);
        const intervalConsistency = recentIntervals.length > 1 ?
            1 - (algorithm_interface_1.AlgorithmUtils.standardDeviation(recentIntervals) / algorithm_interface_1.AlgorithmUtils.median(recentIntervals)) : 0;
        const finalConfidence = Math.min(1, bestCandidate.confidence * 0.7 +
            intervalConsistency * 0.3);
        return {
            bpm: Math.round(bestCandidate.bpm),
            confidence: Math.max(0, finalConfidence),
            latency: 0, // Will be set by caller
            onsets: this.state.peaks.map(p => p.timestamp),
            intervals: recentIntervals,
            metadata: {
                rawBpm: bestCandidate.bpm,
                candidateCount: bestCandidate.count,
                candidateConfidence: bestCandidate.confidence,
                intervalConsistency,
                histogramSize: this.state.tempoHistogram.size,
                avgInterval: bestCandidate.avgInterval
            }
        };
    }
    estimateMemoryUsage() {
        const baseMemory = super.estimateMemoryUsage();
        // Energy history
        const energyHistoryMemory = this.state.energyHistory.length * 4 * 8; // 4 bands * 8 bytes each
        // Peaks
        const peaksMemory = this.state.peaks.length * (8 + 8 + 4 * 8 + 8); // timestamp + energy + bands + confidence
        // Intervals
        const intervalsMemory = this.state.intervals.length * 8;
        // Tempo histogram
        const histogramMemory = this.state.tempoHistogram.size * 100; // Rough estimate per entry
        return baseMemory + energyHistoryMemory + peaksMemory + intervalsMemory + histogramMemory;
    }
}
exports.PeakDetectionAlgorithm = PeakDetectionAlgorithm;
