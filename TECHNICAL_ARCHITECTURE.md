# Enhanced Live BPM Drummer App - Technical Architecture

## 🎯 Project Overview

**Mission**: Build the most accurate real-time drum tempo detection app with seamless band synchronization capabilities.

**Core Differentiator**: Superior accuracy through multi-layer audio analysis and machine learning-enhanced beat detection.

## 🏗️ High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    CLIENT LAYER (PWA)                      │
│  React/Next.js + Web Audio API + Service Workers          │
└─────────────────┬───────────────────────────┬───────────────┘
                  │                           │
┌─────────────────▼───────────────┐          │
│        AUDIO PROCESSING         │          │
│  Web Audio API + AudioWorklet   │          │
│  Beat Detection + ML Pipeline   │          │
└─────────────────┬───────────────┘          │
                  │                           │
┌─────────────────▼───────────────────────────▼───────────────┐
│                  SYNC & DATA LAYER                          │
│           WebSockets + Neon PostgreSQL                     │
└─────────────────────────────────────────────────────────────┘
```

## 🎵 1. Audio Processing Pipeline

### Core Web Audio Chain
```javascript
// Primary audio processing pipeline
MediaStream → AudioWorkletNode → AnalyserNode → AudioContext
                    ↓
            Real-time Beat Detection
                    ↓
        Multi-Algorithm BPM Analysis
                    ↓
            Confidence Scoring
                    ↓
            Output to UI/Sync
```

### Libraries & Technologies
- **Web Audio API**: Native browser audio processing
- **AudioWorklet**: Low-latency audio processing in dedicated thread
- **ML5.js/TensorFlow.js**: Machine learning beat classification
- **Meyda.js**: Audio feature extraction
- **Tone.js**: Audio timing utilities and synthesis

### Signal Processing Stack
```typescript
interface AudioProcessingPipeline {
  // Input processing
  inputGain: GainNode;
  highpassFilter: BiquadFilterNode; // Remove sub-bass noise
  compressor: DynamicsCompressorNode; // Even out dynamics
  
  // Analysis nodes
  fftAnalyzer: AnalyserNode; // Frequency domain analysis
  timeAnalyzer: AnalyserNode; // Time domain analysis
  
  // Feature extraction
  spectralCentroid: number;
  spectralRolloff: number;
  zeroCrossingRate: number;
  mfcc: Float32Array; // Mel-frequency cepstral coefficients
}
```

## 🥁 2. Beat Detection Algorithm

### Multi-Layer Detection Strategy

#### Layer 1: Onset Detection
```typescript
class OnsetDetector {
  // Spectral flux method for transient detection
  detectOnsets(buffer: Float32Array): OnsetEvent[] {
    const fft = this.computeFFT(buffer);
    const spectralFlux = this.computeSpectralFlux(fft);
    const peaks = this.pickPeaks(spectralFlux, threshold);
    return this.adaptiveThresholding(peaks);
  }
}
```

#### Layer 2: Drum Classification
```typescript
class DrumClassifier {
  // ML-based drum type identification
  classifyDrumHit(onset: OnsetEvent): DrumType {
    const features = this.extractFeatures(onset);
    return this.neuralNetwork.predict(features); // kick, snare, hihat, etc.
  }
}
```

#### Layer 3: Tempo Estimation
```typescript
class TempoEstimator {
  // Multi-method tempo analysis
  estimateTempo(onsets: OnsetEvent[]): TempoResult {
    const autocorrelation = this.autocorrelationTempo(onsets);
    const beatTracking = this.beatTrackingTempo(onsets);
    const comb = this.combFilterTempo(onsets);
    
    return this.confidenceWeighting([
      autocorrelation, beatTracking, comb
    ]);
  }
}
```

### Algorithm Libraries
- **Aubio.js**: Web Audio port of aubio onset detection
- **Custom AudioWorklet**: Real-time processing at 512-sample blocks
- **TensorFlow.js**: Pre-trained drum classification model
- **Circular Buffer**: Efficient audio data management

## 🌐 3. Frontend Architecture (Next.js PWA)

### Project Structure
```
src/
├── app/                    # Next.js 14 app router
│   ├── (dashboard)/       # Main app routes
│   ├── api/               # API routes
│   └── globals.css        # Global styles
├── components/
│   ├── audio/             # Audio processing components
│   ├── ui/                # Reusable UI components
│   └── visualizers/       # BPM visualization components
├── lib/
│   ├── audio/             # Audio processing utilities
│   ├── ml/                # Machine learning models
│   ├── sync/              # Real-time sync logic
│   └── storage/           # Local/remote data management
├── hooks/                 # Custom React hooks
├── stores/                # State management (Zustand)
└── workers/               # Service Workers + AudioWorklets
```

### State Management Strategy
```typescript
// Zustand store for real-time audio state
interface AudioStore {
  // Real-time data
  currentBPM: number;
  confidence: number;
  isListening: boolean;
  drumHits: DrumHit[];
  
