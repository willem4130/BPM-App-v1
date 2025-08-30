/**
 * Comprehensive Tempo Detection Accuracy Test Suite
 * 
 * Tests all three algorithms with various drum patterns and BPM ranges.
 * Measures accuracy, latency, CPU usage, and noise resilience.
 * Generates detailed comparison matrix and recommendations.
 */

import { describe, test, beforeEach, expect } from '@jest/globals';
import { TempoDetectionAlgorithm, AlgorithmParameters, AlgorithmFactory } from '../src/lib/audio/algorithm-interface';
import { SpectralFluxAlgorithm } from '../src/lib/audio/algorithms/spectral-flux';
import { AutocorrelationAlgorithm } from '../src/lib/audio/algorithms/autocorrelation';
import { PeakDetectionAlgorithm } from '../src/lib/audio/algorithms/peak-detection';

// Test configuration
const TEST_SAMPLE_RATE = 44100;
const TEST_BUFFER_SIZE = 1024;
const TEST_DURATION = 10; // seconds

interface TestCase {
  name: string;
  bpm: number;
  pattern: 'simple' | 'complex' | 'polyrhythm' | 'syncopated';
  description: string;
}

interface AlgorithmResult {
  name: string;
  accuracy: number;
  avgLatency: number;
  maxLatency: number;
  avgCpuUsage: number;
  confidence: number;
  noiseResilience: number;
  results: Array<{
    testCase: string;
    expectedBpm: number;
    detectedBpm: number;
    accuracy: number;
    confidence: number;
    latency: number;
  }>;
}

interface ComparisonMatrix {
  algorithms: AlgorithmResult[];
  bestOverall: string;
  bestForRealTime: string;
  bestForAccuracy: string;
  bestForNoise: string;
  recommendations: {
    mvp: string;
    production: string;
    lowLatency: string;
    reason: string;
  };
}

// Register algorithms
AlgorithmFactory.register('spectral-flux', SpectralFluxAlgorithm);
AlgorithmFactory.register('autocorrelation', AutocorrelationAlgorithm);
AlgorithmFactory.register('peak-detection', PeakDetectionAlgorithm);

// Test cases covering various scenarios
const TEST_CASES: TestCase[] = [
  // Simple 4/4 patterns
  { name: 'Simple_60BPM', bpm: 60, pattern: 'simple', description: 'Basic kick on beats 1,3' },
  { name: 'Simple_80BPM', bpm: 80, pattern: 'simple', description: 'Basic kick on beats 1,3' },
  { name: 'Simple_120BPM', bpm: 120, pattern: 'simple', description: 'Basic kick on beats 1,3' },
  { name: 'Simple_140BPM', bpm: 140, pattern: 'simple', description: 'Basic kick on beats 1,3' },
  { name: 'Simple_180BPM', bpm: 180, pattern: 'simple', description: 'Basic kick on beats 1,3' },
  
  // Complex patterns
  { name: 'Complex_90BPM', bpm: 90, pattern: 'complex', description: 'Kick, snare, hi-hat combination' },
  { name: 'Complex_110BPM', bpm: 110, pattern: 'complex', description: 'Kick, snare, hi-hat combination' },
  { name: 'Complex_130BPM', bpm: 130, pattern: 'complex', description: 'Kick, snare, hi-hat combination' },
  { name: 'Complex_160BPM', bpm: 160, pattern: 'complex', description: 'Kick, snare, hi-hat combination' },
  
  // Syncopated rhythms
  { name: 'Syncopated_100BPM', bpm: 100, pattern: 'syncopated', description: 'Off-beat emphasis' },
  { name: 'Syncopated_125BPM', bpm: 125, pattern: 'syncopated', description: 'Off-beat emphasis' },
  { name: 'Syncopated_150BPM', bpm: 150, pattern: 'syncopated', description: 'Off-beat emphasis' },
  
  // Polyrhythmic patterns
  { name: 'Polyrhythm_75BPM', bpm: 75, pattern: 'polyrhythm', description: '3 against 4 pattern' },
  { name: 'Polyrhythm_105BPM', bpm: 105, pattern: 'polyrhythm', description: '3 against 4 pattern' },
  { name: 'Polyrhythm_135BPM', bpm: 135, pattern: 'polyrhythm', description: '3 against 4 pattern' },
];

