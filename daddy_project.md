# Project: Enhanced Live BPM Drummer App

## Project Overview
**Type**: Progressive Web App (PWA) with Real-time Audio Processing
**Description**: State-of-the-art live drum tempo tracking and band synchronization app that detects BPM from drum audio input with sub-millisecond accuracy, displays tempo on distance-readable screens, and enables real-time band coordination through WebSocket synchronization.
**Target Users**: Live drummers, band members, sound engineers, music educators, and performance venues requiring precise tempo tracking and band coordination.
**Success Criteria**: 
- Achieves <50ms latency in tempo detection from drum hits
- Maintains 99%+ accuracy in BPM detection across 60-200 BPM range
- Supports 4+ simultaneous band member connections with <100ms sync latency
- Readable tempo display from 10+ feet distance on mobile/tablet devices
- Successfully deployed as PWA with offline capability

## Technical Stack
**Languages**: TypeScript, JavaScript, Python (for audio processing research/algorithms)
**Frontend Framework**: Next.js 14 with App Router, React 18, Tailwind CSS
**Backend Framework**: Next.js API Routes with WebSocket server (ws or socket.io)
**Database**: Neon PostgreSQL (for session data, band profiles, performance analytics)
**Deployment Target**: Vercel (frontend) + Neon (database) + WebSocket service
**Audio Processing**: Web Audio API, AudioWorklet, WebAssembly (WASM) for performance-critical algorithms
**Real-time Communication**: WebSockets (socket.io for reliability), WebRTC DataChannels for peer-to-peer
**New/Unfamiliar Tech**: AudioWorklet, WebAssembly for audio DSP, real-time WebSocket scaling, advanced tempo detection algorithms

## Core Features (Priority 1 - Must Have)
*Essential MVP features for basic tempo tracking functionality*

- [ ] **Real-time Audio Input Processing**: Accept microphone/audio interface input with proper permissions handling, sample rate adaptation (44.1kHz/48kHz), and low-latency audio context setup
- [ ] **Core Tempo Detection Algorithm**: Implement onset detection + peak analysis algorithm achieving 95%+ accuracy for 60-200 BPM range, with 2-4 beat averaging for stability
- [ ] **Large-Format BPM Display**: Display current BPM in 8-12 inch equivalent font size on mobile screens, readable from 10+ feet with high contrast colors and optional night mode
- [ ] **Audio Input Calibration**: Input gain control, noise gate threshold setting, and mic sensitivity adjustment with visual feedback meters
- [ ] **Basic Session Management**: Start/stop tracking sessions, session duration timer, and basic session persistence in localStorage
- [ ] **PWA Foundation**: Service worker implementation, offline capability, installable app manifest, responsive design for mobile/tablet/desktop
- [ ] **Performance Monitoring**: Real-time latency metrics display, audio buffer monitoring, and frame rate tracking for performance debugging

## Important Features (Priority 2 - Should Have)
*Features that significantly enhance the live performance experience*

- [ ] **Multi-Device Band Sync**: WebSocket-based real-time BPM sharing across 4+ devices with automatic device discovery and connection management
- [ ] **Advanced Display Options**: Multiple tempo display modes (digital, analog meter, beat flash), customizable colors/themes, fullscreen kiosk mode
- [ ] **Tempo History & Analytics**: BPM timeline graph, tempo stability metrics, session performance analysis, exportable performance reports
- [ ] **Smart Filtering & Processing**: Adaptive noise reduction, drum-specific frequency filtering (kick/snare isolation), and dynamic threshold adjustment
- [ ] **Band Member Roles**: Conductor/leader designation, role-based permissions, tempo override capabilities for band leaders
- [ ] **Audio Routing Options**: Multiple input source selection (mic, line in, USB interface), input monitoring with zero-latency passthrough
- [ ] **Session Recording**: Basic audio session recording with tempo annotations, playback with tempo overlay, export capabilities
- [ ] **Performance Presets**: Saved calibration profiles for different drums/environments, quick setup templates, venue-specific configurations

## Nice-to-Have Features (Priority 3)
*Polish features and advanced enhancements for professional use*

