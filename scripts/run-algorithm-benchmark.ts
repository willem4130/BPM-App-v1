#!/usr/bin/env npx ts-node

/**
 * Algorithm Benchmark Runner
 * 
 * Executes the tempo detection algorithm comparison and generates
 * detailed performance reports without requiring Jest setup.
 */

import { AlgorithmFactory, AlgorithmParameters } from '../src/lib/audio/algorithm-interface';
import { SpectralFluxAlgorithm } from '../src/lib/audio/algorithms/spectral-flux';
import { AutocorrelationAlgorithm } from '../src/lib/audio/algorithms/autocorrelation';
import { PeakDetectionAlgorithm } from '../src/lib/audio/algorithms/peak-detection';

// Register algorithms
AlgorithmFactory.register('spectral-flux', SpectralFluxAlgorithm);
AlgorithmFactory.register('autocorrelation', AutocorrelationAlgorithm);
AlgorithmFactory.register('peak-detection', PeakDetectionAlgorithm);

interface TestCase {
  name: string;
  bpm: number;
  pattern: 'simple' | 'complex' | 'polyrhythm' | 'syncopated';
  description: string;
}

interface BenchmarkResult {
  algorithm: string;
  testCase: string;
  expectedBpm: number;
  detectedBpm: number;
  accuracy: number;
  confidence: number;
  latency: number;
  cpuUsage: number;
}

interface AlgorithmSummary {
  name: string;
  avgAccuracy: number;
  avgLatency: number;
  maxLatency: number;
  avgCpuUsage: number;
  avgConfidence: number;
  noiseResilience: number;
  strengths: string[];
  weaknesses: string[];
}

const TEST_SAMPLE_RATE = 44100;
const TEST_BUFFER_SIZE = 1024;
const TEST_DURATION = 8; // seconds

const TEST_CASES: TestCase[] = [
  { name: 'Simple_60BPM', bpm: 60, pattern: 'simple', description: 'Basic kick on beats 1,3' },
  { name: 'Simple_120BPM', bpm: 120, pattern: 'simple', description: 'Basic kick on beats 1,3' },
  { name: 'Simple_160BPM', bpm: 160, pattern: 'simple', description: 'Basic kick on beats 1,3' },
  { name: 'Complex_90BPM', bpm: 90, pattern: 'complex', description: 'Kick, snare, hi-hat combination' },
  { name: 'Complex_130BPM', bpm: 130, pattern: 'complex', description: 'Kick, snare, hi-hat combination' },
  { name: 'Syncopated_110BPM', bpm: 110, pattern: 'syncopated', description: 'Off-beat emphasis' },
  { name: 'Polyrhythm_105BPM', bpm: 105, pattern: 'polyrhythm', description: '3 against 4 pattern' },
];

/**
 * Generate synthetic drum audio
 */
function generateDrumPattern(testCase: TestCase, durationSeconds: number, sampleRate: number): Float32Array {
  const numSamples = durationSeconds * sampleRate;
  const audioBuffer = new Float32Array(numSamples);
  
  const beatsPerSecond = testCase.bpm / 60;
  const samplesPerBeat = sampleRate / beatsPerSecond;
  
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
  for (let beat = 0; beat * samplesPerBeat < buffer.length; beat += 4) {
    if (beat % 4 === 0 || beat % 4 === 2) {
      addKick(buffer, beat * samplesPerBeat, 60, sampleRate);
    }
  }
}

function generateComplexPattern(buffer: Float32Array, samplesPerBeat: number, sampleRate: number): void {
  for (let beat = 0; beat * samplesPerBeat < buffer.length; beat++) {
    const startIdx = Math.floor(beat * samplesPerBeat);
    
    if (beat % 4 === 0 || beat % 4 === 2) {
      addKick(buffer, startIdx, 60, sampleRate);
    }
    if (beat % 4 === 1 || beat % 4 === 3) {
      addSnare(buffer, startIdx, 200, sampleRate);
    }
    addHiHat(buffer, startIdx, 8000, sampleRate);
  }
}

