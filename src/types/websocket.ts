/**
 * Enhanced BPM Drummer App - WebSocket Type Definitions
 * 
 * This file contains comprehensive TypeScript types for all WebSocket events,
 * real-time communication protocols, and state management for the BPM synchronization system.
 * 
 * Generated from WebSocket Events Documentation v1.0.0
 */

import type { UUID, DateTime, JWTToken } from './api';

// =============================================
// CORE WEBSOCKET TYPES
// =============================================

/** WebSocket connection states */
export type ConnectionState = 
  | 'disconnected'
  | 'connecting' 
  | 'authenticating'
  | 'connected'
  | 'reconnecting'
  | 'error';

/** Practice session states */
export type SessionState = 
  | 'idle'
  | 'joining'
  | 'active'
  | 'paused'
  | 'leaving'
  | 'ended';

/** Connection quality levels */
export type ConnectionQuality = 'poor' | 'fair' | 'good' | 'excellent';

/** Audio status states */
export type AudioStatus = 'muted' | 'active' | 'processing' | 'error';

/** Sync status states */
export type SyncStatus = 'synced' | 'drifting' | 'out_of_sync';

/** Device status states */
export type DeviceStatus = 'optimal' | 'low_battery' | 'overheating' | 'error';

/** Device types */
export type DeviceType = 'mobile' | 'desktop' | 'tablet';

/** Drum types for audio classification */
export type DrumType = 'kick' | 'snare' | 'hihat' | 'tom' | 'cymbal' | 'other';

/** WebSocket error severity levels */
export type ErrorSeverity = 'info' | 'warning' | 'error' | 'critical';

// =============================================
// BASE EVENT STRUCTURE
// =============================================

/** Base WebSocket message interface */
export interface BaseWebSocketMessage {
  type: string;
  timestamp: number;
}

/** WebSocket message with session context */
export interface SessionWebSocketMessage extends BaseWebSocketMessage {
  sessionId: UUID;
}

/** WebSocket message with participant context */
export interface ParticipantWebSocketMessage extends SessionWebSocketMessage {
  participantId: UUID;
}

// =============================================
// CONNECTION MANAGEMENT EVENTS
// =============================================

/** Server requests client authentication */
export interface ConnectionRequestEvent extends BaseWebSocketMessage {
  type: 'connection_request';
  version: string;
  serverInfo: {
    nodeId: string;
    region: string;
    supportedFeatures: string[];
  };
  connectionId: string;
  timeoutMs: number;
}

/** Device capabilities information */
export interface DeviceCapabilities {
  audioWorklet: boolean;
  webAudio: boolean;
  mediaDevices: boolean;
  batteryApi: boolean;
}

/** Device information */
export interface DeviceInfo {
  deviceId: string;
  deviceType: DeviceType;
  platform: string;
  appVersion: string;
  capabilities: DeviceCapabilities;
}

/** Client authentication message */
export interface AuthEvent extends BaseWebSocketMessage {
  type: 'auth';
  token: JWTToken;
  deviceInfo: DeviceInfo;
}

/** Rate limiting configuration */
export interface RateLimits {
  tempoReadings: number;
  chatMessages: number;
  generalMessages: number;
}

/** Session configuration */
export interface SessionConfig {
  heartbeatInterval: number;
  maxMessageSize: number;
  reconnectTimeout: number;
  rateLimits: RateLimits;
}

/** Connection acknowledgment */
export interface ConnectionAckEvent extends BaseWebSocketMessage {
  type: 'connection_ack';
  connectionId: string;
  userId: UUID;
  sessionConfig: SessionConfig;
  serverTime: number;
}

/** Client statistics for heartbeat */
export interface ClientStats {
  batteryLevel?: number;
  memoryUsage: number;
  cpuUsage: number;
  audioLatency: number;
}

/** Heartbeat message */
export interface HeartbeatEvent extends BaseWebSocketMessage {
  type: 'heartbeat';
  sequenceNumber: number;
  clientStats?: ClientStats;
}

