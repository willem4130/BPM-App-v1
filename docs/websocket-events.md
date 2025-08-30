# Enhanced BPM Drummer App - WebSocket Events Documentation

## Overview

This document defines the real-time WebSocket communication protocol for the Enhanced BPM Drummer App. The WebSocket interface enables real-time tempo synchronization, band member coordination, and low-latency audio processing feedback.

**WebSocket URL**: `wss://your-app.vercel.app/ws`  
**Protocol Version**: v1  
**Max Message Size**: 64KB  
**Heartbeat Interval**: 5 seconds  
**Connection Timeout**: 15 seconds  

---

## Connection Lifecycle

### 1. Connection Establishment

```javascript
// Connect to WebSocket with authentication
const ws = new WebSocket('wss://your-app.vercel.app/ws', ['bpm-protocol-v1']);

// Include JWT token in connection headers (if supported) or send as first message
const authMessage = {
  type: 'auth',
  token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  timestamp: Date.now()
};
```

### 2. Authentication Flow

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Server
    
    C->>S: WebSocket Connection
    S->>C: connection_request
    C->>S: auth (with JWT token)
    S->>C: connection_ack
    Note over S: Connection authenticated
    C->>S: heartbeat (periodic)
    S->>C: heartbeat_ack
```

### 3. Session Management

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Server
    participant B as Band Members
    
    C->>S: join_session
    S->>C: session_joined
    S->>B: member_joined (broadcast)
    
    loop Real-time Sync
        C->>S: tempo_reading
        S->>S: Calculate Consensus
        S->>B: tempo_consensus (broadcast)
    end
    
    C->>S: leave_session
    S->>B: member_left (broadcast)
```

---

## Event Categories

### 1. Connection Management
- `connection_request` - Server requests authentication
- `auth` - Client authentication with JWT
- `connection_ack` - Authentication successful
- `heartbeat` - Keep-alive ping
- `heartbeat_ack` - Keep-alive response
- `disconnect` - Graceful disconnection
- `error` - Connection or protocol errors

### 2. Session Management
- `join_session` - Join practice session
- `leave_session` - Leave practice session
- `session_joined` - Confirmation of session join
- `session_left` - Confirmation of session leave
- `member_joined` - New member joined session
- `member_left` - Member left session
- `session_status_changed` - Session status update

### 3. Real-time Tempo Data
- `tempo_reading` - Individual tempo measurement
- `tempo_consensus` - Calculated group consensus
- `beat_sync` - Beat synchronization marker
- `metronome_sync` - Metronome click synchronization
- `tempo_drift_alert` - Tempo stability warning

### 4. Audio Processing
- `calibration_update` - Audio calibration changes
- `processing_stats` - Audio processing performance
- `latency_measurement` - Network/processing latency
- `audio_quality_alert` - Audio input quality issues

### 5. Band Coordination
- `chat_message` - Text communication
- `practice_note` - Practice session annotations
- `member_status` - Member availability/status
- `session_recording` - Recording start/stop events

---

## Event Schemas

### Connection Management Events

#### `connection_request`
**Direction**: Server → Client  
**Description**: Server requests client authentication
```json
{
  "type": "connection_request",
  "version": "1.0.0",
  "timestamp": 1693472400000,
  "serverInfo": {
    "nodeId": "server-01",
    "region": "us-east-1",
    "supportedFeatures": [
      "tempo_sync",
      "beat_tracking", 
      "multi_user_consensus",
      "audio_calibration"
    ]
  },
  "connectionId": "conn_1693472400_abc123def",
  "timeoutMs": 15000
}
```

#### `auth`
**Direction**: Client → Server  
**Description**: Client authentication with JWT token
```json
{
  "type": "auth",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "deviceInfo": {
    "deviceId": "mobile_iphone14_user123",
    "deviceType": "mobile",
    "platform": "iOS",
    "appVersion": "1.2.0",
    "capabilities": {
      "audioWorklet": true,
      "webAudio": true,
      "mediaDevices": true,
      "batteryApi": false
    }
  },
  "timestamp": 1693472400000
}
```