/**
 * Generate synthetic drum audio for testing
 */
function generateDrumPattern(testCase: TestCase, durationSeconds: number, sampleRate: number): Float32Array {
  const numSamples = durationSeconds * sampleRate;
  const audioBuffer = new Float32Array(numSamples);
  
  const beatsPerSecond = testCase.bpm / 60;
  const samplesPerBeat = sampleRate / beatsPerSecond;
  
  // Generate different patterns based on type
  switch (testCase.pattern) {
    case 'simple':
      generateSimplePattern(audioBuffer, samplesPerBeat, sampleRate);
      break;
    case 'complex':
      generateComplexPattern(audioBuffer, samplesPerBeat, sampleRate);
      break;
    case 'syncopated':
      generateSyncopatedPattern(audioBuffer, samplesPerBeat, sampleRate);
      break;
    case 'polyrhythm':
      generatePolyrhythmPattern(audioBuffer, samplesPerBeat, sampleRate);
      break;
  }
  
  return audioBuffer;
}

function generateSimplePattern(buffer: Float32Array, samplesPerBeat: number, sampleRate: number): void {
  const kickFreq = 60; // Hz
  const beatLength = samplesPerBeat;
  
  for (let beat = 0; beat * beatLength < buffer.length; beat += 4) {
    // Kick on beats 1 and 3
    if (beat % 4 === 0 || beat % 4 === 2) {
      addKick(buffer, beat * beatLength, kickFreq, sampleRate);
    }
  }
}

function generateComplexPattern(buffer: Float32Array, samplesPerBeat: number, sampleRate: number): void {
  const kickFreq = 60;
  const snareFreq = 200;
  const hihatFreq = 8000;
  
  for (let beat = 0; beat * samplesPerBeat < buffer.length; beat++) {
    const startIdx = Math.floor(beat * samplesPerBeat);
    
    // Kick on beats 1, 3
    if (beat % 4 === 0 || beat % 4 === 2) {
      addKick(buffer, startIdx, kickFreq, sampleRate);
    }
    
    // Snare on beats 2, 4
    if (beat % 4 === 1 || beat % 4 === 3) {
      addSnare(buffer, startIdx, snareFreq, sampleRate);
    }
    
    // Hi-hat on every beat
    addHiHat(buffer, startIdx, hihatFreq, sampleRate);
  }
}

function generateSyncopatedPattern(buffer: Float32Array, samplesPerBeat: number, sampleRate: number): void {
  const kickFreq = 60;
  const snareFreq = 200;
  
  for (let beat = 0; beat * samplesPerBeat < buffer.length; beat++) {
    const startIdx = Math.floor(beat * samplesPerBeat);
    
    // Syncopated kick pattern
    if (beat % 8 === 0 || beat % 8 === 3 || beat % 8 === 6) {
      addKick(buffer, startIdx, kickFreq, sampleRate);
    }
    
    // Off-beat snares
    if (beat % 4 === 1.5 || beat % 4 === 3.5) {
      addSnare(buffer, Math.floor(startIdx + samplesPerBeat * 0.5), snareFreq, sampleRate);
    }
  }
}

function generatePolyrhythmPattern(buffer: Float32Array, samplesPerBeat: number, sampleRate: number): void {
  const kickFreq = 60;
  const snareFreq = 200;
  
  // 3 against 4 polyrhythm
  const pattern3Length = samplesPerBeat * 3;
  const pattern4Length = samplesPerBeat * 4;
  
  for (let i = 0; i < buffer.length; i += Math.floor(samplesPerBeat)) {
    // Pattern in 4 (kick)
    if (i % Math.floor(pattern4Length) < samplesPerBeat) {
      addKick(buffer, i, kickFreq, sampleRate);
    }
    
    // Pattern in 3 (snare)
    if (i % Math.floor(pattern3Length) < samplesPerBeat) {
      addSnare(buffer, i, snareFreq, sampleRate);
    }
  }
}