/** Server statistics */
export interface ServerStats {
  activeConnections: number;
  serverLoad: number;
  memoryUsage: number;
  avgProcessingTime: number;
}

/** Heartbeat acknowledgment */
export interface HeartbeatAckEvent extends BaseWebSocketMessage {
  type: 'heartbeat_ack';
  clientTimestamp: number;
  sequenceNumber: number;
  latency: number;
  serverStats: ServerStats;
}

/** Disconnect notification */
export interface DisconnectEvent extends BaseWebSocketMessage {
  type: 'disconnect';
  reason: string;
  code: number;
  reconnectAllowed: boolean;
}

// =============================================
// SESSION MANAGEMENT EVENTS
// =============================================

/** Audio settings for device */
export interface AudioSettings {
  sampleRate: number;
  bufferSize: number;
  inputChannels: number;
  hasHeadphones: boolean;
}

/** User preferences for session */
export interface UserPreferences {
  receiveClickTrack: boolean;
  showVisualMetronome: boolean;
  enableHapticFeedback: boolean;
  tempoSensitivity: number;
}

/** Join session request */
export interface JoinSessionEvent extends SessionWebSocketMessage {
  type: 'join_session';
  bandId: UUID;
  deviceInfo: {
    deviceId: string;
    deviceType: DeviceType;
    audioSettings: AudioSettings;
    calibrationProfileId?: UUID;
  };
  userPreferences: UserPreferences;
}

/** Session information */
export interface SessionInfo {
  name?: string;
  status: 'active' | 'paused' | 'ended';
  targetBpm?: number;
  timeSignature: string;
  startedAt: DateTime;
  currentMembers: number;
  maxMembers: number;
}

/** Band information */
export interface BandInfo {
  name: string;
  memberCount: number;
}

/** Session participant information */
export interface SessionParticipantInfo {
  participantId: UUID;
  userId: UUID;
  displayName: string;
  instrument?: string;
  connectionQuality: ConnectionQuality;
  joinedAt: DateTime;
  isLeader: boolean;
}

/** Sync algorithm settings */
export interface SyncSettings {
  consensusAlgorithm: string;
  confidenceThreshold: number;
  outlierDetection: boolean;
  adaptiveTempo: boolean;
}

/** Session joined confirmation */
export interface SessionJoinedEvent extends SessionWebSocketMessage {
  type: 'session_joined';
  participantId: UUID;
  sessionInfo: SessionInfo;
  bandInfo: BandInfo;
  currentParticipants: SessionParticipantInfo[];
  syncSettings: SyncSettings;
}

/** Leave session request */
export interface LeaveSessionEvent extends SessionWebSocketMessage {
  type: 'leave_session';
}

/** Session left confirmation */
export interface SessionLeftEvent extends SessionWebSocketMessage {
  type: 'session_left';
  reason: string;
}

/** New member joined broadcast */
export interface MemberJoinedEvent extends SessionWebSocketMessage {
  type: 'member_joined';
  participant: SessionParticipantInfo;
  totalParticipants: number;
}

/** Member left broadcast */
export interface MemberLeftEvent extends SessionWebSocketMessage {
  type: 'member_left';
  participantId: UUID;
  displayName: string;
  reason: 'user_disconnect' | 'timeout' | 'kicked' | 'session_ended';
  totalParticipants: number;
}

/** Session status change */
export interface SessionStatusChangedEvent extends SessionWebSocketMessage {
  type: 'session_status_changed';
  oldStatus: 'active' | 'paused' | 'ended';
  newStatus: 'active' | 'paused' | 'ended';
  reason: string;
  changedBy?: UUID;
}

// =============================================
// REAL-TIME TEMPO DATA EVENTS
// =============================================

/** Frequency content analysis */
export interface FrequencyContent {
  fundamentalFreq: number;
  harmonics: number[];
  spectralCentroid: number;
  mfcc: number[];
}