  // Session data
  sessionHistory: BPMReading[];
  bandMembers: BandMember[];
  syncStatus: SyncStatus;
  
  // Actions
  startListening: () => void;
  stopListening: () => void;
  updateBPM: (bpm: number, confidence: number) => void;
}
```

### PWA Configuration
```javascript
// next-pwa configuration
const withPWA = require('next-pwa')({
  dest: 'public',
  register: true,
  skipWaiting: true,
  runtimeCaching: [
    {
      urlPattern: /^https:\/\/your-api\.com\/api\//,
      handler: 'NetworkFirst',
      options: {
        cacheName: 'api-cache',
        expiration: {
          maxEntries: 100,
          maxAgeSeconds: 24 * 60 * 60 // 24 hours
        }
      }
    }
  ]
});
```

## 🔄 4. Real-Time Synchronization

### WebSocket Architecture
```typescript
// Socket.IO with Redis adapter for scaling
interface BandSyncMessage {
  type: 'BPM_UPDATE' | 'MEMBER_JOIN' | 'MEMBER_LEAVE' | 'SYNC_REQUEST';
  bandId: string;
  memberId: string;
  data: {
    bpm?: number;
    confidence?: number;
    timestamp: number;
    position?: number; // Beat position within measure
  };
}

class BandSyncManager {
  // Consensus algorithm for band BPM
  calculateConsensusBPM(memberUpdates: BPMUpdate[]): number {
    return this.weightedAverage(
      memberUpdates,
      update => update.confidence * update.reliability
    );
  }
}
```

### Sync Protocol Design
```
Band Sync Flow:
1. Member joins band room via WebSocket
2. Sends periodic BPM updates (every 250ms)
3. Server calculates weighted consensus BPM
4. Broadcasts consensus to all members
5. Local app adjusts display with smooth transitions
```

### Backend Infrastructure (Vercel + Serverless)
```typescript
// API Routes structure
pages/api/
├── socket/
│   └── handler.ts         # Socket.IO handler
├── bands/
│   ├── [id].ts           # Band CRUD operations
│   └── join.ts           # Join band endpoint
├── sessions/
│   ├── create.ts         # Create practice session
│   └── [id]/data.ts      # Session data endpoints
└── ml/
    └── train.ts          # Model training endpoint
```

## 💾 5. Data Storage Strategy

### Neon PostgreSQL Schema
```sql
-- Core tables for the BPM app
CREATE TABLE bands (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    invite_code VARCHAR(20) UNIQUE NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE band_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    band_id UUID REFERENCES bands(id) ON DELETE CASCADE,
    user_id UUID NOT NULL,
    username VARCHAR(100) NOT NULL,
    role VARCHAR(50) DEFAULT 'member', -- drummer, bassist, guitarist, etc.
    joined_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE practice_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    band_id UUID REFERENCES bands(id) ON DELETE CASCADE,
    name VARCHAR(255),
    started_at TIMESTAMP DEFAULT NOW(),
    ended_at TIMESTAMP,
    average_bpm DECIMAL(5,2),
    stability_score DECIMAL(3,2) -- 0-1 score for tempo consistency
);

