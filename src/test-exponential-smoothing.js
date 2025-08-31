// Manual verification of exponential smoothing calculation
// α = 0.3 (EXPONENTIAL_SMOOTHING_ALPHA)
// S_t = α * X_t + (1-α) * S_{t-1}

console.log('=== Exponential Smoothing Verification ===');
console.log('Alpha (α) = 0.3');
console.log('Formula: S_t = α * X_t + (1-α) * S_{t-1}');
console.log('');

// Test with sample data
const alpha = 0.3;
const bpmValues = [100, 120, 110, 130, 125];

let exponentialSmoothing = bpmValues[0]; // Initialize with first value
console.log(`Point 1: BPM=${bpmValues[0]}, ExpSmooth=${exponentialSmoothing.toFixed(2)} (initial)`);

for (let i = 1; i < bpmValues.length; i++) {
  const currentBPM = bpmValues[i];
  const previousSmooth = exponentialSmoothing;
  
  exponentialSmoothing = alpha * currentBPM + (1 - alpha) * previousSmooth;
  
  console.log(`Point ${i + 1}: BPM=${currentBPM}, ExpSmooth=${exponentialSmoothing.toFixed(2)}`);
  console.log(`  Calculation: ${alpha} * ${currentBPM} + ${1 - alpha} * ${previousSmooth.toFixed(2)} = ${exponentialSmoothing.toFixed(2)}`);
}

console.log('');
console.log('=== Beat Onset Detection Verification ===');
console.log('Threshold: >5 BPM change');
console.log('');

for (let i = 1; i < bpmValues.length; i++) {
  const current = bpmValues[i];
  const previous = bpmValues[i - 1];
  const change = Math.abs(current - previous);
  const beatOnset = change > 5;
  
  console.log(`${previous} -> ${current}: Change=${change}, BeatOnset=${beatOnset}`);
}

// Test the specific failing case from the test
console.log('');
console.log('=== Test Case Verification ===');
console.log('120 -> 126: Change=6, Expected BeatOnset=true');
const testChange = Math.abs(126 - 120);
const testBeatOnset = testChange > 5;
console.log(`Actual: Change=${testChange}, BeatOnset=${testBeatOnset}`);