/** Device audio metrics */
export interface DeviceMetrics {
  inputLevel: number;
  noiseFloor: number;
  dynamicRange: number;
  clippingDetected: boolean;
}

/** Individual tempo reading data */
export interface TempoReadingData {
  bpm: number;
  confidence: number;
  beatPosition?: number;
  measureNumber?: number;
  drumType?: DrumType;
  onsetStrength?: number;
  frequencyContent?: FrequencyContent;
  processingLatency: number;
  audioWorkletVersion?: string;
  mlModelVersion?: string;
}

/** Tempo reading event */
export interface TempoReadingEvent extends ParticipantWebSocketMessage {
  type: 'tempo_reading';
  reading: TempoReadingData;
  deviceMetrics: DeviceMetrics;
  clientTimestamp: number;
}

/** Consensus contributor data */
export interface ConsensusContributor {
  participantId: UUID;
  bpm: number;
  confidence: number;
  weight: number;
  reliability: number;
}

/** Consensus calculation statistics */
export interface ConsensusCalculationStats {
  processingTimeMs: number;
  readingsProcessed: number;
  outliersRemoved: number;
  timeWindow: string;
}

/** Tempo consensus data */
export interface TempoConsensusData {
  bpm: number;
  confidence: number;
  participantCount: number;
  variance: number;
  stability: number;
  algorithmVersion: string;
}

/** Tempo consensus event */
export interface TempoConsensusEvent extends SessionWebSocketMessage {
  type: 'tempo_consensus';
  consensus: TempoConsensusData;
  contributors: ConsensusContributor[];
  calculationStats: ConsensusCalculationStats;
}

/** Beat synchronization data */
export interface BeatData {
  number: number;
  position: 'downbeat' | 'upbeat' | 'offbeat';
  measure: number;
  timeSignature: string;
  emphasis: 'strong' | 'medium' | 'weak';
  bpm: number;
  nextBeatIn: number; // milliseconds
}

/** Beat sync data */
export interface BeatSyncData {
  leaderParticipantId: UUID;
  syncAccuracy: number;
  networkLatencyMs: number;
  jitterMs: number;
}

/** Beat synchronization event */
export interface BeatSyncEvent extends SessionWebSocketMessage {
  type: 'beat_sync';
  beat: BeatData;
  sync: BeatSyncData;
  scheduledPlayTime: number;
}

/** Metronome settings */
export interface MetronomeSettings {
  enabled: boolean;
  bpm: number;
  timeSignature: string;
  clickType: string;
  volume: number;
  accent: boolean;
  subdivision: string;
}

/** Metronome sync data */
export interface MetronomeSyncData {
  clickNumber: number;
  measureNumber: number;
  beatInMeasure: number;
  nextClickIn: number;
  driftCompensation: number;
}

/** Metronome synchronization event */
export interface MetronomeSyncEvent extends SessionWebSocketMessage {
  type: 'metronome_sync';
  metronome: MetronomeSettings;
  sync: MetronomeSyncData;
  scheduledClickTime: number;
}

/** Tempo drift alert severity */
export type TempoDriftSeverity = 'info' | 'warning' | 'critical';

/** Tempo drift alert data */
export interface TempoDriftAlert {
  severity: TempoDriftSeverity;
  message: string;
  currentBpm: number;
  targetBpm: number;
  variance: number;
  driftDirection: 'accelerating' | 'decelerating' | 'unstable';
  affectedParticipants: UUID[];
}

/** Tempo drift alert event */
export interface TempoDriftAlertEvent extends SessionWebSocketMessage {
  type: 'tempo_drift_alert';
  alert: TempoDriftAlert;
  recommendations: string[];
}

// =============================================
// AUDIO PROCESSING EVENTS
// =============================================

/** Audio calibration settings */
export interface AudioCalibrationSettings {
  inputGain: number;
  noiseGateThreshold: number;
  onsetSensitivity: number;
  drumThresholds: {
    kick: number;
    snare: number;
    hihat: number;
  };
  processingSettings: {
    bufferSize: number;
    fftSize: number;
    windowFunction: string;
  };
}