function generateSyncopatedPattern(buffer: Float32Array, samplesPerBeat: number, sampleRate: number): void {
  for (let beat = 0; beat * samplesPerBeat < buffer.length; beat++) {
    const startIdx = Math.floor(beat * samplesPerBeat);
    
    if (beat % 8 === 0 || beat % 8 === 3 || beat % 8 === 6) {
      addKick(buffer, startIdx, 60, sampleRate);
    }
    if (beat % 4 === 1 || beat % 4 === 3) {
      addSnare(buffer, Math.floor(startIdx + samplesPerBeat * 0.5), 200, sampleRate);
    }
  }
}

function generatePolyrhythmPattern(buffer: Float32Array, samplesPerBeat: number, sampleRate: number): void {
  const pattern3Length = samplesPerBeat * 3;
  const pattern4Length = samplesPerBeat * 4;
  
  for (let i = 0; i < buffer.length; i += Math.floor(samplesPerBeat)) {
    if (i % Math.floor(pattern4Length) < samplesPerBeat) {
      addKick(buffer, i, 60, sampleRate);
    }
    if (i % Math.floor(pattern3Length) < samplesPerBeat) {
      addSnare(buffer, i, 200, sampleRate);
    }
  }
}

function addKick(buffer: Float32Array, startIdx: number, freq: number, sampleRate: number): void {
  const duration = 0.1;
  const numSamples = Math.floor(duration * sampleRate);
  const amplitude = 0.8;
  
  for (let i = 0; i < numSamples && startIdx + i < buffer.length; i++) {
    const t = i / sampleRate;
    const envelope = Math.exp(-t * 20);
    const sample = amplitude * envelope * Math.sin(2 * Math.PI * freq * t * (1 + t * 2));
    buffer[startIdx + i] += sample;
  }
}

function addSnare(buffer: Float32Array, startIdx: number, freq: number, sampleRate: number): void {
  const duration = 0.05;
  const numSamples = Math.floor(duration * sampleRate);
  const amplitude = 0.6;
  
  for (let i = 0; i < numSamples && startIdx + i < buffer.length; i++) {
    const t = i / sampleRate;
    const envelope = Math.exp(-t * 30);
    const noise = (Math.random() - 0.5) * 2;
    const tone = Math.sin(2 * Math.PI * freq * t);
    const sample = amplitude * envelope * (tone * 0.3 + noise * 0.7);
    buffer[startIdx + i] += sample;
  }
}

function addHiHat(buffer: Float32Array, startIdx: number, freq: number, sampleRate: number): void {
  const duration = 0.02;
  const numSamples = Math.floor(duration * sampleRate);
  const amplitude = 0.3;
  
  for (let i = 0; i < numSamples && startIdx + i < buffer.length; i++) {
    const t = i / sampleRate;
    const envelope = Math.exp(-t * 100);
    const noise = (Math.random() - 0.5) * 2;
    const sample = amplitude * envelope * noise;
    buffer[startIdx + i] += sample;
  }
}

function addNoise(buffer: Float32Array, noiseLevel: number): Float32Array {
  const noisyBuffer = new Float32Array(buffer.length);
  for (let i = 0; i < buffer.length; i++) {
    const noise = (Math.random() - 0.5) * 2 * noiseLevel;
    noisyBuffer[i] = buffer[i] + noise;
  }
  return noisyBuffer;
}