#### `connection_ack`
**Direction**: Server → Client  
**Description**: Authentication successful, connection established
```json
{
  "type": "connection_ack",
  "connectionId": "conn_1693472400_abc123def",
  "userId": "550e8400-e29b-41d4-a716-446655440000",
  "sessionConfig": {
    "heartbeatInterval": 5000,
    "maxMessageSize": 65536,
    "reconnectTimeout": 30000,
    "rateLimits": {
      "tempoReadings": 1000,
      "chatMessages": 60,
      "generalMessages": 300
    }
  },
  "serverTime": 1693472400000,
  "timestamp": 1693472400000
}
```

#### `heartbeat`
**Direction**: Bidirectional  
**Description**: Keep-alive mechanism with latency measurement
```json
{
  "type": "heartbeat",
  "timestamp": 1693472400000,
  "sequenceNumber": 1234,
  "clientStats": {
    "batteryLevel": 0.75,
    "memoryUsage": 45.2,
    "cpuUsage": 12.8,
    "audioLatency": 32.5
  }
}
```

#### `heartbeat_ack`
**Direction**: Server → Client  
**Description**: Heartbeat acknowledgment with server stats
```json
{
  "type": "heartbeat_ack",
  "timestamp": 1693472400000,
  "clientTimestamp": 1693472399950,
  "sequenceNumber": 1234,
  "latency": 50.0,
  "serverStats": {
    "activeConnections": 247,
    "serverLoad": 0.32,
    "memoryUsage": 0.68,
    "avgProcessingTime": 2.3
  }
}
```

### Session Management Events

#### `join_session`
**Direction**: Client → Server  
**Description**: Request to join a practice session
```json
{
  "type": "join_session",
  "sessionId": "550e8400-e29b-41d4-a716-446655440001",
  "bandId": "550e8400-e29b-41d4-a716-446655440002",
  "deviceInfo": {
    "deviceId": "mobile_iphone14_user123",
    "deviceType": "mobile",
    "audioSettings": {
      "sampleRate": 44100,
      "bufferSize": 512,
      "inputChannels": 1,
      "hasHeadphones": true
    },
    "calibrationProfileId": "550e8400-e29b-41d4-a716-446655440003"
  },
  "userPreferences": {
    "receiveClickTrack": false,
    "showVisualMetronome": true,
    "enableHapticFeedback": true,
    "tempoSensitivity": 0.8
  },
  "timestamp": 1693472400000
}
```

#### `session_joined`
**Direction**: Server → Client  
**Description**: Confirmation of successful session join
```json
{
  "type": "session_joined",
  "sessionId": "550e8400-e29b-41d4-a716-446655440001",
  "participantId": "550e8400-e29b-41d4-a716-446655440004",
  "sessionInfo": {
    "name": "Evening Practice - New Songs",
    "status": "active",
    "targetBpm": 120.0,
    "timeSignature": "4/4",
    "startedAt": "2023-08-31T10:00:00Z",
    "currentMembers": 3,
    "maxMembers": 8
  },
  "bandInfo": {
    "name": "The Rhythm Section",
    "memberCount": 5
  },
  "currentParticipants": [
    {
      "participantId": "550e8400-e29b-41d4-a716-446655440005",
      "userId": "550e8400-e29b-41d4-a716-446655440006",
      "displayName": "Mike (Drums)",
      "instrument": "drums",
      "connectionQuality": "excellent",
      "joinedAt": "2023-08-31T10:00:00Z",
      "isLeader": true
    }
  ],
  "syncSettings": {
    "consensusAlgorithm": "weighted_average_v2",
    "confidenceThreshold": 0.7,
    "outlierDetection": true,
    "adaptiveTempo": false
  },
  "timestamp": 1693472400000
}
```