/** Calibration update event */
export interface CalibrationUpdateEvent extends ParticipantWebSocketMessage {
  type: 'calibration_update';
  calibration: AudioCalibrationSettings;
  reason: 'manual_adjustment' | 'automatic_adjustment' | 'profile_change';
  triggeredBy: string;
}

/** Audio quality metrics */
export interface AudioQualityMetrics {
  inputLevel: number;
  signalToNoise: number;
  dynamicRange: number;
  clipping: boolean;
  distortion: number;
}

/** Detection accuracy metrics */
export interface DetectionAccuracyMetrics {
  onsetDetectionRate: number;
  falsePositiveRate: number;
  tempoStability: number;
  beatTrackingAccuracy: number;
}

/** Processing performance statistics */
export interface ProcessingStats {
  audioLatency: number;
  processingLatency: number;
  bufferUnderruns: number;
  cpuUsage: number;
  memoryUsage: number;
  batteryLevel?: number;
  thermalState: string;
}

/** Processing stats event */
export interface ProcessingStatsEvent extends ParticipantWebSocketMessage {
  type: 'processing_stats';
  stats: ProcessingStats;
  audioQuality: AudioQualityMetrics;
  detectionAccuracy: DetectionAccuracyMetrics;
}

/** Network path information */
export interface NetworkPath {
  client: string;
  server: string;
  region: string;
  protocol: string;
}

/** Latency measurement data */
export interface LatencyMeasurementData {
  sequenceId: number;
  roundTripLatency: number;
  networkLatency: number;
  processingLatency: number;
  jitter: number;
  packetLoss: number;
}

/** Latency measurement event */
export interface LatencyMeasurementEvent extends ParticipantWebSocketMessage {
  type: 'latency_measurement';
  measurement: LatencyMeasurementData;
  path: NetworkPath;
  clientSendTime: number;
  serverReceiveTime: number;
  serverSendTime: number;
}

/** Audio quality alert types */
export type AudioQualityAlertType = 
  | 'low_input_level' 
  | 'high_noise_floor' 
  | 'clipping_detected' 
  | 'device_overload';

/** Audio quality alert event */
export interface AudioQualityAlertEvent extends ParticipantWebSocketMessage {
  type: 'audio_quality_alert';
  alertType: AudioQualityAlertType;
  severity: ErrorSeverity;
  message: string;
  currentMetrics: AudioQualityMetrics;
  recommendations: string[];
}

// =============================================
// BAND COORDINATION EVENTS
// =============================================

/** Chat message data */
export interface ChatMessageData {
  text: string;
  mentions: UUID[];
  messageId: string;
  replyTo?: string;
}

/** Chat message event */
export interface ChatMessageEvent extends SessionWebSocketMessage {
  type: 'chat_message';
  senderId: UUID;
  senderName: string;
  message: ChatMessageData;
}

/** Practice note categories */
export type PracticeNoteCategory = 
  | 'improvement' 
  | 'issue' 
  | 'milestone' 
  | 'technique' 
  | 'arrangement';

/** Time marker for practice notes */
export interface TimeMarker {
  sessionTime: number;
  bpm: number;
  measure: number;
}

/** Practice note data */
export interface PracticeNoteData {
  text: string;
  category: PracticeNoteCategory;
  timeMarker: TimeMarker;
  tags: string[];
  priority: 'low' | 'medium' | 'high';
}

/** Practice note event */
export interface PracticeNoteEvent extends SessionWebSocketMessage {
  type: 'practice_note';
  createdBy: UUID;
  note: PracticeNoteData;
}

/** Member availability status */
export interface MemberAvailabilityStatus {
  availability: 'active' | 'away' | 'busy' | 'offline';
  instrument?: string;
  ready: boolean;
  volume: number;
  muted: boolean;
  deviceStatus: DeviceStatus;
  connectionQuality: ConnectionQuality;
}

