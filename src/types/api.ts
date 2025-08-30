/**
 * Enhanced BPM Drummer App - API Type Definitions
 * 
 * This file contains comprehensive TypeScript types for all REST API endpoints,
 * request/response schemas, and data models. These types ensure type safety
 * across the frontend and backend implementations.
 * 
 * Generated from OpenAPI specification v1.0.0
 */

// =============================================
// CORE UTILITY TYPES
// =============================================

/** UUID string format */
export type UUID = string;

/** ISO 8601 date-time string */
export type DateTime = string;

/** ISO 8601 date string */
export type Date = string;

/** ISO 8601 duration string (e.g., "PT2H30M") */
export type Duration = string;

/** Email address string */
export type Email = string;

/** URL string */
export type URL = string;

/** JWT token string */
export type JWTToken = string;

/** Password string (never logged or exposed) */
export type Password = string;

/** Pagination parameters */
export interface PaginationParams {
  page?: number;
  limit?: number;
}

/** Paginated response wrapper */
export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

/** Standard error response */
export interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: Array<{
      field: string;
      message: string;
      code: string;
    }>;
    timestamp: DateTime;
    requestId: UUID;
  };
}

// =============================================
// CORE ENTITIES
// =============================================

/** User account with preferences and analytics */
export interface User {
  readonly id: UUID;
  username: string;
  email?: Email;
  displayName?: string;
  avatarUrl?: URL;
  preferredTimeSignature: string;
  defaultTempoRange: [number, number];
  readonly totalSessions: number;
  readonly totalPracticeTime: Duration;
  readonly createdAt: DateTime;
  readonly updatedAt: DateTime;
  readonly lastActive: DateTime;
  isActive: boolean;
}

/** Musical band/group */
export interface Band {
  readonly id: UUID;
  name: string;
  description?: string;
  readonly inviteCode: string;
  ownerId: UUID;
  isPublic: boolean;
  maxMembers: number;
  defaultTimeSignature: string;
  readonly memberCount: number;
  readonly totalSessions: number;
  readonly totalPracticeTime: Duration;
  readonly createdAt: DateTime;
  readonly updatedAt: DateTime;
  readonly lastActivity: DateTime;
}

/** Band member with role and preferences */
export interface BandMember {
  readonly id: UUID;
  bandId: UUID;
  userId: UUID;
  role: 'owner' | 'admin' | 'member';
  instrument?: string;
  displayName?: string;
  readonly joinedAt: DateTime;
  readonly lastActive: DateTime;
  isActive: boolean;
  tempoReliabilityScore: number; // 0.0 - 1.0
  preferredClickTrack: boolean;
}

/** Band member with user information */
export interface BandMemberWithUser extends BandMember {
  user: {
    username: string;
    displayName?: string;
    avatarUrl?: URL;
    lastActive: DateTime;
  };
}

/** Practice session */
export interface PracticeSession {
  readonly id: UUID;
  bandId: UUID;
  createdBy?: UUID;
  name?: string;
  description?: string;
  status: 'active' | 'paused' | 'ended';
  readonly startedAt: DateTime;
  readonly endedAt?: DateTime;
  readonly duration?: Duration;
  readonly participantCount: number;
  readonly totalTempoReadings: number;
  readonly averageBpm?: number;
  readonly bpmStabilityScore?: number; // 0.0 - 1.0
  readonly consensusAccuracy?: number; // 0.0 - 1.0
  targetBpm?: number;
  timeSignature: string;
  readonly peakConcurrentMembers: number;
  readonly networkLatencyAvg?: number;
}

/** Practice session with participants */
export interface PracticeSessionWithParticipants extends PracticeSession {
  participants: SessionParticipant[];
}

/** Session participant */
export interface SessionParticipant {
  readonly id: UUID;
  sessionId: UUID;
  memberId: UUID;
  readonly joinedAt: DateTime;
  readonly leftAt?: DateTime;
  isActive: boolean;
  deviceId?: string;
  readonly connectionId?: string;
  deviceType: 'mobile' | 'desktop' | 'tablet';
  readonly totalTempoReadings: number;
  readonly averageBpm?: number;
  readonly tempoConsistencyScore?: number; // 0.0 - 1.0
  readonly syncAccuracyScore?: number; // 0.0 - 1.0
  readonly averageLatency?: number;
  readonly peakLatency?: number;
  readonly connectionDrops: number;
}