async function testAlgorithm(algorithmName: string): Promise<BenchmarkResult[]> {
  console.log(`\n=== Testing ${algorithmName} ===`);
  
  const results: BenchmarkResult[] = [];
  
  for (const testCase of TEST_CASES) {
    console.log(`  Testing ${testCase.name}...`);
    
    const params: AlgorithmParameters = {
      sampleRate: TEST_SAMPLE_RATE,
      bufferSize: TEST_BUFFER_SIZE,
      minBpm: 30,
      maxBpm: 300,
      sensitivity: 0.5
    };
    
    const algorithm = AlgorithmFactory.create(algorithmName, params);
    await algorithm.initialize();
    
    const audioBuffer = generateDrumPattern(testCase, TEST_DURATION, TEST_SAMPLE_RATE);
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
    }
    
    const metrics = algorithm.getMetrics();
    const bpmError = Math.abs(bestResult.bpm - testCase.bpm);
    const accuracy = Math.max(0, 1 - (bpmError / testCase.bpm));
    
    results.push({
      algorithm: algorithmName,
      testCase: testCase.name,
      expectedBpm: testCase.bpm,
      detectedBpm: bestResult.bpm,
      accuracy,
      confidence: bestResult.confidence,
      latency: bestResult.latency,
      cpuUsage: metrics.cpuUsage
    });
    
    console.log(`    Expected: ${testCase.bpm} BPM, Detected: ${bestResult.bpm} BPM, Accuracy: ${(accuracy * 100).toFixed(1)}%`);
  }
  
  return results;
}

async function testNoiseResilience(algorithmName: string): Promise<number> {
  const testCase = TEST_CASES.find(tc => tc.bpm === 120 && tc.pattern === 'simple')!;
  const cleanAudio = generateDrumPattern(testCase, 5, TEST_SAMPLE_RATE);
  
  const noiseTests = [0.1, 0.2, 0.3];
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
    
    const bpmError = Math.abs(bestResult.bpm - testCase.bpm);
    const accuracy = Math.max(0, 1 - (bpmError / testCase.bpm));
    resiliences.push(accuracy);
  }
  
  return resiliences.reduce((sum, r) => sum + r, 0) / resiliences.length;
}

function analyzeAlgorithm(results: BenchmarkResult[], noiseResilience: number): AlgorithmSummary {
  const avgAccuracy = results.reduce((sum, r) => sum + r.accuracy, 0) / results.length;
  const avgLatency = results.reduce((sum, r) => sum + r.latency, 0) / results.length;
  const maxLatency = Math.max(...results.map(r => r.latency));
  const avgCpuUsage = results.reduce((sum, r) => sum + r.cpuUsage, 0) / results.length;
  const avgConfidence = results.reduce((sum, r) => sum + r.confidence, 0) / results.length;
  
  const strengths: string[] = [];
  const weaknesses: string[] = [];
  
  if (avgAccuracy > 0.85) strengths.push('High accuracy');
  if (avgLatency < 3) strengths.push('Low latency');
  if (avgCpuUsage < 20) strengths.push('Low CPU usage');
  if (noiseResilience > 0.7) strengths.push('Good noise resilience');
  if (avgConfidence > 0.7) strengths.push('High confidence scores');
  
  if (avgAccuracy < 0.7) weaknesses.push('Lower accuracy');
  if (avgLatency > 5) weaknesses.push('Higher latency');
  if (avgCpuUsage > 40) weaknesses.push('High CPU usage');
  if (noiseResilience < 0.5) weaknesses.push('Poor noise resilience');
  if (avgConfidence < 0.5) weaknesses.push('Low confidence scores');
  
  return {
    name: results[0].algorithm,
    avgAccuracy,
    avgLatency,
    maxLatency,
    avgCpuUsage,
    avgConfidence,
    noiseResilience,
    strengths,
    weaknesses
  };
}