#### `member_joined`
**Direction**: Server → All Session Members  
**Description**: Broadcast when new member joins session
```json
{
  "type": "member_joined",
  "sessionId": "550e8400-e29b-41d4-a716-446655440001",
  "participant": {
    "participantId": "550e8400-e29b-41d4-a716-446655440007",
    "userId": "550e8400-e29b-41d4-a716-446655440008",
    "displayName": "Sarah (Bass)",
    "instrument": "bass",
    "deviceType": "desktop",
    "connectionQuality": "good",
    "joinedAt": "2023-08-31T10:05:00Z"
  },
  "totalParticipants": 4,
  "timestamp": 1693472700000
}
```

#### `member_left`
**Direction**: Server → All Session Members  
**Description**: Broadcast when member leaves session
```json
{
  "type": "member_left",
  "sessionId": "550e8400-e29b-41d4-a716-446655440001",
  "participantId": "550e8400-e29b-41d4-a716-446655440007",
  "displayName": "Sarah (Bass)",
  "reason": "user_disconnect",
  "totalParticipants": 3,
  "timestamp": 1693472800000
}
```

### Real-time Tempo Data Events

#### `tempo_reading`
**Direction**: Client → Server  
**Description**: Individual tempo measurement from audio analysis
```json
{
  "type": "tempo_reading",
  "sessionId": "550e8400-e29b-41d4-a716-446655440001",
  "participantId": "550e8400-e29b-41d4-a716-446655440004",
  "reading": {
    "bpm": 120.5,
    "confidence": 0.92,
    "beatPosition": 1,
    "measureNumber": 47,
    "drumType": "kick",
    "onsetStrength": 0.85,
    "frequencyContent": {
      "fundamentalFreq": 60.5,
      "harmonics": [120.0, 180.5, 240.0],
      "spectralCentroid": 1250.0,
      "mfcc": [12.5, -3.2, 8.1, -1.4, 5.8]
    },
    "processingLatency": 8.2,
    "audioWorkletVersion": "v2.1.0",
    "mlModelVersion": "drum_classifier_v1.3"
  },
  "deviceMetrics": {
    "inputLevel": 0.78,
    "noiseFloor": -45.2,
    "dynamicRange": 38.5,
    "clippingDetected": false
  },
  "clientTimestamp": 1693472400123,
  "timestamp": 1693472400000
}
```

#### `tempo_consensus`
**Direction**: Server → All Session Members  
**Description**: Calculated group tempo consensus
```json
{
  "type": "tempo_consensus",
  "sessionId": "550e8400-e29b-41d4-a716-446655440001",
  "consensus": {
    "bpm": 120.2,
    "confidence": 0.89,
    "participantCount": 3,
    "variance": 1.8,
    "stability": 0.95,
    "algorithmVersion": "weighted_average_v2.1"
  },
  "contributors": [
    {
      "participantId": "550e8400-e29b-41d4-a716-446655440004",
      "bpm": 120.5,
      "confidence": 0.92,
      "weight": 0.35,
      "reliability": 0.88
    },
    {
      "participantId": "550e8400-e29b-41d4-a716-446655440005",
      "bpm": 119.8,
      "confidence": 0.85,
      "weight": 0.32,
      "reliability": 0.91
    },
    {
      "participantId": "550e8400-e29b-41d4-a716-446655440006",
      "bpm": 120.4,
      "confidence": 0.89,
      "weight": 0.33,
      "reliability": 0.87
    }
  ],
  "calculationStats": {
    "processingTimeMs": 3.2,
    "readingsProcessed": 15,
    "outliersRemoved": 1,
    "timeWindow": "5s"
  },
  "timestamp": 1693472400000
}
```

#### `beat_sync`
**Direction**: Server → All Session Members  
**Description**: Beat synchronization marker for visual/haptic feedback
```json
{
  "type": "beat_sync",
  "sessionId": "550e8400-e29b-41d4-a716-446655440001",
  "beat": {
    "number": 1,
    "position": "downbeat",
    "measure": 47,
    "timeSignature": "4/4",
    "emphasis": "strong",
    "bpm": 120.2,
    "nextBeatIn": 500.0
  },
  "sync": {
    "leaderParticipantId": "550e8400-e29b-41d4-a716-446655440004",
    "syncAccuracy": 0.92,
    "networkLatencyMs": 35.0,
    "jitterMs": 2.1
  },
  "timestamp": 1693472400000,
  "scheduledPlayTime": 1693472400500
}
```