function addKick(buffer: Float32Array, startIdx: number, freq: number, sampleRate: number): void {
  const duration = 0.1; // 100ms
  const numSamples = Math.floor(duration * sampleRate);
  const amplitude = 0.8;
  
  for (let i = 0; i < numSamples && startIdx + i < buffer.length; i++) {
    const t = i / sampleRate;
    const envelope = Math.exp(-t * 20); // Exponential decay
    const sample = amplitude * envelope * Math.sin(2 * Math.PI * freq * t * (1 + t * 2)); // Frequency sweep down
    buffer[startIdx + i] += sample;
  }
}

function addSnare(buffer: Float32Array, startIdx: number, freq: number, sampleRate: number): void {
  const duration = 0.05; // 50ms
  const numSamples = Math.floor(duration * sampleRate);
  const amplitude = 0.6;
  
  for (let i = 0; i < numSamples && startIdx + i < buffer.length; i++) {
    const t = i / sampleRate;
    const envelope = Math.exp(-t * 30);
    const noise = (Math.random() - 0.5) * 2;
    const tone = Math.sin(2 * Math.PI * freq * t);
    const sample = amplitude * envelope * (tone * 0.3 + noise * 0.7); // Mix of tone and noise
    buffer[startIdx + i] += sample;
  }
}

function addHiHat(buffer: Float32Array, startIdx: number, freq: number, sampleRate: number): void {
  const duration = 0.02; // 20ms
  const numSamples = Math.floor(duration * sampleRate);
  const amplitude = 0.3;
  
  for (let i = 0; i < numSamples && startIdx + i < buffer.length; i++) {
    const t = i / sampleRate;
    const envelope = Math.exp(-t * 100);
    const noise = (Math.random() - 0.5) * 2;
    const sample = amplitude * envelope * noise; // Pure noise
    buffer[startIdx + i] += sample;
  }
}

/**
 * Add noise to audio buffer for resilience testing
 */
function addNoise(buffer: Float32Array, noiseLevel: number): Float32Array {
  const noisyBuffer = new Float32Array(buffer.length);
  
  for (let i = 0; i < buffer.length; i++) {
    const noise = (Math.random() - 0.5) * 2 * noiseLevel;
    noisyBuffer[i] = buffer[i] + noise;
  }
  
  return noisyBuffer;
}

/**
 * Test single algorithm with all test cases
 */
