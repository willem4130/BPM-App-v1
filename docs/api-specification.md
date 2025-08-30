# Enhanced BPM Drummer App - API Specification

## Overview

This document provides a comprehensive REST API specification for the Enhanced BPM Drummer App, designed to support real-time tempo detection, band synchronization, and scalable multi-user practice sessions.

**Base URL**: `https://your-app.vercel.app/api`  
**API Version**: v1  
**Authentication**: Bearer JWT tokens  
**Rate Limiting**: 1000 requests/hour per user, 100 requests/minute per IP  

---

## OpenAPI 3.0 Specification

```yaml
openapi: 3.0.3
info:
  title: Enhanced BPM Drummer App API
  description: |
    REST API for real-time drum tempo detection and band synchronization.
    
    ## Features
    - User authentication and session management
    - Band creation and member management
    - Practice session orchestration
    - Real-time tempo data collection
    - Audio calibration profiles
    - Analytics and reporting
    
    ## Rate Limiting
    - 1000 requests/hour per authenticated user
    - 100 requests/minute per IP address
    - WebSocket connections: 10 concurrent per user
    
    ## Authentication
    All protected endpoints require a valid JWT token in the Authorization header:
    ```
    Authorization: Bearer <jwt_token>
    ```
    
  version: 1.0.0
  contact:
    name: API Support
    email: support@drummenbpm.com
  license:
    name: MIT
    url: https://opensource.org/licenses/MIT

servers:
  - url: https://your-app.vercel.app/api
    description: Production server
  - url: http://localhost:3000/api
    description: Development server

security:
  - BearerAuth: []

components:
  securitySchemes:
    BearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT
      
  schemas:
    # =============================================
    # CORE ENTITIES
    # =============================================
    
    User:
      type: object
      properties:
        id:
          type: string
          format: uuid
          description: Unique user identifier
        username:
          type: string
          minLength: 3
          maxLength: 50
          pattern: '^[a-zA-Z0-9_-]+$'
          example: "drummer_mike"
        email:
          type: string
          format: email
          example: "mike@example.com"
        displayName:
          type: string
          maxLength: 100
          example: "Mike Johnson"
        avatarUrl:
          type: string
          format: uri
          nullable: true
        preferredTimeSignature:
          type: string
          default: "4/4"
          example: "4/4"
        defaultTempoRange:
          type: array
          items:
            type: integer
            minimum: 30
            maximum: 300
          minItems: 2
          maxItems: 2
          example: [80, 160]
        totalSessions:
          type: integer
          minimum: 0
          readOnly: true
        totalPracticeTime:
          type: string
          format: duration
          readOnly: true
          example: "PT2H30M"
        createdAt:
          type: string
          format: date-time
          readOnly: true
        lastActive:
          type: string
          format: date-time
          readOnly: true
        isActive:
          type: boolean
          default: true
      required:
        - id
        - username
        - createdAt
        - isActive
        
    Band:
      type: object
      properties:
        id:
          type: string
          format: uuid
        name:
          type: string
          minLength: 2
          maxLength: 255
          example: "The Rhythm Section"
        description:
          type: string
          maxLength: 1000
          nullable: true
        inviteCode:
          type: string
          minLength: 6
          maxLength: 20
          pattern: '^[A-Z0-9]+$'
          example: "BAND123ABC"
          readOnly: true
        ownerId:
          type: string
          format: uuid
        isPublic:
          type: boolean
          default: false
        maxMembers:
          type: integer
          minimum: 2
          maximum: 50
          default: 10
        defaultTimeSignature:
          type: string
          default: "4/4"
        memberCount:
          type: integer
          minimum: 0
          readOnly: true
        totalSessions:
          type: integer
          minimum: 0
          readOnly: true
        totalPracticeTime:
          type: string
          format: duration
          readOnly: true
        createdAt:
          type: string
          format: date-time
          readOnly: true
        lastActivity:
          type: string
          format: date-time
          readOnly: true
      required:
        - id
        - name
        - ownerId
        - inviteCode
        
    BandMember:
      type: object
      properties:
        id:
          type: string
          format: uuid
        bandId:
          type: string
          format: uuid
        userId:
          type: string
          format: uuid
        role:
          type: string
          enum: ["owner", "admin", "member"]
          default: "member"
        instrument:
          type: string
          maxLength: 100
          example: "drums"
        displayName:
          type: string
          maxLength: 100
          example: "Mike (Drums)"
        joinedAt:
          type: string
          format: date-time
          readOnly: true
        lastActive:
          type: string
          format: date-time
          readOnly: true
        isActive:
          type: boolean
          default: true
        tempoReliabilityScore:
          type: number
          format: float
          minimum: 0.0
          maximum: 1.0
          default: 0.8
          description: "Algorithmic reliability score based on tempo consistency"
        preferredClickTrack:
          type: boolean
          default: false
      required:
        - id
        - bandId
        - userId
        - role
        
    PracticeSession:
      type: object
      properties:
        id:
          type: string
          format: uuid
        bandId:
          type: string
          format: uuid
        createdBy:
          type: string
          format: uuid
        name:
          type: string
          maxLength: 255
          nullable: true
          example: "Evening Practice - Song Rehearsal"
        description:
          type: string
          maxLength: 1000
          nullable: true
        status:
          type: string
          enum: ["active", "paused", "ended"]
          default: "active"
        startedAt:
          type: string
          format: date-time
          readOnly: true
        endedAt:
          type: string
          format: date-time
          nullable: true
          readOnly: true
        duration:
          type: string
          format: duration
          readOnly: true
          nullable: true
        participantCount:
          type: integer
          minimum: 0
          readOnly: true
        totalTempoReadings:
          type: integer
          minimum: 0
          readOnly: true
        averageBpm:
          type: number
          format: float
          minimum: 30
          maximum: 300
          nullable: true
          readOnly: true
        bpmStabilityScore:
          type: number
          format: float
          minimum: 0.0
          maximum: 1.0
          nullable: true
          readOnly: true
        consensusAccuracy:
          type: number
          format: float
          minimum: 0.0
          maximum: 1.0
          nullable: true
          readOnly: true
        targetBpm:
          type: number
          format: float
          minimum: 30
          maximum: 300
          nullable: true
        timeSignature:
          type: string
          default: "4/4"
        peakConcurrentMembers:
          type: integer
          minimum: 0
          readOnly: true
        networkLatencyAvg:
          type: number
          format: float
          minimum: 0
          nullable: true
          readOnly: true
          description: "Average WebSocket latency in milliseconds"
      required:
        - id
        - bandId
        - status
        
    SessionParticipant:
      type: object
      properties:
        id:
          type: string
          format: uuid
        sessionId:
          type: string
          format: uuid
        memberId:
          type: string
          format: uuid
        joinedAt:
          type: string
          format: date-time
          readOnly: true
        leftAt:
          type: string
          format: date-time
          nullable: true
          readOnly: true
        isActive:
          type: boolean
          default: true
        deviceId:
          type: string
          maxLength: 100
          example: "mobile_iphone12_abc123"
        connectionId:
          type: string
          maxLength: 100
          readOnly: true
        deviceType:
          type: string
          enum: ["mobile", "desktop", "tablet"]
        totalTempoReadings:
          type: integer
          minimum: 0
          readOnly: true
        averageBpm:
          type: number
          format: float
          minimum: 30
          maximum: 300
          nullable: true
          readOnly: true
        tempoConsistencyScore:
          type: number
          format: float
          minimum: 0.0
          maximum: 1.0
          nullable: true
          readOnly: true
        syncAccuracyScore:
          type: number
          format: float
          minimum: 0.0
          maximum: 1.0
          nullable: true
          readOnly: true
        averageLatency:
          type: number
          format: float
          minimum: 0
          nullable: true
          readOnly: true
        peakLatency:
          type: number
          format: float
          minimum: 0
          nullable: true
          readOnly: true
        connectionDrops:
          type: integer
          minimum: 0
          default: 0
          readOnly: true
      required:
        - id
        - sessionId
        - memberId
        - deviceType
        
    TempoReading:
      type: object
      properties:
        id:
          type: string
          format: uuid
          readOnly: true
        sessionId:
          type: string
          format: uuid
        participantId:
          type: string
          format: uuid
        bpm:
          type: number
          format: float
          minimum: 30
          maximum: 300
          example: 120.5
        confidence:
          type: number
          format: float
          minimum: 0.0
          maximum: 1.0
          example: 0.95
        beatPosition:
          type: integer
          minimum: 1
          nullable: true
          example: 1
          description: "Position within measure (1-4 for 4/4 time)"
        measureNumber:
          type: integer
          minimum: 1
          nullable: true
        drumType:
          type: string
          enum: ["kick", "snare", "hihat", "tom", "cymbal", "other"]
          nullable: true
        onsetStrength:
          type: number
          format: float
          minimum: 0.0
          maximum: 1.0
          nullable: true
          description: "Signal strength of the detected beat"
        frequencyContent:
          type: object
          nullable: true
          description: "Spectral analysis data in JSON format"
        recordedAt:
          type: string
          format: date-time
          readOnly: true
        serverTimestamp:
          type: string
          format: date-time
          readOnly: true
        clientTimestamp:
          type: integer
          format: int64
          description: "Client-side timestamp in milliseconds since epoch"
        networkLatency:
          type: number
          format: float
          minimum: 0
          nullable: true
          description: "Round-trip network latency in milliseconds"
        processingLatency:
          type: number
          format: float
          minimum: 0
          nullable: true
          description: "Audio processing time in milliseconds"
        deviceId:
          type: string
          maxLength: 100
        audioWorkletVersion:
          type: string
          maxLength: 20
          nullable: true
        mlModelVersion:
          type: string
          maxLength: 20
          nullable: true
      required:
        - sessionId
        - participantId
        - bpm
        - confidence
        - clientTimestamp
        
    TempoConsensus:
      type: object
      properties:
        id:
          type: string
          format: uuid
          readOnly: true
        sessionId:
          type: string
          format: uuid
        consensusBpm:
          type: number
          format: float
          minimum: 30
          maximum: 300
        confidenceScore:
          type: number
          format: float
          minimum: 0.0
          maximum: 1.0
        participantCount:
          type: integer
          minimum: 1
        contributingReadings:
          type: array
          items:
            type: object
            properties:
              participantId:
                type: string
                format: uuid
              bpm:
                type: number
                format: float
              confidence:
                type: number
                format: float
              weight:
                type: number
                format: float
          readOnly: true
        algorithmVersion:
          type: string
          maxLength: 20
          readOnly: true
        calculatedAt:
          type: string
          format: date-time
          readOnly: true
        broadcastAt:
          type: string
          format: date-time
          nullable: true
          readOnly: true
        calculationTimeMs:
          type: number
          format: float
          minimum: 0
          readOnly: true
        broadcastLatencyMs:
          type: number
          format: float
          minimum: 0
          nullable: true
          readOnly: true
      required:
        - sessionId
        - consensusBpm
        - confidenceScore
        - participantCount
        
    CalibrationProfile:
      type: object
      properties:
        id:
          type: string
          format: uuid
          readOnly: true
        userId:
          type: string
          format: uuid
        name:
          type: string
          maxLength: 100
          example: "Studio Setup"
        description:
          type: string
          maxLength: 1000
          nullable: true
        isDefault:
          type: boolean
          default: false
        inputGain:
          type: number
          format: float
          minimum: 0.1
          maximum: 5.0
          default: 1.0
        noiseGateThreshold:
          type: number
          format: float
          minimum: -60.0
          maximum: 0.0
          default: -30.0
          description: "Noise gate threshold in dB"
        onsetSensitivity:
          type: number
          format: float
          minimum: 0.1
          maximum: 1.0
          default: 0.7
        kickThreshold:
          type: number
          format: float
          minimum: 0.0
          maximum: 1.0
          default: 0.8
        snareThreshold:
          type: number
          format: float
          minimum: 0.0
          maximum: 1.0
          default: 0.7
        hihatThreshold:
          type: number
          format: float
          minimum: 0.0
          maximum: 1.0
          default: 0.6
        enableDrumClassification:
          type: boolean
          default: true
        mlConfidenceThreshold:
          type: number
          format: float
          minimum: 0.0
          maximum: 1.0
          default: 0.6
        processingBufferSize:
          type: integer
          enum: [128, 256, 512, 1024, 2048]
          default: 512
        fftSize:
          type: integer
          enum: [512, 1024, 2048, 4096]
          default: 2048
        createdAt:
          type: string
          format: date-time
          readOnly: true
        calibratedAt:
          type: string
          format: date-time
          readOnly: true
      required:
        - userId
        - name
        
    # =============================================
    # REQUEST/RESPONSE SCHEMAS
    # =============================================
    
    UserRegistration:
      type: object
      properties:
        username:
          type: string
          minLength: 3
          maxLength: 50
          pattern: '^[a-zA-Z0-9_-]+$'
        email:
          type: string
          format: email
        password:
          type: string
          minLength: 8
          maxLength: 128
          format: password
        displayName:
          type: string
          maxLength: 100
          nullable: true
        preferredTimeSignature:
          type: string
          default: "4/4"
        defaultTempoRange:
          type: array
          items:
            type: integer
            minimum: 30
            maximum: 300
          minItems: 2
          maxItems: 2
          default: [80, 160]
      required:
        - username
        - email
        - password
        
    UserLogin:
      type: object
      properties:
        username:
          type: string
        email:
          type: string
          format: email
        password:
          type: string
          format: password
      required:
        - password
      oneOf:
        - required: [username]
        - required: [email]
        
    AuthResponse:
      type: object
      properties:
        user:
          $ref: '#/components/schemas/User'
        accessToken:
          type: string
          description: "JWT access token"
        refreshToken:
          type: string
          description: "JWT refresh token"
        expiresIn:
          type: integer
          description: "Token expiration time in seconds"
        tokenType:
          type: string
          default: "Bearer"
      required:
        - user
        - accessToken
        - expiresIn
        - tokenType
        
    BandCreation:
      type: object
      properties:
        name:
          type: string
          minLength: 2
          maxLength: 255
        description:
          type: string
          maxLength: 1000
          nullable: true
        isPublic:
          type: boolean
          default: false
        maxMembers:
          type: integer
          minimum: 2
          maximum: 50
          default: 10
        defaultTimeSignature:
          type: string
          default: "4/4"
      required:
        - name
        
    BandJoin:
      type: object
      properties:
        inviteCode:
          type: string
          minLength: 6
          maxLength: 20
        instrument:
          type: string
          maxLength: 100
          nullable: true
        displayName:
          type: string
          maxLength: 100
          nullable: true
      required:
        - inviteCode
        
    SessionCreation:
      type: object
      properties:
        name:
          type: string
          maxLength: 255
          nullable: true
        description:
          type: string
          maxLength: 1000
          nullable: true
        targetBpm:
          type: number
          format: float
          minimum: 30
          maximum: 300
          nullable: true
        timeSignature:
          type: string
          default: "4/4"
          
    SessionJoin:
      type: object
      properties:
        deviceId:
          type: string
          maxLength: 100
        deviceType:
          type: string
          enum: ["mobile", "desktop", "tablet"]
      required:
        - deviceId
        - deviceType
        
    TempoReadingBatch:
      type: object
      properties:
        sessionId:
          type: string
          format: uuid
        participantId:
          type: string
          format: uuid
        readings:
          type: array
          items:
            $ref: '#/components/schemas/TempoReading'
          minItems: 1
          maxItems: 100
      required:
        - sessionId
        - participantId
        - readings
        
    PaginatedResponse:
      type: object
      properties:
        data:
          type: array
          items: {}
        pagination:
          type: object
          properties:
            page:
              type: integer
              minimum: 1
            limit:
              type: integer
              minimum: 1
              maximum: 100
            total:
              type: integer
              minimum: 0
            totalPages:
              type: integer
              minimum: 0
            hasNext:
              type: boolean
            hasPrev:
              type: boolean
          required:
            - page
            - limit
            - total
            - totalPages
            - hasNext
            - hasPrev
      required:
        - data
        - pagination
        
    ErrorResponse:
      type: object
      properties:
        error:
          type: object
          properties:
            code:
              type: string
              example: "VALIDATION_ERROR"
            message:
              type: string
              example: "Invalid input parameters"
            details:
              type: array
              items:
                type: object
                properties:
                  field:
                    type: string
                  message:
                    type: string
                  code:
                    type: string
            timestamp:
              type: string
              format: date-time
            requestId:
              type: string
              format: uuid
          required:
            - code
            - message
            - timestamp
      required:
        - error

paths:
  # =============================================
  # AUTHENTICATION ENDPOINTS
  # =============================================
  
  /auth/register:
    post:
      summary: Register a new user account
      tags: [Authentication]
      security: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/UserRegistration'
      responses:
        '201':
          description: User successfully registered
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/AuthResponse'
        '400':
          description: Validation error or username/email already exists
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ErrorResponse'
        '429':
          description: Rate limit exceeded
          
  /auth/login:
    post:
      summary: Authenticate user and return tokens
      tags: [Authentication]
      security: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/UserLogin'
      responses:
        '200':
          description: Successfully authenticated
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/AuthResponse'
        '401':
          description: Invalid credentials
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ErrorResponse'
        '429':
          description: Rate limit exceeded
          
  /auth/refresh:
    post:
      summary: Refresh access token using refresh token
      tags: [Authentication]
      security: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                refreshToken:
                  type: string
              required:
                - refreshToken
      responses:
        '200':
          description: New access token generated
          content:
            application/json:
              schema:
                type: object
                properties:
                  accessToken:
                    type: string
                  expiresIn:
                    type: integer
                required:
                  - accessToken
                  - expiresIn
        '401':
          description: Invalid refresh token
          
  /auth/logout:
    post:
      summary: Logout and invalidate tokens
      tags: [Authentication]
      responses:
        '200':
          description: Successfully logged out
        '401':
          description: Unauthorized
          
  # =============================================
  # USER MANAGEMENT ENDPOINTS  
  # =============================================
  
  /users/me:
    get:
      summary: Get current user profile
      tags: [Users]
      responses:
        '200':
          description: User profile data
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/User'
        '401':
          description: Unauthorized
    patch:
      summary: Update current user profile
      tags: [Users]
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                displayName:
                  type: string
                  maxLength: 100
                preferredTimeSignature:
                  type: string
                defaultTempoRange:
                  type: array
                  items:
                    type: integer
                  minItems: 2
                  maxItems: 2
      responses:
        '200':
          description: Profile updated successfully
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/User'
        '400':
          description: Validation error
        '401':
          description: Unauthorized
          
  /users/me/sessions:
    get:
      summary: Get user's session history
      tags: [Users]
      parameters:
        - name: limit
          in: query
          schema:
            type: integer
            minimum: 1
            maximum: 100
            default: 20
        - name: page
          in: query
          schema:
            type: integer
            minimum: 1
            default: 1
        - name: bandId
          in: query
          schema:
            type: string
            format: uuid
          description: Filter by specific band
      responses:
        '200':
          description: List of user's practice sessions
          content:
            application/json:
              schema:
                allOf:
                  - $ref: '#/components/schemas/PaginatedResponse'
                  - type: object
                    properties:
                      data:
                        type: array
                        items:
                          $ref: '#/components/schemas/PracticeSession'
        '401':
          description: Unauthorized
          
  # =============================================
  # BAND MANAGEMENT ENDPOINTS
  # =============================================
  
  /bands:
    get:
      summary: Get user's bands
      tags: [Bands]
      parameters:
        - name: limit
          in: query
          schema:
            type: integer
            minimum: 1
            maximum: 100
            default: 20
        - name: page
          in: query
          schema:
            type: integer
            minimum: 1
            default: 1
      responses:
        '200':
          description: List of user's bands
          content:
            application/json:
              schema:
                allOf:
                  - $ref: '#/components/schemas/PaginatedResponse'
                  - type: object
                    properties:
                      data:
                        type: array
                        items:
                          $ref: '#/components/schemas/Band'
        '401':
          description: Unauthorized
    post:
      summary: Create a new band
      tags: [Bands]
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/BandCreation'
      responses:
        '201':
          description: Band created successfully
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Band'
        '400':
          description: Validation error
        '401':
          description: Unauthorized
          
  /bands/{bandId}:
    parameters:
      - name: bandId
        in: path
        required: true
        schema:
          type: string
          format: uuid
    get:
      summary: Get band details
      tags: [Bands]
      responses:
        '200':
          description: Band details
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Band'
        '401':
          description: Unauthorized
        '403':
          description: Not a band member
        '404':
          description: Band not found
    patch:
      summary: Update band settings
      tags: [Bands]
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                name:
                  type: string
                  maxLength: 255
                description:
                  type: string
                  maxLength: 1000
                isPublic:
                  type: boolean
                maxMembers:
                  type: integer
                  minimum: 2
                  maximum: 50
                defaultTimeSignature:
                  type: string
      responses:
        '200':
          description: Band updated successfully
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Band'
        '400':
          description: Validation error
        '401':
          description: Unauthorized
        '403':
          description: Insufficient permissions
        '404':
          description: Band not found
    delete:
      summary: Delete band (owner only)
      tags: [Bands]
      responses:
        '204':
          description: Band deleted successfully
        '401':
          description: Unauthorized
        '403':
          description: Only band owner can delete
        '404':
          description: Band not found
          
  /bands/join:
    post:
      summary: Join a band using invite code
      tags: [Bands]
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/BandJoin'
      responses:
        '201':
          description: Successfully joined band
          content:
            application/json:
              schema:
                type: object
                properties:
                  band:
                    $ref: '#/components/schemas/Band'
                  member:
                    $ref: '#/components/schemas/BandMember'
        '400':
          description: Invalid invite code or validation error
        '401':
          description: Unauthorized
        '409':
          description: Already a member of this band or band is full
          
  /bands/{bandId}/members:
    parameters:
      - name: bandId
        in: path
        required: true
        schema:
          type: string
          format: uuid
    get:
      summary: Get band members
      tags: [Bands]
      responses:
        '200':
          description: List of band members
          content:
            application/json:
              schema:
                type: array
                items:
                  allOf:
                    - $ref: '#/components/schemas/BandMember'
                    - type: object
                      properties:
                        user:
                          type: object
                          properties:
                            username:
                              type: string
                            displayName:
                              type: string
                            avatarUrl:
                              type: string
                            lastActive:
                              type: string
                              format: date-time
        '401':
          description: Unauthorized
        '403':
          description: Not a band member
        '404':
          description: Band not found
          
  /bands/{bandId}/members/{memberId}:
    parameters:
      - name: bandId
        in: path
        required: true
        schema:
          type: string
          format: uuid
      - name: memberId
        in: path
        required: true
        schema:
          type: string
          format: uuid
    patch:
      summary: Update band member settings
      tags: [Bands]
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                role:
                  type: string
                  enum: ["admin", "member"]
                instrument:
                  type: string
                  maxLength: 100
                displayName:
                  type: string
                  maxLength: 100
                preferredClickTrack:
                  type: boolean
      responses:
        '200':
          description: Member updated successfully
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/BandMember'
        '400':
          description: Validation error
        '401':
          description: Unauthorized
        '403':
          description: Insufficient permissions
        '404':
          description: Band or member not found
    delete:
      summary: Remove member from band
      tags: [Bands]
      responses:
        '204':
          description: Member removed successfully
        '401':
          description: Unauthorized
        '403':
          description: Insufficient permissions
        '404':
          description: Band or member not found
          
  # =============================================
  # PRACTICE SESSION ENDPOINTS
  # =============================================
  
  /bands/{bandId}/sessions:
    parameters:
      - name: bandId
        in: path
        required: true
        schema:
          type: string
          format: uuid
    get:
      summary: Get band's practice sessions
      tags: [Sessions]
      parameters:
        - name: status
          in: query
          schema:
            type: string
            enum: ["active", "paused", "ended"]
        - name: limit
          in: query
          schema:
            type: integer
            minimum: 1
            maximum: 100
            default: 20
        - name: page
          in: query
          schema:
            type: integer
            minimum: 1
            default: 1
      responses:
        '200':
          description: List of practice sessions
          content:
            application/json:
              schema:
                allOf:
                  - $ref: '#/components/schemas/PaginatedResponse'
                  - type: object
                    properties:
                      data:
                        type: array
                        items:
                          $ref: '#/components/schemas/PracticeSession'
        '401':
          description: Unauthorized
        '403':
          description: Not a band member
        '404':
          description: Band not found
    post:
      summary: Create a new practice session
      tags: [Sessions]
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/SessionCreation'
      responses:
        '201':
          description: Session created successfully
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/PracticeSession'
        '400':
          description: Validation error
        '401':
          description: Unauthorized
        '403':
          description: Not a band member
        '404':
          description: Band not found
          
  /sessions/{sessionId}:
    parameters:
      - name: sessionId
        in: path
        required: true
        schema:
          type: string
          format: uuid
    get:
      summary: Get session details
      tags: [Sessions]
      responses:
        '200':
          description: Session details with participants
          content:
            application/json:
              schema:
                allOf:
                  - $ref: '#/components/schemas/PracticeSession'
                  - type: object
                    properties:
                      participants:
                        type: array
                        items:
                          $ref: '#/components/schemas/SessionParticipant'
        '401':
          description: Unauthorized
        '403':
          description: Not a session participant
        '404':
          description: Session not found
    patch:
      summary: Update session settings
      tags: [Sessions]
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                name:
                  type: string
                  maxLength: 255
                description:
                  type: string
                  maxLength: 1000
                status:
                  type: string
                  enum: ["active", "paused", "ended"]
                targetBpm:
                  type: number
                  format: float
                  minimum: 30
                  maximum: 300
      responses:
        '200':
          description: Session updated successfully
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/PracticeSession'
        '400':
          description: Validation error
        '401':
          description: Unauthorized
        '403':
          description: Insufficient permissions
        '404':
          description: Session not found
          
  /sessions/{sessionId}/join:
    parameters:
      - name: sessionId
        in: path
        required: true
        schema:
          type: string
          format: uuid
    post:
      summary: Join a practice session
      tags: [Sessions]
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/SessionJoin'
      responses:
        '201':
          description: Successfully joined session
          content:
            application/json:
              schema:
                type: object
                properties:
                  participant:
                    $ref: '#/components/schemas/SessionParticipant'
                  websocketUrl:
                    type: string
                    format: uri
                    example: "wss://your-app.vercel.app/ws"
                  authToken:
                    type: string
                    description: "WebSocket authentication token"
        '400':
          description: Validation error or session not active
        '401':
          description: Unauthorized
        '403':
          description: Not a band member
        '404':
          description: Session not found
        '409':
          description: Already participating in session
          
  /sessions/{sessionId}/leave:
    parameters:
      - name: sessionId
        in: path
        required: true
        schema:
          type: string
          format: uuid
    post:
      summary: Leave a practice session
      tags: [Sessions]
      responses:
        '200':
          description: Successfully left session
        '401':
          description: Unauthorized
        '404':
          description: Session not found or not participating
          
  # =============================================
  # TEMPO DATA ENDPOINTS
  # =============================================
  
  /sessions/{sessionId}/tempo:
    parameters:
      - name: sessionId
        in: path
        required: true
        schema:
          type: string
          format: uuid
    post:
      summary: Submit tempo readings (batch)
      tags: [Tempo Data]
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/TempoReadingBatch'
      responses:
        '201':
          description: Tempo readings recorded successfully
          content:
            application/json:
              schema:
                type: object
                properties:
                  recorded:
                    type: integer
                    description: "Number of readings successfully recorded"
                  consensus:
                    $ref: '#/components/schemas/TempoConsensus'
        '400':
          description: Validation error
        '401':
          description: Unauthorized
        '403':
          description: Not a session participant
        '404':
          description: Session not found
    get:
      summary: Get tempo readings for session
      tags: [Tempo Data]
      parameters:
        - name: participantId
          in: query
          schema:
            type: string
            format: uuid
          description: Filter by specific participant
        - name: startTime
          in: query
          schema:
            type: string
            format: date-time
          description: Filter readings after this time
        - name: endTime
          in: query
          schema:
            type: string
            format: date-time
          description: Filter readings before this time
        - name: limit
          in: query
          schema:
            type: integer
            minimum: 1
            maximum: 1000
            default: 100
        - name: page
          in: query
          schema:
            type: integer
            minimum: 1
            default: 1
      responses:
        '200':
          description: List of tempo readings
          content:
            application/json:
              schema:
                allOf:
                  - $ref: '#/components/schemas/PaginatedResponse'
                  - type: object
                    properties:
                      data:
                        type: array
                        items:
                          $ref: '#/components/schemas/TempoReading'
        '401':
          description: Unauthorized
        '403':
          description: Not a session participant
        '404':
          description: Session not found
          
  /sessions/{sessionId}/consensus:
    parameters:
      - name: sessionId
        in: path
        required: true
        schema:
          type: string
          format: uuid
    get:
      summary: Get tempo consensus history
      tags: [Tempo Data]
      parameters:
        - name: timeWindow
          in: query
          schema:
            type: string
            format: duration
            default: "PT1H"
          description: "Time window for consensus data (ISO 8601 duration)"
        - name: limit
          in: query
          schema:
            type: integer
            minimum: 1
            maximum: 1000
            default: 100
      responses:
        '200':
          description: List of tempo consensus calculations
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: '#/components/schemas/TempoConsensus'
        '401':
          description: Unauthorized
        '403':
          description: Not a session participant
        '404':
          description: Session not found
          
  # =============================================
  # CALIBRATION ENDPOINTS
  # =============================================
  
  /users/me/calibration:
    get:
      summary: Get user's calibration profiles
      tags: [Calibration]
      responses:
        '200':
          description: List of calibration profiles
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: '#/components/schemas/CalibrationProfile'
        '401':
          description: Unauthorized
    post:
      summary: Create a new calibration profile
      tags: [Calibration]
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                name:
                  type: string
                  maxLength: 100
                description:
                  type: string
                  maxLength: 1000
                isDefault:
                  type: boolean
                  default: false
                inputGain:
                  type: number
                  format: float
                  minimum: 0.1
                  maximum: 5.0
                  default: 1.0
                noiseGateThreshold:
                  type: number
                  format: float
                  minimum: -60.0
                  maximum: 0.0
                  default: -30.0
                onsetSensitivity:
                  type: number
                  format: float
                  minimum: 0.1
                  maximum: 1.0
                  default: 0.7
                kickThreshold:
                  type: number
                  format: float
                  minimum: 0.0
                  maximum: 1.0
                  default: 0.8
                snareThreshold:
                  type: number
                  format: float
                  minimum: 0.0
                  maximum: 1.0
                  default: 0.7
                hihatThreshold:
                  type: number
                  format: float
                  minimum: 0.0
                  maximum: 1.0
                  default: 0.6
                enableDrumClassification:
                  type: boolean
                  default: true
                mlConfidenceThreshold:
                  type: number
                  format: float
                  minimum: 0.0
                  maximum: 1.0
                  default: 0.6
                processingBufferSize:
                  type: integer
                  enum: [128, 256, 512, 1024, 2048]
                  default: 512
                fftSize:
                  type: integer
                  enum: [512, 1024, 2048, 4096]
                  default: 2048
              required:
                - name
      responses:
        '201':
          description: Calibration profile created successfully
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/CalibrationProfile'
        '400':
          description: Validation error
        '401':
          description: Unauthorized
          
  /users/me/calibration/{profileId}:
    parameters:
      - name: profileId
        in: path
        required: true
        schema:
          type: string
          format: uuid
    get:
      summary: Get calibration profile details
      tags: [Calibration]
      responses:
        '200':
          description: Calibration profile details
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/CalibrationProfile'
        '401':
          description: Unauthorized
        '404':
          description: Profile not found
    patch:
      summary: Update calibration profile
      tags: [Calibration]
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                name:
                  type: string
                  maxLength: 100
                description:
                  type: string
                  maxLength: 1000
                isDefault:
                  type: boolean
                inputGain:
                  type: number
                  format: float
                  minimum: 0.1
                  maximum: 5.0
                noiseGateThreshold:
                  type: number
                  format: float
                  minimum: -60.0
                  maximum: 0.0
                onsetSensitivity:
                  type: number
                  format: float
                  minimum: 0.1
                  maximum: 1.0
                kickThreshold:
                  type: number
                  format: float
                  minimum: 0.0
                  maximum: 1.0
                snareThreshold:
                  type: number
                  format: float
                  minimum: 0.0
                  maximum: 1.0
                hihatThreshold:
                  type: number
                  format: float
                  minimum: 0.0
                  maximum: 1.0
                enableDrumClassification:
                  type: boolean
                mlConfidenceThreshold:
                  type: number
                  format: float
                  minimum: 0.0
                  maximum: 1.0
                processingBufferSize:
                  type: integer
                  enum: [128, 256, 512, 1024, 2048]
                fftSize:
                  type: integer
                  enum: [512, 1024, 2048, 4096]
      responses:
        '200':
          description: Profile updated successfully
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/CalibrationProfile'
        '400':
          description: Validation error
        '401':
          description: Unauthorized
        '404':
          description: Profile not found
    delete:
      summary: Delete calibration profile
      tags: [Calibration]
      responses:
        '204':
          description: Profile deleted successfully
        '401':
          description: Unauthorized
        '404':
          description: Profile not found
          
  # =============================================
  # ANALYTICS ENDPOINTS
  # =============================================
  
  /bands/{bandId}/analytics:
    parameters:
      - name: bandId
        in: path
        required: true
        schema:
          type: string
          format: uuid
    get:
      summary: Get band analytics
      tags: [Analytics]
      parameters:
        - name: startDate
          in: query
          schema:
            type: string
            format: date
        - name: endDate
          in: query
          schema:
            type: string
            format: date
        - name: granularity
          in: query
          schema:
            type: string
            enum: ["day", "week", "month"]
            default: "day"
      responses:
        '200':
          description: Band analytics data
          content:
            application/json:
              schema:
                type: object
                properties:
                  summary:
                    type: object
                    properties:
                      totalSessions:
                        type: integer
                      totalPracticeTime:
                        type: string
                        format: duration
                      averageBpm:
                        type: number
                        format: float
                      bmpVariance:
                        type: number
                        format: float
                      avgSyncAccuracy:
                        type: number
                        format: float
                      avgNetworkLatency:
                        type: number
                        format: float
                      uniqueParticipants:
                        type: integer
                  timeline:
                    type: array
                    items:
                      type: object
                      properties:
                        date:
                          type: string
                          format: date
                        sessions:
                          type: integer
                        practiceTime:
                          type: string
                          format: duration
                        averageBpm:
                          type: number
                          format: float
                        participants:
                          type: integer
        '401':
          description: Unauthorized
        '403':
          description: Not a band member
        '404':
          description: Band not found
          
  /users/me/analytics:
    get:
      summary: Get user analytics
      tags: [Analytics]
      parameters:
        - name: startDate
          in: query
          schema:
            type: string
            format: date
        - name: endDate
          in: query
          schema:
            type: string
            format: date
        - name: bandId
          in: query
          schema:
            type: string
            format: uuid
          description: Filter by specific band
      responses:
        '200':
          description: User analytics data
          content:
            application/json:
              schema:
                type: object
                properties:
                  summary:
                    type: object
                    properties:
                      totalSessions:
                        type: integer
                      totalPracticeTime:
                        type: string
                        format: duration
                      averageBpm:
                        type: number
                        format: float
                      tempoConsistency:
                        type: number
                        format: float
                      improvementScore:
                        type: number
                        format: float
                      bandsPracticedWith:
                        type: integer
                      primaryInstrument:
                        type: string
                  recentSessions:
                    type: array
                    items:
                      $ref: '#/components/schemas/PracticeSession'
                    maxItems: 10
        '401':
          description: Unauthorized

tags:
  - name: Authentication
    description: User authentication and session management
  - name: Users
    description: User profile and account management
  - name: Bands
    description: Band creation, management, and membership
  - name: Sessions
    description: Practice session orchestration and participation
  - name: Tempo Data
    description: Real-time tempo readings and consensus calculations
  - name: Calibration
    description: Audio processing calibration profiles
  - name: Analytics
    description: Practice analytics and reporting

externalDocs:
  description: Find out more about the Enhanced BPM Drummer App
  url: https://github.com/your-org/bpm-drummer-app

```