/** Individual tempo reading */
export interface TempoReading {
  readonly id?: UUID;
  sessionId: UUID;
  participantId: UUID;
  bpm: number;
  confidence: number; // 0.0 - 1.0
  beatPosition?: number; // 1-based position within measure
  measureNumber?: number;
  drumType?: 'kick' | 'snare' | 'hihat' | 'tom' | 'cymbal' | 'other';
  onsetStrength?: number; // 0.0 - 1.0
  frequencyContent?: Record<string, any>;
  readonly recordedAt?: DateTime;
  readonly serverTimestamp?: DateTime;
  clientTimestamp: number; // milliseconds since epoch
  networkLatency?: number; // milliseconds
  processingLatency?: number; // milliseconds
  deviceId?: string;
  audioWorkletVersion?: string;
  mlModelVersion?: string;
}

/** Tempo consensus calculation */
export interface TempoConsensus {
  readonly id: UUID;
  sessionId: UUID;
  consensusBpm: number;
  confidenceScore: number; // 0.0 - 1.0
  participantCount: number;
  readonly contributingReadings?: Array<{
    participantId: UUID;
    bpm: number;
    confidence: number;
    weight: number;
  }>;
  readonly algorithmVersion?: string;
  readonly calculatedAt: DateTime;
  readonly broadcastAt?: DateTime;
  readonly calculationTimeMs?: number;
  readonly broadcastLatencyMs?: number;
}

/** User audio calibration profile */
export interface CalibrationProfile {
  readonly id: UUID;
  userId: UUID;
  name: string;
  description?: string;
  isDefault: boolean;
  inputGain: number; // 0.1 - 5.0
  noiseGateThreshold: number; // -60.0 - 0.0 dB
  onsetSensitivity: number; // 0.1 - 1.0
  kickThreshold: number; // 0.0 - 1.0
  snareThreshold: number; // 0.0 - 1.0
  hihatThreshold: number; // 0.0 - 1.0
  enableDrumClassification: boolean;
  mlConfidenceThreshold: number; // 0.0 - 1.0
  processingBufferSize: 128 | 256 | 512 | 1024 | 2048;
  fftSize: 512 | 1024 | 2048 | 4096;
  readonly createdAt: DateTime;
  readonly updatedAt: DateTime;
  readonly calibratedAt: DateTime;
}

// =============================================
// REQUEST/RESPONSE TYPES
// =============================================

/** User registration request */
export interface UserRegistrationRequest {
  username: string;
  email: Email;
  password: Password;
  displayName?: string;
  preferredTimeSignature?: string;
  defaultTempoRange?: [number, number];
}

/** User login request */
export type UserLoginRequest = {
  password: Password;
} & ({ username: string } | { email: Email });

/** Authentication response */
export interface AuthResponse {
  user: User;
  accessToken: JWTToken;
  refreshToken: JWTToken;
  expiresIn: number; // seconds
  tokenType: 'Bearer';
}

/** Token refresh request */
export interface TokenRefreshRequest {
  refreshToken: JWTToken;
}

/** Token refresh response */
export interface TokenRefreshResponse {
  accessToken: JWTToken;
  expiresIn: number;
}

/** User profile update request */
export interface UserProfileUpdateRequest {
  displayName?: string;
  preferredTimeSignature?: string;
  defaultTempoRange?: [number, number];
}

/** Band creation request */
export interface BandCreationRequest {
  name: string;
  description?: string;
  isPublic?: boolean;
  maxMembers?: number;
  defaultTimeSignature?: string;
}

/** Band update request */
export interface BandUpdateRequest {
  name?: string;
  description?: string;
  isPublic?: boolean;
  maxMembers?: number;
  defaultTimeSignature?: string;
}

/** Join band request */
export interface BandJoinRequest {
  inviteCode: string;
  instrument?: string;
  displayName?: string;
}

/** Join band response */
export interface BandJoinResponse {
  band: Band;
  member: BandMember;
}

/** Band member update request */
export interface BandMemberUpdateRequest {
  role?: 'admin' | 'member';
  instrument?: string;
  displayName?: string;
  preferredClickTrack?: boolean;
}

/** Practice session creation request */
export interface SessionCreationRequest {
  name?: string;
  description?: string;
  targetBpm?: number;
  timeSignature?: string;
}

/** Practice session update request */
export interface SessionUpdateRequest {
  name?: string;
  description?: string;
  status?: 'active' | 'paused' | 'ended';
  targetBpm?: number;
}

