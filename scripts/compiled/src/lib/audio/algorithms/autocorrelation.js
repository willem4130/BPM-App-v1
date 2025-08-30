"use strict";
/**
 * Autocorrelation-Based Tempo Detection Algorithm
 *
 * Uses autocorrelation to find periodic patterns in the audio signal.
 * This approach works by correlating the signal with delayed versions
 * of itself to find repeating structures that indicate tempo.
 *
 * Algorithm Overview:
 * 1. Calculate energy/onset function from audio
 * 2. Compute autocorrelation of the onset function
 * 3. Find peaks in autocorrelation that correspond to beat periods
 * 4. Analyze peak structure to determine most likely tempo
 * 5. Use confidence scoring based on peak prominence
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.AutocorrelationAlgorithm = void 0;
const algorithm_interface_1 = require("../algorithm-interface");
class AutocorrelationAlgorithm extends algorithm_interface_1.TempoDetectionAlgorithm {
    constructor(parameters) {
        super(parameters);
        // Algorithm parameters
        this.energyThreshold = 0.01;
        this.peakThreshold = 0.3;
        this.historyLength = 200; // Number of frames to keep
        this.smoothingFactor = 0.3;
        this.confidenceDecay = 0.95;
        // Calculate analysis window size (aim for ~5-10 seconds of history)
        const targetHistorySeconds = 8;
        this.windowSize = Math.floor((targetHistorySeconds * parameters.sampleRate) / parameters.bufferSize);
        this.windowSize = Math.min(this.windowSize, this.historyLength);
        // Calculate lag bounds for BPM range
        const hopTimeSeconds = parameters.bufferSize / parameters.sampleRate;
        this.minLag = Math.ceil((60 / parameters.maxBpm) / hopTimeSeconds);
        this.maxLag = Math.floor((60 / parameters.minBpm) / hopTimeSeconds);
        this.energyBuffer = new Float32Array(parameters.bufferSize);
        this.state = {
            energyHistory: [],
            onsetFunction: [],
            autocorrelationBuffer: new Float32Array(this.maxLag + 1),
            tempoCandidates: [],
            frameCount: 0,
            lastEstimate: 0,
            confidenceHistory: []
        };
    }
    async initialize() {
        this.validateParameters();
        // Configure algorithm-specific parameters
        const config = this.parameters;
        this.energyThreshold = config.energyThreshold || 0.01;
        this.peakThreshold = config.peakThreshold || 0.3;
        this.smoothingFactor = config.smoothingFactor || 0.3;
        this.confidenceDecay = config.confidenceDecay || 0.95;
        this.isInitialized = true;
    }
    async processBuffer(audioBuffer, timestamp) {
        const startTime = performance.now();
        if (!this.isInitialized) {
            throw new Error('Algorithm not initialized');
        }
        try {
            // Calculate energy/onset function
            const energy = this.calculateEnergy(audioBuffer);
            const onset = this.calculateOnsetFunction(energy);
            // Update history
            this.updateHistory(energy, onset);
            // Perform autocorrelation analysis when we have enough history
            const result = this.analyzeAutocorrelation(timestamp);
            // Update metrics and state
            const processingTime = performance.now() - startTime;
            this.updateMetrics(processingTime);
            this.state.frameCount++;
            return {
                ...result,
                latency: processingTime,
                metadata: {
                    ...result.metadata,
                    frameCount: this.state.frameCount,
                    historyLength: this.state.energyHistory.length,
                    energy,
                    onset
                }
            };
        }
        catch (error) {
            throw new Error(`Autocorrelation processing error: ${error?.message || 'Unknown error'}`);
        }
    }
    reset() {
        this.state = {
            energyHistory: [],
            onsetFunction: [],
            autocorrelationBuffer: new Float32Array(this.maxLag + 1),
            tempoCandidates: [],
            frameCount: 0,
            lastEstimate: 0,
            confidenceHistory: []
        };
    }
    getCapabilities() {
        return {
            name: 'Autocorrelation-Based Tempo Detection',
            version: '1.0.0',
            supportedSampleRates: [22050, 44100, 48000, 96000],
            optimalBufferSizes: [256, 512, 1024],
            bpmRange: [30, 300],
            realTimeCapable: true,
            noiseResilience: 8, // Very good noise resilience due to correlation approach
            polyrhythmSupport: 9 // Excellent polyrhythm support due to multiple peak detection
        };
    }
    calculateEnergy(audioBuffer) {
        // Calculate RMS energy with high-frequency emphasis for percussive content
        let energy = 0;
        let highFreqEnergy = 0;
        // Basic RMS calculation
        for (let i = 0; i < audioBuffer.length; i++) {
            energy += audioBuffer[i] * audioBuffer[i];
            // Simple high-frequency emphasis (differences between adjacent samples)
            if (i > 0) {
                const diff = audioBuffer[i] - audioBuffer[i - 1];
                highFreqEnergy += diff * diff;
            }
        }
        energy = Math.sqrt(energy / audioBuffer.length);
        highFreqEnergy = Math.sqrt(highFreqEnergy / (audioBuffer.length - 1));
        // Combine both measures with emphasis on high-frequency content for percussion
        return energy * 0.7 + highFreqEnergy * 0.3;
    }
    calculateOnsetFunction(currentEnergy) {
        // Store in circular buffer for difference calculation
        this.energyBuffer.set(this.energyBuffer.subarray(1));
        this.energyBuffer[this.energyBuffer.length - 1] = currentEnergy;
        if (this.state.frameCount < 2) {
            return 0;
        }
        // Calculate onset strength using spectral flux-like approach
        const prevEnergy = this.energyBuffer[this.energyBuffer.length - 2];
        const energyDiff = Math.max(0, currentEnergy - prevEnergy);
        // Apply smoothing to reduce noise
        const smoothedOnset = this.state.onsetFunction.length > 0
            ? this.state.onsetFunction[this.state.onsetFunction.length - 1] * (1 - this.smoothingFactor) + energyDiff * this.smoothingFactor
            : energyDiff;
        return smoothedOnset;
    }
    updateHistory(energy, onset) {
        this.state.energyHistory.push(energy);
        this.state.onsetFunction.push(onset);
        // Maintain fixed history length
        if (this.state.energyHistory.length > this.windowSize) {
            this.state.energyHistory.shift();
            this.state.onsetFunction.shift();
        }
    }
    analyzeAutocorrelation(timestamp) {
        if (this.state.onsetFunction.length < this.minLag * 2) {
            return {
                bpm: 0,
                confidence: 0,
                latency: 0,
                onsets: [],
                intervals: [],
                metadata: {
                    reason: 'insufficient_history',
                    historyLength: this.state.onsetFunction.length,
                    requiredLength: this.minLag * 2
                }
            };
        }
        // Compute autocorrelation of onset function
        this.computeAutocorrelation();
        // Find tempo candidates from autocorrelation peaks
        const candidates = this.findTempoCandidates();
        if (candidates.length === 0) {
            // Decay confidence if no candidates found
            this.state.confidenceHistory.push(0);
            return {
                bpm: this.state.lastEstimate,
                confidence: 0,
                latency: 0,
                onsets: [],
                intervals: [],
                metadata: { reason: 'no_candidates', autocorrelationPeaks: 0 }
            };
        }
        // Select best candidate and calculate confidence
        const bestCandidate = this.selectBestCandidate(candidates);
        const confidence = this.calculateConfidence(bestCandidate, candidates);
        // Update state
        this.state.tempoCandidates = candidates;
        this.state.lastEstimate = bestCandidate.bpm;
        this.state.confidenceHistory.push(confidence);
        // Keep confidence history bounded
        if (this.state.confidenceHistory.length > 20) {
            this.state.confidenceHistory.shift();
        }
        // Generate synthetic onsets and intervals for compatibility
        const intervals = this.generateIntervals(bestCandidate.bpm);
        const onsets = this.generateOnsets(intervals, timestamp);
        return {
            bpm: Math.round(bestCandidate.bpm),
            confidence,
            latency: 0, // Will be set by caller
            onsets,
            intervals,
            metadata: {
                rawBpm: bestCandidate.bpm,
                strength: bestCandidate.strength,
                lag: bestCandidate.lag,
                candidates: candidates.length,
                autocorrelationMax: Math.max(...this.state.autocorrelationBuffer)
            }
        };
    }
    computeAutocorrelation() {
        const signal = this.state.onsetFunction;
        const N = signal.length;
        // Compute autocorrelation for all relevant lags
        for (let lag = 0; lag <= this.maxLag && lag < N; lag++) {
            let correlation = 0;
            let count = 0;
            for (let i = 0; i < N - lag; i++) {
                correlation += signal[i] * signal[i + lag];
                count++;
            }
            // Normalize by the number of samples used
            this.state.autocorrelationBuffer[lag] = count > 0 ? correlation / count : 0;
        }
        // Normalize autocorrelation (divide by zero-lag value)
        const maxCorr = this.state.autocorrelationBuffer[0];
        if (maxCorr > 0) {
            for (let i = 0; i <= this.maxLag; i++) {
                this.state.autocorrelationBuffer[i] /= maxCorr;
            }
        }
    }
    findTempoCandidates() {
        const candidates = [];
        const hopTimeSeconds = this.parameters.bufferSize / this.parameters.sampleRate;
        // Find peaks in autocorrelation function
        const peaks = algorithm_interface_1.AlgorithmUtils.findPeaks(Array.from(this.state.autocorrelationBuffer.slice(this.minLag, this.maxLag + 1)), this.peakThreshold, Math.floor(this.minLag * 0.1) // Minimum distance between peaks
        );
        for (const peakIdx of peaks) {
            const lag = peakIdx + this.minLag;
            const strength = this.state.autocorrelationBuffer[lag];
            // Convert lag to BPM
            const periodSeconds = lag * hopTimeSeconds;
            const bpm = 60 / periodSeconds;
            // Validate BPM range
            if (bpm >= this.parameters.minBpm && bpm <= this.parameters.maxBpm) {
                candidates.push({ bpm, strength, lag });
            }
        }
        // Sort by strength (highest first)
        candidates.sort((a, b) => b.strength - a.strength);
        // Keep only top candidates to avoid noise
        return candidates.slice(0, 5);
    }
    selectBestCandidate(candidates) {
        if (candidates.length === 1) {
            return candidates[0];
        }
        // Score candidates based on multiple factors
        let bestCandidate = candidates[0];
        let bestScore = 0;
        for (const candidate of candidates) {
            let score = candidate.strength; // Base score from autocorrelation strength
            // Bonus for consistency with previous estimates
            if (this.state.lastEstimate > 0) {
                const bpmDiff = Math.abs(candidate.bpm - this.state.lastEstimate);
                const consistencyBonus = Math.max(0, 1 - (bpmDiff / 20)); // 20 BPM tolerance
                score += consistencyBonus * 0.3;
            }
            // Bonus for common tempo ranges (preference for musical tempos)
            if (candidate.bpm >= 80 && candidate.bpm <= 160) {
                score += 0.1; // Slight preference for common musical tempos
            }
            // Penalty for very high or very low tempos
            if (candidate.bpm < 60 || candidate.bpm > 200) {
                score *= 0.9;
            }
            if (score > bestScore) {
                bestScore = score;
                bestCandidate = candidate;
            }
        }
        return bestCandidate;
    }
    calculateConfidence(bestCandidate, allCandidates) {
        let confidence = bestCandidate.strength;
        // Factor in peak prominence (how much stronger than second-best)
        if (allCandidates.length > 1) {
            const secondBest = allCandidates[1];
            const prominence = (bestCandidate.strength - secondBest.strength) / bestCandidate.strength;
            confidence *= (0.5 + prominence * 0.5); // Scale by prominence
        }
        // Factor in historical confidence
        if (this.state.confidenceHistory.length > 0) {
            const recentHistory = this.state.confidenceHistory.slice(-5);
            const avgHistoricalConfidence = recentHistory.reduce((sum, c) => sum + c, 0) / recentHistory.length;
            confidence = confidence * 0.7 + avgHistoricalConfidence * this.confidenceDecay * 0.3;
        }
        // Factor in tempo stability
        if (this.state.lastEstimate > 0) {
            const bpmDiff = Math.abs(bestCandidate.bpm - this.state.lastEstimate);
            const stability = Math.max(0, 1 - (bpmDiff / 30)); // 30 BPM tolerance
            confidence *= (0.8 + stability * 0.2);
        }
        return Math.max(0, Math.min(1, confidence));
    }
    generateIntervals(bpm) {
        // Generate theoretical intervals based on BPM for compatibility
        const interval = 60 / bpm;
        const numIntervals = Math.min(10, this.state.onsetFunction.length - 1);
        return new Array(numIntervals).fill(interval);
    }
    generateOnsets(intervals, currentTime) {
        // Generate synthetic onset times for compatibility
        const onsets = [];
        let time = currentTime - intervals.reduce((sum, interval) => sum + interval, 0);
        onsets.push(time);
        for (const interval of intervals) {
            time += interval;
            onsets.push(time);
        }
        return onsets;
    }
    estimateMemoryUsage() {
        const baseMemory = super.estimateMemoryUsage();
        // History buffers
        const historyMemory = (this.state.energyHistory.length * 8 + // energy history (numbers)
            this.state.onsetFunction.length * 8 + // onset function (numbers)
            this.state.confidenceHistory.length * 8 // confidence history (numbers)
        );
        // Autocorrelation buffer
        const autocorrMemory = this.state.autocorrelationBuffer.length * 4; // Float32Array
        // Energy buffer
        const energyBufferMemory = this.energyBuffer.length * 4; // Float32Array
        return baseMemory + historyMemory + autocorrMemory + energyBufferMemory;
    }
}
exports.AutocorrelationAlgorithm = AutocorrelationAlgorithm;