#### `metronome_sync`
**Direction**: Server → All Session Members  
**Description**: Metronome click synchronization
```json
{
  "type": "metronome_sync",
  "sessionId": "550e8400-e29b-41d4-a716-446655440001",
  "metronome": {
    "enabled": true,
    "bpm": 120.0,
    "timeSignature": "4/4",
    "clickType": "wood_block",
    "volume": 0.6,
    "accent": true,
    "subdivision": "quarter_note"
  },
  "sync": {
    "clickNumber": 188,
    "measureNumber": 47,
    "beatInMeasure": 1,
    "nextClickIn": 500.0,
    "driftCompensation": -2.1
  },
  "timestamp": 1693472400000,
  "scheduledClickTime": 1693472400500
}
```

#### `tempo_drift_alert`
**Direction**: Server → All Session Members  
**Description**: Alert when tempo stability drops
```json
{
  "type": "tempo_drift_alert",
  "sessionId": "550e8400-e29b-41d4-a716-446655440001",
  "alert": {
    "severity": "warning",
    "message": "Tempo drift detected - group BPM variance increasing",
    "currentBpm": 122.1,
    "targetBpm": 120.0,
    "variance": 4.2,
    "driftDirection": "accelerating",
    "affectedParticipants": [
      "550e8400-e29b-41d4-a716-446655440004",
      "550e8400-e29b-41d4-a716-446655440006"
    ]
  },
  "recommendations": [
    "Focus on listening to the bass drum",
    "Use the visual metronome for reference",
    "Take a brief pause to reset timing"
  ],
  "timestamp": 1693472400000
}
```

### Audio Processing Events

#### `calibration_update`
**Direction**: Client → Server  
**Description**: Real-time audio calibration adjustments
```json
{
  "type": "calibration_update",
  "sessionId": "550e8400-e29b-41d4-a716-446655440001",
  "participantId": "550e8400-e29b-41d4-a716-446655440004",
  "calibration": {
    "inputGain": 1.2,
    "noiseGateThreshold": -32.0,
    "onsetSensitivity": 0.75,
    "drumThresholds": {
      "kick": 0.85,
      "snare": 0.70,
      "hihat": 0.55
    },
    "processingSettings": {
      "bufferSize": 512,
      "fftSize": 2048,
      "windowFunction": "hann"
    }
  },
  "reason": "automatic_adjustment",
  "triggeredBy": "noise_level_change",
  "timestamp": 1693472400000
}
```

#### `processing_stats`
**Direction**: Client → Server  
**Description**: Audio processing performance metrics
```json
{
  "type": "processing_stats",
  "sessionId": "550e8400-e29b-41d4-a716-446655440001",
  "participantId": "550e8400-e29b-41d4-a716-446655440004",
  "stats": {
    "audioLatency": 32.5,
    "processingLatency": 8.2,
    "bufferUnderruns": 0,
    "cpuUsage": 15.8,
    "memoryUsage": 42.1,
    "batteryLevel": 0.73,
    "thermalState": "nominal"
  },
  "audioQuality": {
    "inputLevel": 0.78,
    "signalToNoise": 34.2,
    "dynamicRange": 38.5,
    "clipping": false,
    "distortion": 0.02
  },
  "detectionAccuracy": {
    "onsetDetectionRate": 0.94,
    "falsePositiveRate": 0.03,
    "tempoStability": 0.91,
    "beatTrackingAccuracy": 0.89
  },
  "timestamp": 1693472400000
}
```