/** Join session request */
export interface SessionJoinRequest {
  deviceId: string;
  deviceType: 'mobile' | 'desktop' | 'tablet';
}

/** Join session response */
export interface SessionJoinResponse {
  participant: SessionParticipant;
  websocketUrl: URL;
  authToken: JWTToken;
}

/** Tempo reading batch submission */
export interface TempoReadingBatchRequest {
  sessionId: UUID;
  participantId: UUID;
  readings: TempoReading[];
}

/** Tempo reading batch response */
export interface TempoReadingBatchResponse {
  recorded: number;
  consensus?: TempoConsensus;
}

/** Calibration profile creation request */
export interface CalibrationProfileCreateRequest {
  name: string;
  description?: string;
  isDefault?: boolean;
  inputGain?: number;
  noiseGateThreshold?: number;
  onsetSensitivity?: number;
  kickThreshold?: number;
  snareThreshold?: number;
  hihatThreshold?: number;
  enableDrumClassification?: boolean;
  mlConfidenceThreshold?: number;
  processingBufferSize?: 128 | 256 | 512 | 1024 | 2048;
  fftSize?: 512 | 1024 | 2048 | 4096;
}

/** Calibration profile update request */
export interface CalibrationProfileUpdateRequest {
  name?: string;
  description?: string;
  isDefault?: boolean;
  inputGain?: number;
  noiseGateThreshold?: number;
  onsetSensitivity?: number;
  kickThreshold?: number;
  snareThreshold?: number;
  hihatThreshold?: number;
  enableDrumClassification?: boolean;
  mlConfidenceThreshold?: number;
  processingBufferSize?: 128 | 256 | 512 | 1024 | 2048;
  fftSize?: 512 | 1024 | 2048 | 4096;
}

// =============================================
// ANALYTICS TYPES
// =============================================

/** Band analytics summary */
export interface BandAnalyticsSummary {
  totalSessions: number;
  totalPracticeTime: Duration;
  averageBpm?: number;
  bpmVariance?: number;
  avgSyncAccuracy?: number;
  avgNetworkLatency?: number;
  uniqueParticipants: number;
}

/** Band analytics timeline entry */
export interface BandAnalyticsTimelineEntry {
  date: Date;
  sessions: number;
  practiceTime: Duration;
  averageBpm?: number;
  participants: number;
}

/** Band analytics response */
export interface BandAnalyticsResponse {
  summary: BandAnalyticsSummary;
  timeline: BandAnalyticsTimelineEntry[];
}

/** User analytics summary */
export interface UserAnalyticsSummary {
  totalSessions: number;
  totalPracticeTime: Duration;
  averageBpm?: number;
  tempoConsistency?: number;
  improvementScore?: number;
  bandsPracticedWith: number;
  primaryInstrument?: string;
}

/** User analytics response */
export interface UserAnalyticsResponse {
  summary: UserAnalyticsSummary;
  recentSessions: PracticeSession[];
}

// =============================================
// API CLIENT TYPES
// =============================================

/** API client configuration */
export interface ApiClientConfig {
  baseUrl: string;
  accessToken?: JWTToken;
  refreshToken?: JWTToken;
  timeout?: number;
  retries?: number;
  onTokenRefresh?: (tokens: { accessToken: JWTToken; expiresIn: number }) => void;
  onError?: (error: ErrorResponse) => void;
}

/** HTTP methods */
export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

/** API request options */
export interface ApiRequestOptions {
  method: HttpMethod;
  path: string;
  body?: any;
  params?: Record<string, any>;
  headers?: Record<string, string>;
  requiresAuth?: boolean;
}

/** API response wrapper */
export interface ApiResponse<T> {
  data: T;
  status: number;
  headers: Record<string, string>;
}

// =============================================
// QUERY PARAMETER TYPES
// =============================================

/** Session list query parameters */
export interface SessionListParams extends PaginationParams {
  status?: 'active' | 'paused' | 'ended';
}

/** User session history query parameters */
export interface UserSessionHistoryParams extends PaginationParams {
  bandId?: UUID;
}

/** Tempo readings query parameters */
export interface TempoReadingsParams extends PaginationParams {
  participantId?: UUID;
  startTime?: DateTime;
  endTime?: DateTime;
}

/** Tempo consensus query parameters */
export interface TempoConsensusParams {
  timeWindow?: Duration;
  limit?: number;
}