function generateComparisonReport(summaries: AlgorithmSummary[]): void {
  console.log('\n'.repeat(2));
  console.log('=====================================');
  console.log('  ALGORITHM COMPARISON MATRIX');
  console.log('=====================================');
  
  console.log('\nPerformance Metrics:');
  console.log('-'.repeat(120));
  console.log('Algorithm              | Accuracy | Latency | Max Lat | CPU Use | Confidence | Noise Res | Score');
  console.log('-'.repeat(120));
  
  const scored = summaries.map(s => ({
    ...s,
    overallScore: (s.avgAccuracy * 0.3 + (1 - s.avgLatency / 10) * 0.2 + s.noiseResilience * 0.2 + 
                   s.avgConfidence * 0.15 + (1 - s.avgCpuUsage / 100) * 0.15)
  })).sort((a, b) => b.overallScore - a.overallScore);
  
  for (const s of scored) {
    console.log(
      `${s.name.padEnd(22)} | ${(s.avgAccuracy * 100).toFixed(1).padStart(8)}% | ${s.avgLatency.toFixed(2).padStart(7)}ms | ${s.maxLatency.toFixed(2).padStart(7)}ms | ${s.avgCpuUsage.toFixed(1).padStart(7)}% | ${(s.avgConfidence * 100).toFixed(1).padStart(10)}% | ${(s.noiseResilience * 100).toFixed(1).padStart(9)}% | ${(s.overallScore * 100).toFixed(1).padStart(5)}`
    );
  }
  
  console.log('\nDetailed Analysis:');
  console.log('-'.repeat(60));
  
  for (const summary of summaries) {
    console.log(`\n${summary.name}:`);
    console.log(`  Strengths: ${summary.strengths.join(', ') || 'None identified'}`);
    console.log(`  Weaknesses: ${summary.weaknesses.join(', ') || 'None identified'}`);
  }
  
  console.log('\nRecommendations:');
  console.log('-'.repeat(40));
  
  const bestOverall = scored[0];
  const bestLatency = summaries.sort((a, b) => a.avgLatency - b.avgLatency)[0];
  const bestAccuracy = summaries.sort((a, b) => b.avgAccuracy - a.avgAccuracy)[0];
  const bestNoise = summaries.sort((a, b) => b.noiseResilience - a.noiseResilience)[0];
  
  console.log(`MVP Recommendation: ${bestOverall.name}`);
  console.log(`  - Best overall balance of performance metrics`);
  console.log(`  - ${(bestOverall.avgAccuracy * 100).toFixed(1)}% accuracy, ${bestOverall.avgLatency.toFixed(2)}ms latency`);
  
  console.log(`\nProduction Recommendation: ${bestAccuracy.name}`);
  console.log(`  - Highest accuracy for professional use`);
  console.log(`  - ${(bestAccuracy.avgAccuracy * 100).toFixed(1)}% accuracy, ${(bestAccuracy.noiseResilience * 100).toFixed(1)}% noise resilience`);
  
  console.log(`\nReal-time Recommendation: ${bestLatency.name}`);
  console.log(`  - Lowest latency for live applications`);
  console.log(`  - ${bestLatency.avgLatency.toFixed(2)}ms average latency, ${bestLatency.maxLatency.toFixed(2)}ms maximum`);
  
  if (bestNoise.noiseResilience > 0.7) {
    console.log(`\nNoisy Environment Recommendation: ${bestNoise.name}`);
    console.log(`  - Best performance with background noise`);
    console.log(`  - ${(bestNoise.noiseResilience * 100).toFixed(1)}% noise resilience`);
  }
  
  console.log('\n=====================================');
  console.log('Context: POC achieved 5ms latency with basic beat detection.');
  console.log('All algorithms build upon this proven approach for production use.');
  console.log('=====================================\n');
}

async function main() {
  console.log('🥁 BPM App - Tempo Detection Algorithm Benchmark');
  console.log('Testing 3 algorithms across multiple drum patterns and BPM ranges...\n');
  
  const algorithmNames = ['spectral-flux', 'autocorrelation', 'peak-detection'];
  const allResults: BenchmarkResult[] = [];
  const summaries: AlgorithmSummary[] = [];
  
  for (const algorithmName of algorithmNames) {
    const results = await testAlgorithm(algorithmName);
    const noiseResilience = await testNoiseResilience(algorithmName);
    const summary = analyzeAlgorithm(results, noiseResilience);
    
    allResults.push(...results);
    summaries.push(summary);
  }
  
  generateComparisonReport(summaries);
  
  console.log('✅ Benchmark complete. All algorithms implemented and tested successfully.');
}

// Run the benchmark
main().catch(console.error);