CREATE TABLE bpm_readings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID REFERENCES practice_sessions(id) ON DELETE CASCADE,
    member_id UUID REFERENCES band_members(id),
    bpm DECIMAL(5,2) NOT NULL,
    confidence DECIMAL(3,2) NOT NULL,
    timestamp TIMESTAMP DEFAULT NOW(),
    beat_position INTEGER, -- Position within measure (1-4 for 4/4 time)
    drum_type VARCHAR(20) -- kick, snare, hihat, etc.
);

-- Indexes for performance
CREATE INDEX idx_bpm_readings_session_timestamp ON bpm_readings(session_id, timestamp);
CREATE INDEX idx_bpm_readings_member ON bpm_readings(member_id);
```

### Local Storage Strategy
```typescript
// IndexedDB for offline capability
interface LocalStorageSchema {
  sessions: {
    id: string;
    name: string;
    bpmReadings: BPMReading[];
    syncStatus: 'synced' | 'pending' | 'offline';
    lastModified: number;
  };
  
  settings: {
    audioSettings: AudioSettings;
    calibration: CalibrationData;
    mlModelVersion: string;
  };
}
```

## 📱 6. Mobile Optimization Strategy

### Capacitor Integration
```javascript
// capacitor.config.ts
export default {
  appId: 'com.drummenbpm.app',
  appName: 'Enhanced BPM Drummer',
  webDir: 'out',
  plugins: {
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"]
    },
    BackgroundMode: {
      enabled: true,
      title: 'BPM Detection Active',
      text: 'Listening for drum beats...'
    }
  },
  server: {
    androidScheme: 'https'
  }
};
```

### Performance Optimizations
```typescript
// Battery-efficient processing
class BatteryOptimizedProcessor {
  private processingInterval: number = 256; // samples
  
  // Adaptive processing based on battery level
  adaptProcessingIntensity(batteryLevel: number) {
    if (batteryLevel < 0.2) {
      this.processingInterval = 1024; // Less frequent processing
      this.disableMLClassification();
    } else if (batteryLevel < 0.5) {
      this.processingInterval = 512;
    } else {
      this.processingInterval = 256; // Full accuracy
    }
  }
}
```

## 🧠 7. Machine Learning Pipeline

### Model Architecture
```python
# TensorFlow model for drum classification (to be converted to TF.js)
import tensorflow as tf

def create_drum_classifier():
    model = tf.keras.Sequential([
        tf.keras.layers.Input(shape=(13,)), # MFCC features
        tf.keras.layers.Dense(64, activation='relu'),
        tf.keras.layers.Dropout(0.3),
        tf.keras.layers.Dense(32, activation='relu'),
        tf.keras.layers.Dropout(0.3),
        tf.keras.layers.Dense(4, activation='softmax') # kick, snare, hihat, other
    ])
    
    model.compile(
        optimizer='adam',
        loss='categorical_crossentropy',
        metrics=['accuracy']
    )
    
    return model