## Error Codes

| Code | Description |
|------|-------------|
| `AUTHENTICATION_ERROR` | Authentication failed |
| `AUTHORIZATION_ERROR` | Insufficient permissions |
| `VALIDATION_ERROR` | Request validation failed |
| `RESOURCE_NOT_FOUND` | Requested resource does not exist |
| `RESOURCE_CONFLICT` | Resource conflict (duplicate, etc.) |
| `RATE_LIMIT_EXCEEDED` | API rate limit exceeded |
| `SERVER_ERROR` | Internal server error |
| `SESSION_NOT_ACTIVE` | Practice session is not active |
| `BAND_FULL` | Band has reached maximum members |
| `INVALID_INVITE_CODE` | Band invite code is invalid or expired |

## Rate Limiting

The API implements rate limiting to ensure fair usage and system stability:

- **Authenticated Users**: 1000 requests per hour
- **IP-based**: 100 requests per minute per IP address
- **WebSocket Connections**: Maximum 10 concurrent connections per user
- **Tempo Data Submission**: Maximum 1000 readings per minute per session participant

Rate limit headers are included in all responses:
- `X-RateLimit-Limit`: Request limit per time window
- `X-RateLimit-Remaining`: Requests remaining in current window
- `X-RateLimit-Reset`: Unix timestamp when rate limit resets

## WebSocket Integration

For real-time functionality, this REST API works in conjunction with WebSocket connections:

1. Use `/sessions/{sessionId}/join` to get WebSocket connection details
2. Connect to WebSocket endpoint with provided auth token
3. Send tempo data via WebSocket for real-time processing
4. Receive consensus updates and sync events via WebSocket
5. Use REST API for session management and historical data

## Data Retention

The API automatically manages data retention according to configured policies:

- **Tempo Readings**: 90 days
- **Consensus Calculations**: 30 days  
- **WebSocket Connection Logs**: 7 days
- **User Sessions**: 30 days

Historical data beyond retention periods is aggregated into analytics tables for long-term storage.

---

*This API specification supports the Enhanced BPM Drummer App's goal of providing professional-grade real-time tempo detection and band synchronization capabilities.*