#### `latency_measurement`
**Direction**: Bidirectional  
**Description**: Network and processing latency measurement
```json
{
  "type": "latency_measurement",
  "sessionId": "550e8400-e29b-41d4-a716-446655440001",
  "participantId": "550e8400-e29b-41d4-a716-446655440004",
  "measurement": {
    "sequenceId": 12345,
    "roundTripLatency": 45.2,
    "networkLatency": 35.0,
    "processingLatency": 10.2,
    "jitter": 2.8,
    "packetLoss": 0.0
  },
  "path": {
    "client": "192.168.1.100",
    "server": "10.0.1.50",
    "region": "us-east-1",
    "protocol": "websocket"
  },
  "timestamp": 1693472400000,
  "clientSendTime": 1693472399955,
  "serverReceiveTime": 1693472399990,
  "serverSendTime": 1693472400000
}
```

### Band Coordination Events

#### `chat_message`
**Direction**: Bidirectional  
**Description**: Text communication between band members
```json
{
  "type": "chat_message",
  "sessionId": "550e8400-e29b-41d4-a716-446655440001",
  "senderId": "550e8400-e29b-41d4-a716-446655440004",
  "senderName": "Mike (Drums)",
  "message": {
    "text": "Let's try that bridge section again",
    "mentions": [
      "550e8400-e29b-41d4-a716-446655440005"
    ],
    "messageId": "msg_1693472400_abc123",
    "replyTo": null
  },
  "timestamp": 1693472400000
}
```

#### `practice_note`
**Direction**: Client → Server  
**Description**: Practice session annotations and markers
```json
{
  "type": "practice_note",
  "sessionId": "550e8400-e29b-41d4-a716-446655440001",
  "createdBy": "550e8400-e29b-41d4-a716-446655440004",
  "note": {
    "text": "Great tight section from 2:30-3:15, BPM was very stable",
    "category": "improvement",
    "timeMarker": {
      "sessionTime": 150.5,
      "bpm": 120.2,
      "measure": 47
    },
    "tags": ["timing", "improvement", "bridge"],
    "priority": "medium"
  },
  "timestamp": 1693472400000
}
```

#### `member_status`
**Direction**: Bidirectional  
**Description**: Member availability and status updates
```json
{
  "type": "member_status",
  "sessionId": "550e8400-e29b-41d4-a716-446655440001",
  "participantId": "550e8400-e29b-41d4-a716-446655440004",
  "status": {
    "availability": "active",
    "instrument": "drums",
    "ready": true,
    "volume": 0.8,
    "muted": false,
    "deviceStatus": "optimal",
    "connectionQuality": "excellent"
  },
  "presence": {
    "lastActive": "2023-08-31T10:05:00Z",
    "idleTime": 0,
    "focusState": "focused"
  },
  "timestamp": 1693472400000
}
```

---

## Error Events

### `error`
**Direction**: Server → Client  
**Description**: Protocol, validation, or system errors
```json
{
  "type": "error",
  "error": {
    "code": "INVALID_SESSION_STATE",
    "message": "Cannot join session: session is not active",
    "severity": "warning",
    "category": "session_management",
    "details": {
      "sessionId": "550e8400-e29b-41d4-a716-446655440001",
      "currentStatus": "ended",
      "allowedActions": ["view_history"]
    },
    "recoverable": false,
    "retryAfter": null
  },
  "requestId": "req_1693472400_def456",
  "timestamp": 1693472400000
}
```

## Error Codes

| Code | Description | Severity | Recoverable |
|------|-------------|----------|-------------|
| `AUTH_TOKEN_EXPIRED` | JWT token has expired | error | Yes (refresh token) |
| `AUTH_TOKEN_INVALID` | JWT token is malformed or invalid | error | No |
| `RATE_LIMIT_EXCEEDED` | Too many messages sent | warning | Yes (wait) |
| `SESSION_NOT_FOUND` | Session ID does not exist | error | No |
| `SESSION_NOT_ACTIVE` | Session is paused or ended | warning | No |
| `SESSION_FULL` | Maximum participants reached | warning | No |
| `INVALID_MESSAGE_FORMAT` | Malformed JSON or missing fields | error | Yes |
| `PERMISSION_DENIED` | Insufficient permissions for action | error | No |
| `DEVICE_NOT_SUPPORTED` | Device lacks required capabilities | error | No |
| `AUDIO_PROCESSING_ERROR` | Audio worklet or processing failure | warning | Yes |
| `NETWORK_INSTABILITY` | High latency or packet loss detected | warning | Yes |
| `SERVER_OVERLOAD` | Server is at capacity | error | Yes (retry later) |