async function testAlgorithm(algorithmName: string): Promise<AlgorithmResult> {
  const results: AlgorithmResult['results'] = [];
  const latencies: number[] = [];
  const cpuUsages: number[] = [];
  const confidences: number[] = [];
  
  console.log(`\n=== Testing ${algorithmName} ===`);
  
  for (const testCase of TEST_CASES) {
    console.log(`Testing ${testCase.name}...`);
    
    // Create algorithm instance
    const params: AlgorithmParameters = {
      sampleRate: TEST_SAMPLE_RATE,
      bufferSize: TEST_BUFFER_SIZE,
      minBpm: 30,
      maxBpm: 300,
      sensitivity: 0.5
    };
    
    const algorithm = AlgorithmFactory.create(algorithmName, params);
    await algorithm.initialize();
    
    // Generate test audio
    const audioBuffer = generateDrumPattern(testCase, TEST_DURATION, TEST_SAMPLE_RATE);
    
    // Process audio in chunks
    const numBuffers = Math.floor(audioBuffer.length / TEST_BUFFER_SIZE);
    let bestResult = { bpm: 0, confidence: 0, latency: 0 };
    
    for (let i = 0; i < numBuffers; i++) {
      const start = i * TEST_BUFFER_SIZE;
      const chunk = audioBuffer.slice(start, start + TEST_BUFFER_SIZE);
      const timestamp = start / TEST_SAMPLE_RATE;
      
      const result = await algorithm.processBuffer(chunk, timestamp);
      
      if (result.confidence > bestResult.confidence) {
        bestResult = result;
      }
      
      latencies.push(result.latency);
    }
    
    // Get final metrics
    const metrics = algorithm.getMetrics();
    cpuUsages.push(metrics.cpuUsage);
    confidences.push(bestResult.confidence);
    
    // Calculate accuracy
    const bpmError = Math.abs(bestResult.bpm - testCase.bpm);
    const accuracy = Math.max(0, 1 - (bpmError / testCase.bpm));
    
    results.push({
      testCase: testCase.name,
      expectedBpm: testCase.bpm,
      detectedBpm: bestResult.bpm,
      accuracy,
      confidence: bestResult.confidence,
      latency: bestResult.latency
    });
    
    console.log(`  Expected: ${testCase.bpm} BPM, Detected: ${bestResult.bpm} BPM, Accuracy: ${(accuracy * 100).toFixed(1)}%`);
  }
  
  // Test noise resilience
  const noiseResilience = await testNoiseResilience(algorithmName);
  
  // Calculate overall metrics
  const overallAccuracy = results.reduce((sum, r) => sum + r.accuracy, 0) / results.length;
  const avgLatency = latencies.reduce((sum, l) => sum + l, 0) / latencies.length;
  const maxLatency = Math.max(...latencies);
  const avgCpuUsage = cpuUsages.reduce((sum, c) => sum + c, 0) / cpuUsages.length;
  const avgConfidence = confidences.reduce((sum, c) => sum + c, 0) / confidences.length;
  
  return {
    name: algorithmName,
    accuracy: overallAccuracy,
    avgLatency,
    maxLatency,
    avgCpuUsage,
    confidence: avgConfidence,
    noiseResilience,
    results
  };
}

/**
 * Test noise resilience of algorithm
 */
async function testNoiseResilience(algorithmName: string): Promise<number> {
  const testCase = TEST_CASES.find(tc => tc.bpm === 120 && tc.pattern === 'simple')!;
  const cleanAudio = generateDrumPattern(testCase, 5, TEST_SAMPLE_RATE);
  
  const noiseTests = [0.1, 0.2, 0.3, 0.5]; // Different noise levels
  const resiliences: number[] = [];
  
  for (const noiseLevel of noiseTests) {
    const noisyAudio = addNoise(cleanAudio, noiseLevel);
    
    const params: AlgorithmParameters = {
      sampleRate: TEST_SAMPLE_RATE,
      bufferSize: TEST_BUFFER_SIZE,
      minBpm: 30,
      maxBpm: 300,
      sensitivity: 0.5
    };
    
    const algorithm = AlgorithmFactory.create(algorithmName, params);
    await algorithm.initialize();
    
    // Process noisy audio
    const numBuffers = Math.floor(noisyAudio.length / TEST_BUFFER_SIZE);
    let bestResult = { bpm: 0, confidence: 0 };
    
    for (let i = 0; i < numBuffers; i++) {
      const start = i * TEST_BUFFER_SIZE;
      const chunk = noisyAudio.slice(start, start + TEST_BUFFER_SIZE);
      const timestamp = start / TEST_SAMPLE_RATE;
      
      const result = await algorithm.processBuffer(chunk, timestamp);
      
      if (result.confidence > bestResult.confidence) {
        bestResult = result;
      }
    }
    
    // Calculate resilience (accuracy under noise)
    const bpmError = Math.abs(bestResult.bpm - testCase.bpm);
    const accuracy = Math.max(0, 1 - (bpmError / testCase.bpm));
    resiliences.push(accuracy);
  }
  
  // Return average resilience across noise levels
  return resiliences.reduce((sum, r) => sum + r, 0) / resiliences.length;
}