/** Member presence information */
export interface MemberPresence {
  lastActive: DateTime;
  idleTime: number;
  focusState: 'focused' | 'background' | 'idle';
}

/** Member status event */
export interface MemberStatusEvent extends ParticipantWebSocketMessage {
  type: 'member_status';
  status: MemberAvailabilityStatus;
  presence: MemberPresence;
}

/** Session recording event */
export interface SessionRecordingEvent extends SessionWebSocketMessage {
  type: 'session_recording';
  action: 'start' | 'stop' | 'pause' | 'resume';
  recordingId?: UUID;
  initiatedBy: UUID;
  settings?: {
    quality: 'low' | 'medium' | 'high';
    format: 'audio' | 'video' | 'data';
    participants: UUID[];
  };
}

// =============================================
// ERROR EVENTS
// =============================================

/** WebSocket error codes */
export type WebSocketErrorCode = 
  | 'AUTH_TOKEN_EXPIRED'
  | 'AUTH_TOKEN_INVALID'
  | 'RATE_LIMIT_EXCEEDED'
  | 'SESSION_NOT_FOUND'
  | 'SESSION_NOT_ACTIVE'
  | 'SESSION_FULL'
  | 'INVALID_MESSAGE_FORMAT'
  | 'PERMISSION_DENIED'
  | 'DEVICE_NOT_SUPPORTED'
  | 'AUDIO_PROCESSING_ERROR'
  | 'NETWORK_INSTABILITY'
  | 'SERVER_OVERLOAD';

/** Error details */
export interface ErrorDetails {
  sessionId?: UUID;
  participantId?: UUID;
  currentStatus?: string;
  allowedActions?: string[];
  retryAfter?: number;
  helpUrl?: string;
}

/** WebSocket error event */
export interface ErrorEvent extends BaseWebSocketMessage {
  type: 'error';
  error: {
    code: WebSocketErrorCode;
    message: string;
    severity: ErrorSeverity;
    category: string;
    details?: ErrorDetails;
    recoverable: boolean;
    retryAfter?: number;
  };
  requestId?: UUID;
}

// =============================================
// PARTICIPANT STATE TRACKING
// =============================================

/** Complete participant state */
export interface ParticipantState {
  connectionQuality: ConnectionQuality;
  audioStatus: AudioStatus;
  syncStatus: SyncStatus;
  deviceStatus: DeviceStatus;
  lastTempoReading?: TempoReadingData;
  averageBpm?: number;
  tempoStability?: number;
  networkLatency?: number;
  processingLatency?: number;
}

/** Session-wide state */
export interface SessionStateSnapshot {
  sessionId: UUID;
  status: 'active' | 'paused' | 'ended';
  participantCount: number;
  consensusBpm?: number;
  consensusConfidence?: number;
  avgNetworkLatency?: number;
  participants: Record<UUID, ParticipantState>;
}

// =============================================
// UNION TYPES FOR ALL EVENTS
// =============================================

/** All possible WebSocket events (client to server) */
export type ClientWebSocketEvent = 
  | AuthEvent
  | HeartbeatEvent
  | JoinSessionEvent
  | LeaveSessionEvent
  | TempoReadingEvent
  | CalibrationUpdateEvent
  | ProcessingStatsEvent
  | LatencyMeasurementEvent
  | ChatMessageEvent
  | PracticeNoteEvent
  | MemberStatusEvent;

/** All possible WebSocket events (server to client) */
export type ServerWebSocketEvent = 
  | ConnectionRequestEvent
  | ConnectionAckEvent
  | HeartbeatAckEvent
  | DisconnectEvent
  | SessionJoinedEvent
  | SessionLeftEvent
  | MemberJoinedEvent
  | MemberLeftEvent
  | SessionStatusChangedEvent
  | TempoConsensusEvent
  | BeatSyncEvent
  | MetronomeSyncEvent
  | TempoDriftAlertEvent
  | ProcessingStatsEvent
  | LatencyMeasurementEvent
  | AudioQualityAlertEvent
  | ChatMessageEvent
  | PracticeNoteEvent
  | MemberStatusEvent
  | SessionRecordingEvent
  | ErrorEvent;