---

## State Management

### Connection States

```typescript
type ConnectionState = 
  | 'disconnected'
  | 'connecting' 
  | 'authenticating'
  | 'connected'
  | 'reconnecting'
  | 'error';
```

### Session States

```typescript
type SessionState = 
  | 'idle'
  | 'joining'
  | 'active'
  | 'paused'
  | 'leaving'
  | 'ended';
```

### Participant States

```typescript
type ParticipantState = {
  connectionQuality: 'poor' | 'fair' | 'good' | 'excellent';
  audioStatus: 'muted' | 'active' | 'processing' | 'error';
  syncStatus: 'synced' | 'drifting' | 'out_of_sync';
  deviceStatus: 'optimal' | 'low_battery' | 'overheating' | 'error';
};
```

---

## Performance Considerations

### Message Frequency Limits

- **Tempo Readings**: Maximum 20 per second per participant
- **Heartbeats**: Every 5 seconds
- **Chat Messages**: Maximum 60 per hour per user
- **Status Updates**: Maximum 10 per minute per participant

### Message Size Limits

- **Standard Messages**: 4KB
- **Tempo Data with Frequency Analysis**: 16KB
- **Chat Messages**: 1KB
- **Binary Audio Data**: 64KB (for calibration)

### Connection Scaling

- **Concurrent Connections**: 10,000+ supported
- **Connections per Session**: Maximum 50 participants
- **Messages per Second**: 100,000 system-wide
- **Data Retention**: Real-time events kept for 24 hours

---

## Security Considerations

### Authentication
- JWT tokens required for all connections
- Token refresh handled automatically
- Session-specific permissions enforced

### Data Privacy
- Audio data never transmitted (only analysis results)
- Personal information masked in broadcasts
- Message history automatically purged

### Rate Limiting
- Per-user and per-IP rate limiting
- Exponential backoff for failed connections
- Automatic ban for abuse detection

---

## Integration Examples

### JavaScript Client

```javascript
class BPMWebSocketClient {
  constructor(token, sessionId) {
    this.token = token;
    this.sessionId = sessionId;
    this.ws = null;
    this.heartbeatInterval = null;
  }

  connect() {
    this.ws = new WebSocket('wss://your-app.vercel.app/ws');
    
    this.ws.onopen = () => {
      this.authenticate();
      this.startHeartbeat();
    };
    
    this.ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      this.handleMessage(message);
    };
    
    this.ws.onclose = () => {
      this.stopHeartbeat();
      setTimeout(() => this.reconnect(), 5000);
    };
  }

  authenticate() {
    this.send({
      type: 'auth',
      token: this.token,
      deviceInfo: this.getDeviceInfo(),
      timestamp: Date.now()
    });
  }

  joinSession() {
    this.send({
      type: 'join_session',
      sessionId: this.sessionId,
      deviceInfo: this.getDeviceInfo(),
      userPreferences: this.getUserPreferences(),
      timestamp: Date.now()
    });
  }

  sendTempoReading(reading) {
    this.send({
      type: 'tempo_reading',
      sessionId: this.sessionId,
      participantId: this.participantId,
      reading: reading,
      deviceMetrics: this.getDeviceMetrics(),
      clientTimestamp: Date.now(),
      timestamp: Date.now()
    });
  }

  send(message) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    }
  }

  handleMessage(message) {
    switch (message.type) {
      case 'connection_ack':
        this.onConnectionAck(message);
        break;
      case 'session_joined':
        this.onSessionJoined(message);
        break;
      case 'tempo_consensus':
        this.onTempoConsensus(message);
        break;
      case 'beat_sync':
        this.onBeatSync(message);
        break;
      case 'error':
        this.onError(message);
        break;
    }
  }
}
```

---

*This WebSocket protocol enables real-time, low-latency communication for professional music collaboration with comprehensive error handling and performance optimization.*