/**
 * Generate comparison matrix and recommendations
 */
function generateComparisonMatrix(results: AlgorithmResult[]): ComparisonMatrix {
  // Sort by different criteria
  const byAccuracy = [...results].sort((a, b) => b.accuracy - a.accuracy);
  const byLatency = [...results].sort((a, b) => a.avgLatency - b.avgLatency);
  const byNoise = [...results].sort((a, b) => b.noiseResilience - a.noiseResilience);
  
  // Calculate overall scores (weighted combination)
  const withOverallScores = results.map(result => ({
    ...result,
    overallScore: result.accuracy * 0.4 + (1 - result.avgLatency / 10) * 0.3 + result.noiseResilience * 0.3
  })).sort((a, b) => b.overallScore - a.overallScore);
  
  // Generate recommendations
  let mvpRecommendation = '';
  let productionRecommendation = '';
  let lowLatencyRecommendation = '';
  let reason = '';
  
  // MVP: Balance of accuracy and simplicity
  const mvpCandidate = withOverallScores.find(r => r.accuracy > 0.8 && r.avgLatency < 5) || withOverallScores[0];
  mvpRecommendation = mvpCandidate.name;
  
  // Production: Best overall performance
  productionRecommendation = withOverallScores[0].name;
  
  // Low latency: Fastest with reasonable accuracy
  const lowLatencyCandidate = byLatency.find(r => r.accuracy > 0.7) || byLatency[0];
  lowLatencyRecommendation = lowLatencyCandidate.name;
  
  reason = `MVP: ${mvpRecommendation} offers good balance of accuracy (${(mvpCandidate.accuracy * 100).toFixed(1)}%) and performance. ` +
          `Production: ${productionRecommendation} has highest overall score with ${(withOverallScores[0].accuracy * 100).toFixed(1)}% accuracy. ` +
          `Low-latency: ${lowLatencyRecommendation} provides ${lowLatencyCandidate.avgLatency.toFixed(2)}ms average latency.`;
  
  return {
    algorithms: results,
    bestOverall: withOverallScores[0].name,
    bestForRealTime: byLatency[0].name,
    bestForAccuracy: byAccuracy[0].name,
    bestForNoise: byNoise[0].name,
    recommendations: {
      mvp: mvpRecommendation,
      production: productionRecommendation,
      lowLatency: lowLatencyRecommendation,
      reason
    }
  };
}