/** All possible WebSocket events */
export type WebSocketEvent = ClientWebSocketEvent | ServerWebSocketEvent;

// =============================================
// MESSAGE HANDLERS
// =============================================

/** WebSocket message handler function */
export type WebSocketMessageHandler<T extends WebSocketEvent = WebSocketEvent> = 
  (event: T) => void | Promise<void>;

/** Event handler map */
export type EventHandlerMap = {
  // Connection events
  connection_request: WebSocketMessageHandler<ConnectionRequestEvent>;
  connection_ack: WebSocketMessageHandler<ConnectionAckEvent>;
  heartbeat: WebSocketMessageHandler<HeartbeatEvent>;
  heartbeat_ack: WebSocketMessageHandler<HeartbeatAckEvent>;
  disconnect: WebSocketMessageHandler<DisconnectEvent>;
  
  // Session events
  session_joined: WebSocketMessageHandler<SessionJoinedEvent>;
  session_left: WebSocketMessageHandler<SessionLeftEvent>;
  member_joined: WebSocketMessageHandler<MemberJoinedEvent>;
  member_left: WebSocketMessageHandler<MemberLeftEvent>;
  session_status_changed: WebSocketMessageHandler<SessionStatusChangedEvent>;
  
  // Tempo events
  tempo_consensus: WebSocketMessageHandler<TempoConsensusEvent>;
  beat_sync: WebSocketMessageHandler<BeatSyncEvent>;
  metronome_sync: WebSocketMessageHandler<MetronomeSyncEvent>;
  tempo_drift_alert: WebSocketMessageHandler<TempoDriftAlertEvent>;
  
  // Audio processing events
  calibration_update: WebSocketMessageHandler<CalibrationUpdateEvent>;
  processing_stats: WebSocketMessageHandler<ProcessingStatsEvent>;
  latency_measurement: WebSocketMessageHandler<LatencyMeasurementEvent>;
  audio_quality_alert: WebSocketMessageHandler<AudioQualityAlertEvent>;
  
  // Communication events
  chat_message: WebSocketMessageHandler<ChatMessageEvent>;
  practice_note: WebSocketMessageHandler<PracticeNoteEvent>;
  member_status: WebSocketMessageHandler<MemberStatusEvent>;
  session_recording: WebSocketMessageHandler<SessionRecordingEvent>;
  
  // Error events
  error: WebSocketMessageHandler<ErrorEvent>;
};

// =============================================
// WEBSOCKET CLIENT INTERFACE
// =============================================

/** WebSocket client configuration */
export interface WebSocketClientConfig {
  url: string;
  protocols?: string[];
  reconnectAttempts?: number;
  reconnectInterval?: number;
  heartbeatInterval?: number;
  connectionTimeout?: number;
  onStateChange?: (state: ConnectionState) => void;
  onError?: (error: Error) => void;
}

/** WebSocket client interface */
export interface WebSocketClient {
  // Connection management
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  reconnect(): Promise<void>;
  
  // State
  getState(): ConnectionState;
  isConnected(): boolean;
  
  // Messaging
  send(message: ClientWebSocketEvent): void;
  on<K extends keyof EventHandlerMap>(event: K, handler: EventHandlerMap[K]): void;
  off<K extends keyof EventHandlerMap>(event: K, handler?: EventHandlerMap[K]): void;
  
  // Session management
  authenticate(token: JWTToken, deviceInfo: DeviceInfo): void;
  joinSession(sessionId: UUID, options: Omit<JoinSessionEvent, 'type' | 'timestamp' | 'sessionId'>): void;
  leaveSession(sessionId: UUID): void;
  
  // Tempo data
  sendTempoReading(reading: TempoReadingEvent): void;
  