/** Analytics query parameters */
export interface AnalyticsParams {
  startDate?: Date;
  endDate?: Date;
  granularity?: 'day' | 'week' | 'month';
  bandId?: UUID;
}

// =============================================
// ERROR TYPES
// =============================================

/** API error codes */
export type ApiErrorCode = 
  | 'AUTHENTICATION_ERROR'
  | 'AUTHORIZATION_ERROR'
  | 'VALIDATION_ERROR'
  | 'RESOURCE_NOT_FOUND'
  | 'RESOURCE_CONFLICT'
  | 'RATE_LIMIT_EXCEEDED'
  | 'SERVER_ERROR'
  | 'SESSION_NOT_ACTIVE'
  | 'BAND_FULL'
  | 'INVALID_INVITE_CODE';

/** API error class */
export class ApiError extends Error {
  constructor(
    public code: ApiErrorCode,
    public message: string,
    public status: number,
    public details?: any,
    public requestId?: UUID
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** Check if error is a specific type */
  is(code: ApiErrorCode): boolean {
    return this.code === code;
  }

  /** Check if error is retryable */
  isRetryable(): boolean {
    return this.code === 'RATE_LIMIT_EXCEEDED' || 
           this.code === 'SERVER_ERROR' ||
           this.status >= 500;
  }
}

// =============================================
// TYPE GUARDS
// =============================================

/** Check if response is an error */
export function isErrorResponse(response: any): response is ErrorResponse {
  return response && typeof response.error === 'object' && 
         typeof response.error.code === 'string' &&
         typeof response.error.message === 'string';
}

/** Check if object is a paginated response */
export function isPaginatedResponse<T>(response: any): response is PaginatedResponse<T> {
  return response && Array.isArray(response.data) && 
         typeof response.pagination === 'object' &&
         typeof response.pagination.page === 'number' &&
         typeof response.pagination.total === 'number';
}

/** Check if user has valid UUID */
export function isValidUUID(id: string): id is UUID {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(id);
}

/** Check if email format is valid */
export function isValidEmail(email: string): email is Email {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/** Check if BPM value is valid */
export function isValidBpm(bpm: number): boolean {
  return bpm >= 30 && bpm <= 300;
}

/** Check if confidence score is valid */
export function isValidConfidence(confidence: number): boolean {
  return confidence >= 0.0 && confidence <= 1.0;
}

// =============================================
// UTILITY FUNCTIONS
// =============================================

/** Create pagination params with defaults */
export function createPaginationParams(
  page: number = 1, 
  limit: number = 20
): PaginationParams {
  return {
    page: Math.max(1, page),
    limit: Math.min(100, Math.max(1, limit))
  };
}

/** Extract error message from API response */
export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message;
  }
  
  if (isErrorResponse(error)) {
    return error.error.message;
  }
  
  if (error instanceof Error) {
    return error.message;
  }
  
  return 'An unknown error occurred';
}

/** Convert duration string to milliseconds */
export function durationToMs(duration: Duration): number {
  // Simple implementation for common formats like "PT2H30M15S"
  const match = duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?/);
  if (!match) return 0;
  
  const hours = parseInt(match[1] || '0', 10);
  const minutes = parseInt(match[2] || '0', 10);
  const seconds = parseFloat(match[3] || '0');
  
  return (hours * 3600 + minutes * 60 + seconds) * 1000;
}

/** Convert milliseconds to duration string */
export function msToDuration(ms: number): Duration {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  
  let duration = 'PT';
  if (hours > 0) duration += `${hours}H`;
  if (minutes > 0) duration += `${minutes}M`;
  if (seconds > 0) duration += `${seconds}S`;
  
  return duration === 'PT' ? 'PT0S' : duration;
}

/** Format BPM for display */
export function formatBpm(bpm: number): string {
  return bpm.toFixed(1);
}

/** Format confidence as percentage */
export function formatConfidence(confidence: number): string {
  return `${(confidence * 100).toFixed(0)}%`;
}

/** Calculate tempo variance */
export function calculateTempoVariance(readings: TempoReading[]): number {
  if (readings.length < 2) return 0;
  
  const bpms = readings.map(r => r.bpm);
  const mean = bpms.reduce((sum, bpm) => sum + bpm, 0) / bpms.length;
  const variance = bpms.reduce((sum, bpm) => sum + Math.pow(bpm - mean, 2), 0) / bpms.length;
  
  return Math.sqrt(variance);
}

// All types and functions are already exported individually above