- [ ] **Advanced Tempo Analysis**: Time signature detection (4/4, 3/4, 6/8), tempo change detection and alerts, groove/swing analysis
- [ ] **Cloud Session Management**: User accounts with cloud sync, band group creation and management, session history cloud backup
- [ ] **Advanced Band Features**: Chat/messaging during sessions, shared setlist with tempo annotations, automated song tempo database
- [ ] **Professional Audio Features**: Multi-input mixing (drums + click track), MIDI sync output, timecode synchronization, DAW integration
- [ ] **Visual Metronome**: Synchronized visual beat indicators, customizable flash patterns, stage lighting integration via DMX/MIDI
- [ ] **Analytics Dashboard**: Performance trends over time, tempo consistency scores, band synchronization metrics, improvement tracking
- [ ] **Native App Wrappers**: Electron desktop app, Capacitor mobile apps with native audio optimizations, tablet-specific UI optimizations
- [ ] **Hardware Integration**: Bluetooth foot pedal controls, external display output (HDMI), hardware tempo tap integration

## External Integrations & APIs
*External services and integrations for enhanced functionality*

- **Web Audio API**: Core browser audio processing capability
  - Documentation: https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API
  - Complexity: Complex (AudioWorklet, low-latency processing)
  - Auth Required: No - browser permission for microphone access

- **Neon PostgreSQL**: Serverless PostgreSQL for session/user data
  - Documentation: https://neon.tech/docs
  - Complexity: Simple (standard SQL operations)
  - Auth Required: Yes - connection string with SSL

- **Vercel Deployment**: Frontend hosting and serverless functions
  - Documentation: https://vercel.com/docs
  - Complexity: Simple (standard Next.js deployment)
  - Auth Required: Yes - Vercel account and API tokens

- **Socket.io / WebSocket Service**: Real-time communication for band sync
  - Documentation: https://socket.io/docs/v4/
  - Complexity: Medium (real-time scaling, connection management)
  - Auth Required: Custom (JWT tokens for band session authentication)

## Constraints & Requirements
**Performance**: 
- Audio processing latency: <50ms from input to BPM calculation
- WebSocket sync latency: <100ms between connected devices
- UI responsiveness: 60fps display updates, <16ms frame times
- Support for 10+ concurrent band sessions with 4+ members each

**Security**: 
- No sensitive data stored (audio not persisted unless explicitly requested)
- Secure WebSocket connections (WSS) with session tokens
- HTTPS required for microphone access and PWA installation
- Optional user authentication for cloud features (OAuth 2.0)

**Platform**: 
- Primary: Modern mobile browsers (iOS Safari 14+, Android Chrome 90+)
- Secondary: Desktop browsers (Chrome, Firefox, Safari, Edge)
- PWA requirements: Installable, offline-capable, responsive design
- Audio support: Web Audio API, AudioWorklet, getUserMedia

**Integration**: 
- Must work with standard audio interfaces and USB microphones
- Compatible with existing live sound setups (XLR, TRS inputs)
- Export capabilities for popular music software (JSON, MIDI, CSV)
- API-ready for future integration with DAWs and music apps

## Design & User Experience
**Design References**: 
- Screenshots: `./screenshots/drummer_display.png` - Large BPM display visible from drum kit
- Screenshots: `./screenshots/band_sync.png` - Multi-device synchronization interface
- Screenshots: `./screenshots/calibration.png` - Audio input setup and calibration
- Style Guide: High contrast design, large typography, minimal UI for stage use, customizable color themes for different lighting conditions

**Key User Flows**: 
- **Primary**: Open app → Grant mic permission → Auto-calibrate → Start playing → View BPM → Share with band
- **Band Setup**: Create/join session → Connect devices → Designate leader → Start synchronized tracking → Monitor all members
- **Calibration**: Adjust input gain → Set noise gate → Test with drum hits → Save profile → Quick recall

**Accessibility**: 
- WCAG 2.1 AA compliance for web accessibility
- High contrast mode for stage lighting conditions
- Large touch targets for gloved hands
- Screen reader support for setup menus
- Keyboard navigation support

## Architecture Preferences
**Database Schema**: 
```sql
-- Core tables for session management and analytics
Users (id, email, display_name, created_at)
BandSessions (id, name, leader_id, created_at, is_active)
SessionMembers (session_id, user_id, device_id, role, joined_at)
TempoReadings (session_id, user_id, bpm, timestamp, confidence_score)
CalibrationProfiles (id, user_id, name, settings_json, created_at)
```

**File Organization**: 
```
/src
  /app                 # Next.js 14 App Router
    /api              # API routes + WebSocket handlers
    /(routes)         # Page routes
  /components         # React components
    /audio            # Audio processing components  
    /display          # BPM display components
    /band             # Band sync components
  /lib
    /audio            # Audio processing algorithms
    /websocket        # Real-time communication
    /database         # Database utilities
  /hooks              # Custom React hooks
  /types              # TypeScript type definitions
  /utils              # Utility functions
```