  // Communication
  sendChatMessage(sessionId: UUID, message: string, mentions?: UUID[]): void;
  sendPracticeNote(sessionId: UUID, note: PracticeNoteData): void;
  updateMemberStatus(sessionId: UUID, status: MemberAvailabilityStatus): void;
}

// =============================================
// TYPE GUARDS
// =============================================

/** Check if event is a tempo-related event */
export function isTempoEvent(event: WebSocketEvent): 
  event is TempoReadingEvent | TempoConsensusEvent | BeatSyncEvent | TempoDriftAlertEvent {
  return ['tempo_reading', 'tempo_consensus', 'beat_sync', 'tempo_drift_alert'].includes(event.type);
}

/** Check if event is a session management event */
export function isSessionEvent(event: WebSocketEvent): 
  event is SessionJoinedEvent | SessionLeftEvent | MemberJoinedEvent | MemberLeftEvent | SessionStatusChangedEvent {
  return ['session_joined', 'session_left', 'member_joined', 'member_left', 'session_status_changed'].includes(event.type);
}

/** Check if event is an error event */
export function isErrorEvent(event: WebSocketEvent): event is ErrorEvent {
  return event.type === 'error';
}

/** Check if event is a connection event */
export function isConnectionEvent(event: WebSocketEvent): 
  event is ConnectionRequestEvent | ConnectionAckEvent | HeartbeatEvent | HeartbeatAckEvent | DisconnectEvent {
  return ['connection_request', 'connection_ack', 'heartbeat', 'heartbeat_ack', 'disconnect'].includes(event.type);
}

// =============================================
// UTILITY FUNCTIONS
// =============================================

/** Create a tempo reading event */
export function createTempoReadingEvent(
  sessionId: UUID,
  participantId: UUID,
  reading: TempoReadingData,
  deviceMetrics: DeviceMetrics
): TempoReadingEvent {
  return {
    type: 'tempo_reading',
    sessionId,
    participantId,
    reading,
    deviceMetrics,
    clientTimestamp: Date.now(),
    timestamp: Date.now()
  };
}

/** Create a chat message event */
export function createChatMessageEvent(
  sessionId: UUID,
  senderId: UUID,
  senderName: string,
  text: string,
  mentions: UUID[] = []
): ChatMessageEvent {
  return {
    type: 'chat_message',
    sessionId,
    senderId,
    senderName,
    message: {
      text,
      mentions,
      messageId: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      replyTo: undefined
    },
    timestamp: Date.now()
  };
}

/** Create a heartbeat event */
export function createHeartbeatEvent(
  sequenceNumber: number,
  clientStats?: ClientStats
): HeartbeatEvent {
  return {
    type: 'heartbeat',
    sequenceNumber,
    clientStats,
    timestamp: Date.now()
  };
}

/** Extract error message from WebSocket error event */
export function getWebSocketErrorMessage(error: ErrorEvent | Error): string {
  if ('error' in error) {
    return error.error.message;
  }
  return error.message || 'Unknown WebSocket error';
}

/** Check if WebSocket error is recoverable */
export function isRecoverableWebSocketError(error: ErrorEvent): boolean {
  return error.error.recoverable;
}

/** Calculate network jitter from latency measurements */
export function calculateNetworkJitter(measurements: LatencyMeasurementData[]): number {
  if (measurements.length < 2) return 0;
  
  const latencies = measurements.map(m => m.networkLatency);
  const differences = [];
  
  for (let i = 1; i < latencies.length; i++) {
    differences.push(Math.abs(latencies[i] - latencies[i - 1]));
  }
  
  return differences.reduce((sum, diff) => sum + diff, 0) / differences.length;
}

/** Determine connection quality from latency and jitter */
export function determineConnectionQuality(latency: number, jitter: number, packetLoss: number): ConnectionQuality {
  if (packetLoss > 0.05 || latency > 200 || jitter > 50) return 'poor';
  if (packetLoss > 0.01 || latency > 100 || jitter > 20) return 'fair';
  if (latency > 50 || jitter > 10) return 'good';
  return 'excellent';
}

// All types and functions are already exported individually above