// Main test suites
describe('Tempo Detection Algorithm Comparison', () => {
  let comparisonMatrix: ComparisonMatrix;
  
  beforeEach(async () => {
    // This will run once before all tests
    if (!comparisonMatrix) {
      console.log('Running comprehensive algorithm comparison...');
      
      const algorithmResults: AlgorithmResult[] = [];
      
      // Test each algorithm
      for (const algorithmName of ['spectral-flux', 'autocorrelation', 'peak-detection']) {
        const result = await testAlgorithm(algorithmName);
        algorithmResults.push(result);
      }
      
      comparisonMatrix = generateComparisonMatrix(algorithmResults);
      
      // Print detailed results
      console.log('\n=== ALGORITHM COMPARISON MATRIX ===');
      console.log('Algorithm              | Accuracy | Avg Latency | Max Latency | CPU Usage | Confidence | Noise Resilience');
      console.log('-'.repeat(110));
      
      for (const result of comparisonMatrix.algorithms) {
        console.log(
          `${result.name.padEnd(22)} | ${(result.accuracy * 100).toFixed(1).padStart(8)}% | ${result.avgLatency.toFixed(2).padStart(11)}ms | ${result.maxLatency.toFixed(2).padStart(11)}ms | ${result.avgCpuUsage.toFixed(1).padStart(9)}% | ${(result.confidence * 100).toFixed(1).padStart(10)}% | ${(result.noiseResilience * 100).toFixed(1).padStart(15)}%`
        );
      }
      
      console.log('\n=== RECOMMENDATIONS ===');
      console.log(`Best Overall: ${comparisonMatrix.bestOverall}`);
      console.log(`Best for Real-time: ${comparisonMatrix.bestForRealTime}`);
      console.log(`Best for Accuracy: ${comparisonMatrix.bestForAccuracy}`);
      console.log(`Best for Noise: ${comparisonMatrix.bestForNoise}`);
      console.log(`\nMVP Recommendation: ${comparisonMatrix.recommendations.mvp}`);
      console.log(`Production Recommendation: ${comparisonMatrix.recommendations.production}`);
      console.log(`Low-latency Recommendation: ${comparisonMatrix.recommendations.lowLatency}`);
      console.log(`\nReason: ${comparisonMatrix.recommendations.reason}`);
    }
  });
  
  test('Algorithms should be initialized and available', () => {
    expect(AlgorithmFactory.getAvailableAlgorithms()).toContain('spectral-flux');
    expect(AlgorithmFactory.getAvailableAlgorithms()).toContain('autocorrelation');
    expect(AlgorithmFactory.getAvailableAlgorithms()).toContain('peak-detection');
  });
  
  test('All algorithms should achieve minimum accuracy threshold', () => {
    for (const result of comparisonMatrix.algorithms) {
      expect(result.accuracy).toBeGreaterThan(0.6); // 60% minimum accuracy
    }
  });
  
  test('All algorithms should meet real-time performance requirements', () => {
    const maxAllowableLatency = (TEST_BUFFER_SIZE / TEST_SAMPLE_RATE) * 1000; // Buffer duration in ms
    
    for (const result of comparisonMatrix.algorithms) {
      expect(result.avgLatency).toBeLessThan(maxAllowableLatency);
    }
  });
  
  test('Recommended MVP algorithm should meet quality thresholds', () => {
    const mvpAlgorithm = comparisonMatrix.algorithms.find(a => a.name === comparisonMatrix.recommendations.mvp);
    expect(mvpAlgorithm).toBeDefined();
    expect(mvpAlgorithm!.accuracy).toBeGreaterThan(0.7);
    expect(mvpAlgorithm!.avgLatency).toBeLessThan(10);
  });
  
  test('Algorithm comparison matrix should be complete', () => {
    expect(comparisonMatrix.algorithms).toHaveLength(3);
    expect(comparisonMatrix.bestOverall).toBeTruthy();
    expect(comparisonMatrix.recommendations.mvp).toBeTruthy();
    expect(comparisonMatrix.recommendations.reason).toBeTruthy();
  });
  
  // Individual algorithm tests
  describe('Spectral Flux Algorithm', () => {
    test('should handle simple patterns accurately', async () => {
      const results = comparisonMatrix.algorithms.find(a => a.name === 'spectral-flux')!;
      const simpleResults = results.results.filter(r => r.testCase.includes('Simple'));
      const avgAccuracy = simpleResults.reduce((sum, r) => sum + r.accuracy, 0) / simpleResults.length;
      expect(avgAccuracy).toBeGreaterThan(0.8);
    });
  });
  
  describe('Autocorrelation Algorithm', () => {
    test('should handle complex patterns well', async () => {
      const results = comparisonMatrix.algorithms.find(a => a.name === 'autocorrelation')!;
      const complexResults = results.results.filter(r => r.testCase.includes('Complex') || r.testCase.includes('Polyrhythm'));
      const avgAccuracy = complexResults.reduce((sum, r) => sum + r.accuracy, 0) / complexResults.length;
      expect(avgAccuracy).toBeGreaterThan(0.7);
    });
  });
  
  describe('Peak Detection Algorithm', () => {
    test('should have low latency', async () => {
      const results = comparisonMatrix.algorithms.find(a => a.name === 'peak-detection')!;
      expect(results.avgLatency).toBeLessThan(5); // Should be very fast
    });
  });
});

// Export for external use
export { ComparisonMatrix, AlgorithmResult, testAlgorithm, generateComparisonMatrix };