**Authentication**: 
- MVP: Anonymous sessions with device-based identification
- P2: Optional user accounts with JWT tokens for cloud features
- Band sessions: Unique session codes for joining, no account required

**Testing Strategy**: 
- Unit tests: Audio algorithm accuracy, BPM calculation precision
- Integration tests: WebSocket connection handling, database operations
- Performance tests: Audio latency measurement, real-time sync accuracy
- Manual testing: Live drum testing, multi-device synchronization

**Documentation Needed**: 
- API documentation for WebSocket events and REST endpoints
- User guide for drummers (setup, calibration, troubleshooting)
- Developer documentation for audio algorithms and architecture
- Deployment guide for self-hosting options

---

## Technical Deep Dive

### Audio Processing Pipeline Architecture
```typescript
// High-level audio processing flow
AudioInput → GainControl → NoiseGate → OnsetDetection → 
TempoAnalysis → Smoothing → BPMOutput → DisplayUpdate
```

**Onset Detection Algorithm**:
- Spectral flux analysis for drum transient detection
- Frequency-weighted analysis (emphasize kick/snare frequencies)
- Adaptive threshold based on signal envelope
- Multi-band analysis to distinguish different drum sounds

**Tempo Calculation Method**:
- Inter-onset interval (IOI) analysis with outlier rejection
- Autocorrelation for periodic pattern detection
- Weighted moving average over 4-8 beats for stability
- Real-time adaptation to tempo changes (±10% tracking)

### Real-time Synchronization Architecture
```
Device A (Leader) → WebSocket Server → Device B,C,D (Members)
     ↓                    ↓                      ↓
  BPM: 120.5         Broadcast Event        Update Display
  Timestamp: T       {bpm, timestamp,       Sync Offset: ±2ms
  Confidence: 0.95    device_id, role}      Local Smoothing
```

**WebSocket Event Types**:
- `tempo_update`: BPM value with timestamp and confidence
- `session_join/leave`: Device connection management  
- `leader_change`: Band leader role transfer
- `sync_pulse`: Heartbeat for latency measurement

### Database Schema Details
**Session Management**:
- Support for persistent and temporary sessions
- Device fingerprinting for reconnection handling
- Tempo history storage with configurable retention

**Analytics Data**:
- Aggregate tempo statistics per session
- Device sync quality metrics (latency, dropout rate)
- Performance trends over time for improvement tracking

### Deployment Strategy
**Phase 1 (MVP)**: Single Vercel deployment with WebSocket edge functions
**Phase 2**: Dedicated WebSocket server for improved real-time performance
**Phase 3**: Multi-region deployment for global latency optimization

### Success Metrics
**Technical KPIs**:
- Tempo detection accuracy: >95% within ±2 BPM
- Audio latency: <50ms end-to-end
- Sync latency between devices: <100ms
- App startup time: <3 seconds on mobile

**User Experience KPIs**:
- PWA installation rate: >30% of active users
- Session completion rate: >80% (users completing full sessions)
- Multi-device usage: >40% of sessions use band sync
- User retention: >60% weekly active users

---

## Implementation Phases

### Phase 1: Core MVP (Weeks 1-3)
- Basic audio input and processing
- Simple onset detection algorithm
- Large BPM display with basic styling
- PWA foundation and deployment

### Phase 2: Advanced Audio (Weeks 4-5)
- Improved tempo detection algorithm
- Audio calibration interface
- Performance optimization with AudioWorklet

### Phase 3: Band Synchronization (Weeks 6-7)
- WebSocket infrastructure
- Multi-device connection management
- Real-time BPM synchronization

### Phase 4: Polish & Analytics (Weeks 8-9)
- Tempo history and analytics
- Advanced display options
- Performance testing and optimization

### Phase 5: Professional Features (Weeks 10+)
- Cloud session management
- Advanced audio processing
- Native app wrappers and hardware integration

---

## How to Use This File

This comprehensive specification covers the full scope of the Enhanced Live BPM Drummer App from MVP to professional-grade music platform. The prioritized feature breakdown ensures a solid foundation before adding complexity, while the technical deep dive provides implementation guidance for the most challenging aspects.

Key focus areas for development:
1. **Start with audio accuracy** - The core tempo detection must be rock-solid before adding features
2. **Progressive enhancement** - Build PWA foundation first, then add real-time features
3. **Performance-first** - Audio latency and synchronization are critical for live use
4. **Scalable architecture** - Design for eventual native apps and professional integrations

After completing this specification, ready to generate optimized task sequences for systematic implementation!