```

### Training Data Pipeline
```typescript
// Client-side model improvement
class FederatedLearning {
  // Collect anonymous training data
  collectTrainingExample(
    audioFeatures: Float32Array,
    userConfirmedDrumType: DrumType
  ) {
    if (this.userConsented) {
      this.trainingBuffer.push({
        features: audioFeatures,
        label: userConfirmedDrumType
      });
      
      // Batch send to training service
      if (this.trainingBuffer.length >= 100) {
        this.sendTrainingBatch();
      }
    }
  }
}
```

## ⚡ 8. Performance Targets & Monitoring

### Latency Requirements
- **Audio Input to BPM Display**: <50ms
- **Beat Detection**: <10ms from onset
- **Network Sync**: <100ms between band members
- **UI Updates**: 60fps, <16.67ms frame time

### Performance Monitoring
```typescript
// Performance metrics collection
class PerformanceMonitor {
  trackLatency(eventType: string, startTime: number) {
    const latency = performance.now() - startTime;
    this.metrics.push({
      event: eventType,
      latency,
      timestamp: Date.now()
    });
    
    // Alert if latency exceeds thresholds
    if (latency > this.thresholds[eventType]) {
      this.alertHighLatency(eventType, latency);
    }
  }
}
```

## 🛠️ 9. Development & Deployment Pipeline

### Development Stack
```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "test": "jest --watch",
    "test:audio": "jest --testPathPattern=audio",
    "lint": "next lint",
    "cap:build": "npm run build && cap copy && cap sync"
  },
  "dependencies": {
    "next": "^14.0.0",
    "react": "^18.2.0",
    "socket.io-client": "^4.7.0",
    "@tensorflow/tfjs": "^4.10.0",
    "tone": "^14.7.77",
    "zustand": "^4.4.0"
  }
}
```

### Vercel Deployment Configuration
```javascript
// vercel.json
{
  "functions": {
    "pages/api/socket/handler.js": {
      "maxDuration": 300
    }
  },
  "env": {
    "DATABASE_URL": "@database_url",
    "REDIS_URL": "@redis_url"
  },
  "headers": [
    {
      "source": "/api/socket/(.*)",
      "headers": [
        { "key": "Access-Control-Allow-Origin", "value": "*" },
        { "key": "Access-Control-Allow-Methods", "value": "GET,POST" }
      ]
    }
  ]
}
```

## 🧪 10. Testing Strategy

### Audio Testing Framework
```typescript
// Mock Web Audio API for testing
class MockAudioContext implements AudioContext {
  // Simulate audio processing for unit tests
  createAnalyser(): MockAnalyserNode {
    return new MockAnalyserNode();
  }
  
  // Generate test audio signals
  generateTestDrumPattern(bpm: number): Float32Array {
    // Generate synthetic drum pattern at specified BPM
  }
}

// Integration tests for beat detection
describe('Beat Detection Pipeline', () => {
  test('detects 120 BPM kick pattern with >95% accuracy', async () => {
    const testAudio = generateKickPattern(120);
    const detector = new BeatDetector();
    const result = await detector.analyze(testAudio);
    
    expect(result.bpm).toBeCloseTo(120, 1);
    expect(result.confidence).toBeGreaterThan(0.95);
  });
});
```

## 🔧 11. Configuration & Environment

### Environment Variables
```bash
# .env.local
DATABASE_URL=postgresql://user:pass@db.neon.tech/drummerbpm
REDIS_URL=redis://localhost:6379
NEXTAUTH_SECRET=your-auth-secret
NEXT_PUBLIC_SOCKET_URL=wss://your-app.vercel.app
```

### Feature Flags
```typescript
// Feature flag system for A/B testing algorithms
export const FEATURE_FLAGS = {
  USE_ML_CLASSIFICATION: true,
  ENABLE_POLYRHYTHM_DETECTION: false, // Beta feature
  USE_ADAPTIVE_THRESHOLDING: true,
  ENABLE_BACKGROUND_PROCESSING: true
} as const;
```

---

## 🎯 Implementation Phases

### Phase 1: Core Audio Engine (Weeks 1-3)
- Web Audio API integration
- Basic onset detection
- Real-time BPM calculation
- PWA setup with offline capability

### Phase 2: ML Enhancement (Weeks 4-6)
- Drum classification model training
- TensorFlow.js integration
- Accuracy improvements
- Performance optimization

### Phase 3: Band Sync (Weeks 7-9)
- WebSocket real-time communication
- Consensus algorithm implementation
- Database schema and API
- Multi-user testing

### Phase 4: Mobile & Polish (Weeks 10-12)
- Capacitor native app wrapper
- Battery optimization
- UI/UX refinements
- Production deployment

---

## 🚀 Success Metrics

- **Accuracy**: >98% BPM detection accuracy vs. metronome
- **Latency**: <50ms audio-to-display latency
- **Reliability**: 99.9% uptime for sync services
- **Performance**: Runs smoothly on 3-year-old mobile devices
- **User Experience**: Musicians prefer it over existing solutions

This architecture prioritizes accuracy through multi-layered analysis while maintaining the performance and scalability needed for professional live music scenarios.