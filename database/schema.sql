-- Enhanced BPM Drummer App Database Schema
-- Optimized for Neon PostgreSQL with time-series data and horizontal scaling
-- Supports 10K+ concurrent users with real-time synchronization

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_stat_statements";

-- =============================================
-- CORE USER AND AUTHENTICATION TABLES
-- =============================================

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(255) UNIQUE,
    display_name VARCHAR(100),
    avatar_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    last_active TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    is_active BOOLEAN DEFAULT true,
    
    -- User preferences
    preferred_time_signature VARCHAR(10) DEFAULT '4/4',
    default_tempo_range INT[] DEFAULT ARRAY[80, 160],
    
    -- Analytics tracking
    total_sessions INTEGER DEFAULT 0,
    total_practice_time INTERVAL DEFAULT '0'::INTERVAL,
    
    CONSTRAINT valid_username_length CHECK (char_length(username) >= 3),
    CONSTRAINT valid_tempo_range CHECK (array_length(default_tempo_range, 1) = 2)
);

CREATE TABLE user_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    session_token VARCHAR(255) NOT NULL UNIQUE,
    device_id VARCHAR(100),
    device_type VARCHAR(50), -- 'mobile', 'desktop', 'tablet'
    user_agent TEXT,
    ip_address INET,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    last_used TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    is_active BOOLEAN DEFAULT true
);

-- =============================================
-- BAND AND GROUP MANAGEMENT
-- =============================================

CREATE TABLE bands (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    invite_code VARCHAR(20) NOT NULL UNIQUE,
    owner_id UUID REFERENCES users(id) ON DELETE SET NULL,
    
    -- Band settings
    is_public BOOLEAN DEFAULT false,
    max_members INTEGER DEFAULT 10,
    default_time_signature VARCHAR(10) DEFAULT '4/4',
    
    -- Metadata
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    last_activity TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Analytics
    total_sessions INTEGER DEFAULT 0,
    total_practice_time INTERVAL DEFAULT '0'::INTERVAL,
    member_count INTEGER DEFAULT 0,
    
    CONSTRAINT valid_band_name CHECK (char_length(name) >= 2),
    CONSTRAINT valid_max_members CHECK (max_members > 0 AND max_members <= 50)
);

CREATE TABLE band_members (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    band_id UUID REFERENCES bands(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    
    -- Member role and info
    role VARCHAR(50) DEFAULT 'member', -- 'owner', 'admin', 'member'
    instrument VARCHAR(100), -- 'drums', 'bass', 'guitar', 'vocals', etc.
    display_name VARCHAR(100),
    
    -- Status
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    last_active TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    is_active BOOLEAN DEFAULT true,
    
    -- Member-specific settings
    tempo_reliability_score DECIMAL(3,2) DEFAULT 0.8, -- 0-1 confidence score
    preferred_click_track BOOLEAN DEFAULT false,
    
    UNIQUE(band_id, user_id)
);

-- =============================================
-- PRACTICE SESSIONS AND REAL-TIME SYNC
-- =============================================

CREATE TABLE practice_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    band_id UUID REFERENCES bands(id) ON DELETE CASCADE,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    
    -- Session metadata
    name VARCHAR(255),
    description TEXT,
    status VARCHAR(20) DEFAULT 'active', -- 'active', 'paused', 'ended'
    
    -- Timing
    started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    ended_at TIMESTAMP WITH TIME ZONE,
    duration INTERVAL GENERATED ALWAYS AS (ended_at - started_at) STORED,
    
    -- Session metrics
    participant_count INTEGER DEFAULT 0,
    total_tempo_readings INTEGER DEFAULT 0,
    average_bpm DECIMAL(6,2),
    bpm_stability_score DECIMAL(3,2), -- 0-1 score for consistency
    consensus_accuracy DECIMAL(3,2), -- How well members stayed in sync
    
    -- Configuration
    target_bpm DECIMAL(6,2),
    time_signature VARCHAR(10) DEFAULT '4/4',
    
    -- Performance metadata
    peak_concurrent_members INTEGER DEFAULT 0,
    network_latency_avg DECIMAL(6,2), -- Average WebSocket latency in ms
    
    CONSTRAINT valid_bpm CHECK (average_bpm IS NULL OR (average_bpm >= 30 AND average_bpm <= 300)),
    CONSTRAINT valid_scores CHECK (
        (bpm_stability_score IS NULL OR bpm_stability_score BETWEEN 0 AND 1) AND
        (consensus_accuracy IS NULL OR consensus_accuracy BETWEEN 0 AND 1)
    )
);

CREATE TABLE session_participants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID REFERENCES practice_sessions(id) ON DELETE CASCADE,
    member_id UUID REFERENCES band_members(id) ON DELETE CASCADE,
    
    -- Participation tracking
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    left_at TIMESTAMP WITH TIME ZONE,
    is_active BOOLEAN DEFAULT true,
    
    -- Device and connection info
    device_id VARCHAR(100),
    connection_id VARCHAR(100), -- WebSocket connection identifier
    device_type VARCHAR(50),
    
    -- Performance metrics for this participant
    total_tempo_readings INTEGER DEFAULT 0,
    average_bpm DECIMAL(6,2),
    tempo_consistency_score DECIMAL(3,2), -- Individual tempo stability
    sync_accuracy_score DECIMAL(3,2), -- How well synced with group
    
    -- Network performance
    average_latency DECIMAL(6,2),
    peak_latency DECIMAL(6,2),
    connection_drops INTEGER DEFAULT 0,
    
    UNIQUE(session_id, member_id)
);

-- =============================================
-- TIME-SERIES TEMPO DATA (PARTITIONED)
-- =============================================

-- Main tempo readings table (partitioned by time for performance)
CREATE TABLE tempo_readings (
    id UUID DEFAULT uuid_generate_v4(),
    session_id UUID NOT NULL,
    participant_id UUID NOT NULL,
    
    -- Tempo data
    bpm DECIMAL(6,2) NOT NULL,
    confidence DECIMAL(3,2) NOT NULL, -- 0-1 confidence score
    beat_position INTEGER, -- Position within measure (1-4 for 4/4)
    measure_number INTEGER,
    
    -- Audio analysis metadata
    drum_type VARCHAR(20), -- 'kick', 'snare', 'hihat', 'tom', 'cymbal', 'other'
    onset_strength DECIMAL(4,3), -- Signal strength of the detected beat
    frequency_content JSONB, -- Spectral analysis data
    
    -- Timing (critical for time-series partitioning)
    recorded_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    server_timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    client_timestamp BIGINT, -- Client-side timestamp in milliseconds
    
    -- Sync and network data
    network_latency DECIMAL(6,2), -- Round-trip latency in ms
    processing_latency DECIMAL(6,2), -- Audio processing time in ms
    
    -- Metadata
    device_id VARCHAR(100),
    audio_worklet_version VARCHAR(20),
    ml_model_version VARCHAR(20),
    
    PRIMARY KEY (id, recorded_at),
    
    CONSTRAINT valid_tempo_reading CHECK (bpm >= 30 AND bpm <= 300),
    CONSTRAINT valid_confidence CHECK (confidence BETWEEN 0 AND 1),
    CONSTRAINT valid_beat_position CHECK (beat_position IS NULL OR beat_position > 0),
    CONSTRAINT valid_latencies CHECK (
        (network_latency IS NULL OR network_latency >= 0) AND
        (processing_latency IS NULL OR processing_latency >= 0)
    )
) PARTITION BY RANGE (recorded_at);

-- Create partitions for tempo_readings (monthly partitions for better performance)
CREATE TABLE tempo_readings_2024_q4 PARTITION OF tempo_readings
    FOR VALUES FROM ('2024-10-01') TO ('2025-01-01');
    
CREATE TABLE tempo_readings_2025_q1 PARTITION OF tempo_readings
    FOR VALUES FROM ('2025-01-01') TO ('2025-04-01');
    
CREATE TABLE tempo_readings_2025_q2 PARTITION OF tempo_readings
    FOR VALUES FROM ('2025-04-01') TO ('2025-07-01');

-- =============================================
-- REAL-TIME SYNC AND CONSENSUS DATA
-- =============================================

CREATE TABLE tempo_consensus (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID REFERENCES practice_sessions(id) ON DELETE CASCADE,
    
    -- Consensus tempo calculation
    consensus_bpm DECIMAL(6,2) NOT NULL,
    confidence_score DECIMAL(3,2) NOT NULL,
    participant_count INTEGER NOT NULL,
    
    -- Individual contributions to consensus
    contributing_readings JSONB, -- Array of {participant_id, bpm, confidence, weight}
    algorithm_version VARCHAR(20),
    
    -- Timing
    calculated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    broadcast_at TIMESTAMP WITH TIME ZONE,
    
    -- Sync performance
    calculation_time_ms DECIMAL(6,2),
    broadcast_latency_ms DECIMAL(6,2),
    
    CONSTRAINT valid_consensus_bpm CHECK (consensus_bpm >= 30 AND consensus_bpm <= 300),
    CONSTRAINT valid_consensus_confidence CHECK (confidence_score BETWEEN 0 AND 1),
    CONSTRAINT valid_participant_count CHECK (participant_count > 0)
);

-- =============================================
-- USER CALIBRATION AND PREFERENCES
-- =============================================

CREATE TABLE calibration_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    
    -- Profile metadata
    name VARCHAR(100) NOT NULL,
    description TEXT,
    is_default BOOLEAN DEFAULT false,
    
    -- Audio processing calibration
    input_gain DECIMAL(4,2) DEFAULT 1.0,
    noise_gate_threshold DECIMAL(4,2) DEFAULT -30.0,
    onset_sensitivity DECIMAL(3,2) DEFAULT 0.7,
    
    -- Drum detection thresholds
    kick_threshold DECIMAL(3,2) DEFAULT 0.8,
    snare_threshold DECIMAL(3,2) DEFAULT 0.7,
    hihat_threshold DECIMAL(3,2) DEFAULT 0.6,
    
    -- ML model preferences
    enable_drum_classification BOOLEAN DEFAULT true,
    ml_confidence_threshold DECIMAL(3,2) DEFAULT 0.6,
    
    -- Processing preferences
    processing_buffer_size INTEGER DEFAULT 512,
    fft_size INTEGER DEFAULT 2048,
    
    -- Timing and validation
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    calibrated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    CONSTRAINT valid_gain CHECK (input_gain > 0 AND input_gain <= 5.0),
    CONSTRAINT valid_thresholds CHECK (
        onset_sensitivity BETWEEN 0 AND 1 AND
        kick_threshold BETWEEN 0 AND 1 AND
        snare_threshold BETWEEN 0 AND 1 AND
        hihat_threshold BETWEEN 0 AND 1 AND
        ml_confidence_threshold BETWEEN 0 AND 1
    ),
    CONSTRAINT valid_buffer_sizes CHECK (
        processing_buffer_size IN (128, 256, 512, 1024, 2048) AND
        fft_size IN (512, 1024, 2048, 4096)
    )
);

-- =============================================
-- ANALYTICS AND REPORTING
-- =============================================

-- Pre-aggregated analytics for dashboard performance
CREATE TABLE daily_practice_analytics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    date DATE NOT NULL,
    band_id UUID REFERENCES bands(id) ON DELETE CASCADE,
    
    -- Session metrics
    total_sessions INTEGER DEFAULT 0,
    total_practice_time INTERVAL DEFAULT '0'::INTERVAL,
    unique_participants INTEGER DEFAULT 0,
    
    -- Tempo metrics
    total_tempo_readings INTEGER DEFAULT 0,
    average_bpm DECIMAL(6,2),
    bpm_variance DECIMAL(6,2),
    most_common_time_signature VARCHAR(10),
    
    -- Performance metrics
    average_sync_accuracy DECIMAL(3,2),
    average_network_latency DECIMAL(6,2),
    connection_stability DECIMAL(3,2), -- % of time all members connected
    
    -- Popular practice times
    peak_activity_hour INTEGER, -- Hour of day with most activity
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(date, band_id),
    CONSTRAINT valid_analytics_date CHECK (date >= '2024-01-01'),
    CONSTRAINT valid_hour CHECK (peak_activity_hour IS NULL OR peak_activity_hour BETWEEN 0 AND 23)
);

CREATE TABLE user_practice_analytics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    date DATE NOT NULL,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    
    -- Practice metrics
    total_sessions INTEGER DEFAULT 0,
    total_practice_time INTERVAL DEFAULT '0'::INTERVAL,
    bands_practiced_with INTEGER DEFAULT 0,
    
    -- Performance metrics
    average_bpm DECIMAL(6,2),
    tempo_consistency DECIMAL(3,2), -- Personal tempo stability
    improvement_score DECIMAL(3,2), -- Compared to previous periods
    
    -- Most active instrument/role
    primary_instrument VARCHAR(100),
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(date, user_id)
);

-- =============================================
-- WEBSOCKET CONNECTION TRACKING
-- =============================================

CREATE TABLE websocket_connections (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    connection_id VARCHAR(100) NOT NULL UNIQUE,
    
    -- User and session context
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    session_id UUID REFERENCES practice_sessions(id) ON DELETE CASCADE,
    
    -- Connection metadata
    connected_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    disconnected_at TIMESTAMP WITH TIME ZONE,
    is_active BOOLEAN DEFAULT true,
    
    -- Device and network info
    device_id VARCHAR(100),
    user_agent TEXT,
    ip_address INET,
    
    -- Performance tracking
    messages_sent INTEGER DEFAULT 0,
    messages_received INTEGER DEFAULT 0,
    last_heartbeat TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Connection quality metrics
    average_latency DECIMAL(6,2),
    peak_latency DECIMAL(6,2),
    connection_drops INTEGER DEFAULT 0,
    reconnection_attempts INTEGER DEFAULT 0,
    
    CONSTRAINT valid_connection_metrics CHECK (
        messages_sent >= 0 AND
        messages_received >= 0 AND
        connection_drops >= 0 AND
        reconnection_attempts >= 0
    )
);

-- =============================================
-- DATA RETENTION AND CLEANUP POLICIES
-- =============================================

-- Table for managing data retention policies
CREATE TABLE data_retention_policies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    table_name VARCHAR(100) NOT NULL UNIQUE,
    retention_days INTEGER NOT NULL,
    cleanup_enabled BOOLEAN DEFAULT true,
    last_cleanup TIMESTAMP WITH TIME ZONE,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    CONSTRAINT valid_retention CHECK (retention_days > 0)
);

-- Insert default retention policies
INSERT INTO data_retention_policies (table_name, retention_days) VALUES
('tempo_readings', 90),      -- 3 months of detailed tempo data
('tempo_consensus', 30),     -- 1 month of consensus calculations
('websocket_connections', 7), -- 1 week of connection logs
('user_sessions', 30);       -- 1 month of session data

-- =============================================
-- PERFORMANCE INDEXES
-- =============================================

-- User and authentication indexes
CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_active ON users(is_active, last_active);
CREATE INDEX idx_user_sessions_token ON user_sessions(session_token);
CREATE INDEX idx_user_sessions_user_active ON user_sessions(user_id, is_active);

-- Band and member indexes
CREATE INDEX idx_bands_invite_code ON bands(invite_code);
CREATE INDEX idx_bands_owner ON bands(owner_id);
CREATE INDEX idx_bands_activity ON bands(last_activity DESC);
CREATE INDEX idx_band_members_band ON band_members(band_id);
CREATE INDEX idx_band_members_user ON band_members(user_id);
CREATE INDEX idx_band_members_active ON band_members(is_active, last_active);

-- Session indexes
CREATE INDEX idx_practice_sessions_band ON practice_sessions(band_id);
CREATE INDEX idx_practice_sessions_status ON practice_sessions(status, started_at);
CREATE INDEX idx_practice_sessions_active ON practice_sessions(status) WHERE status = 'active';
CREATE INDEX idx_session_participants_session ON session_participants(session_id);
CREATE INDEX idx_session_participants_member ON session_participants(member_id);
CREATE INDEX idx_session_participants_active ON session_participants(is_active, joined_at);

-- Time-series tempo data indexes (applied to partitions)
CREATE INDEX idx_tempo_readings_session_time ON tempo_readings_2024_q4(session_id, recorded_at);
CREATE INDEX idx_tempo_readings_participant ON tempo_readings_2024_q4(participant_id, recorded_at);
CREATE INDEX idx_tempo_readings_bpm ON tempo_readings_2024_q4(bpm, recorded_at);

CREATE INDEX idx_tempo_readings_session_time_2025_q1 ON tempo_readings_2025_q1(session_id, recorded_at);
CREATE INDEX idx_tempo_readings_participant_2025_q1 ON tempo_readings_2025_q1(participant_id, recorded_at);
CREATE INDEX idx_tempo_readings_bpm_2025_q1 ON tempo_readings_2025_q1(bpm, recorded_at);

CREATE INDEX idx_tempo_readings_session_time_2025_q2 ON tempo_readings_2025_q2(session_id, recorded_at);
CREATE INDEX idx_tempo_readings_participant_2025_q2 ON tempo_readings_2025_q2(participant_id, recorded_at);
CREATE INDEX idx_tempo_readings_bpm_2025_q2 ON tempo_readings_2025_q2(bpm, recorded_at);

-- Consensus and analytics indexes
CREATE INDEX idx_tempo_consensus_session ON tempo_consensus(session_id, calculated_at);
CREATE INDEX idx_tempo_consensus_time ON tempo_consensus(calculated_at DESC);

CREATE INDEX idx_daily_analytics_date ON daily_practice_analytics(date DESC);
CREATE INDEX idx_daily_analytics_band_date ON daily_practice_analytics(band_id, date DESC);
CREATE INDEX idx_user_analytics_date ON user_practice_analytics(date DESC);
CREATE INDEX idx_user_analytics_user_date ON user_practice_analytics(user_id, date DESC);

-- WebSocket connection indexes
CREATE INDEX idx_websocket_connections_user ON websocket_connections(user_id, connected_at);
CREATE INDEX idx_websocket_connections_session ON websocket_connections(session_id, connected_at);
CREATE INDEX idx_websocket_connections_active ON websocket_connections(is_active, last_heartbeat);

-- Calibration indexes
CREATE INDEX idx_calibration_profiles_user ON calibration_profiles(user_id);
CREATE INDEX idx_calibration_profiles_default ON calibration_profiles(user_id, is_default);

-- =============================================
-- VIEWS FOR COMMON QUERIES
-- =============================================

-- Active practice sessions with real-time metrics
CREATE VIEW active_practice_sessions AS
SELECT 
    ps.*,
    COUNT(sp.id) as current_participants,
    AVG(sp.average_latency) as avg_network_latency,
    MAX(ps.started_at) OVER() as last_activity
FROM practice_sessions ps
LEFT JOIN session_participants sp ON ps.id = sp.session_id AND sp.is_active = true
WHERE ps.status = 'active'
GROUP BY ps.id;

-- Band member summary with recent activity
CREATE VIEW band_member_summary AS
SELECT 
    bm.*,
    u.username,
    u.display_name as user_display_name,
    u.last_active as user_last_active,
    COUNT(sp.id) as total_sessions,
    AVG(sp.sync_accuracy_score) as avg_sync_accuracy
FROM band_members bm
JOIN users u ON bm.user_id = u.id
LEFT JOIN session_participants sp ON bm.id = sp.member_id
WHERE bm.is_active = true
GROUP BY bm.id, u.id;

-- Recent tempo readings aggregated by minute for dashboard
CREATE VIEW recent_tempo_summary AS
SELECT 
    session_id,
    participant_id,
    DATE_TRUNC('minute', recorded_at) as minute,
    AVG(bpm) as avg_bpm,
    STDDEV(bpm) as bpm_variance,
    COUNT(*) as reading_count,
    AVG(confidence) as avg_confidence
FROM tempo_readings
WHERE recorded_at > NOW() - INTERVAL '1 hour'
GROUP BY session_id, participant_id, DATE_TRUNC('minute', recorded_at)
ORDER BY minute DESC;

-- =============================================
-- TRIGGERS FOR AUTOMATED MAINTENANCE
-- =============================================

-- Update band member count when members are added/removed
CREATE OR REPLACE FUNCTION update_band_member_count()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE bands SET member_count = member_count + 1 WHERE id = NEW.band_id;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        UPDATE bands SET member_count = member_count - 1 WHERE id = OLD.band_id;
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_band_member_count
    AFTER INSERT OR DELETE ON band_members
    FOR EACH ROW EXECUTE FUNCTION update_band_member_count();

-- Update user and band last activity timestamps
CREATE OR REPLACE FUNCTION update_last_activity()
RETURNS TRIGGER AS $$
BEGIN
    -- Update user last activity
    UPDATE users SET last_active = NOW() WHERE id = NEW.user_id;
    
    -- Update band last activity if this is part of a band session
    IF NEW.session_id IS NOT NULL THEN
        UPDATE bands SET last_activity = NOW() 
        FROM practice_sessions ps 
        WHERE bands.id = ps.band_id AND ps.id = NEW.session_id;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_user_activity
    AFTER INSERT ON tempo_readings
    FOR EACH ROW EXECUTE FUNCTION update_last_activity();

-- =============================================
-- FUNCTIONS FOR DATA AGGREGATION
-- =============================================

-- Function to calculate tempo consensus using weighted average
CREATE OR REPLACE FUNCTION calculate_tempo_consensus(
    p_session_id UUID,
    p_time_window INTERVAL DEFAULT '5 seconds'::INTERVAL
)
RETURNS TABLE(
    consensus_bpm DECIMAL(6,2),
    confidence DECIMAL(3,2),
    participant_count INTEGER
) AS $$
DECLARE
    v_cutoff_time TIMESTAMP WITH TIME ZONE;
BEGIN
    v_cutoff_time := NOW() - p_time_window;
    
    RETURN QUERY
    WITH weighted_readings AS (
        SELECT 
            tr.participant_id,
            tr.bpm,
            tr.confidence,
            sp.tempo_consistency_score as reliability,
            (tr.confidence * sp.tempo_consistency_score) as weight
        FROM tempo_readings tr
        JOIN session_participants sp ON tr.participant_id = sp.id
        WHERE tr.session_id = p_session_id
        AND tr.recorded_at > v_cutoff_time
        AND tr.confidence > 0.5  -- Only consider confident readings
    )
    SELECT 
        ROUND(SUM(wr.bpm * wr.weight) / NULLIF(SUM(wr.weight), 0), 2)::DECIMAL(6,2),
        ROUND(AVG(wr.confidence), 2)::DECIMAL(3,2),
        COUNT(DISTINCT wr.participant_id)::INTEGER
    FROM weighted_readings wr;
END;
$$ LANGUAGE plpgsql;

-- Function for cleanup of old data based on retention policies
CREATE OR REPLACE FUNCTION cleanup_old_data()
RETURNS INTEGER AS $$
DECLARE
    policy RECORD;
    deleted_count INTEGER := 0;
    table_deleted INTEGER;
BEGIN
    FOR policy IN 
        SELECT table_name, retention_days 
        FROM data_retention_policies 
        WHERE cleanup_enabled = true
    LOOP
        EXECUTE format(
            'DELETE FROM %I WHERE created_at < NOW() - INTERVAL ''%s days''',
            policy.table_name,
            policy.retention_days
        );
        
        GET DIAGNOSTICS table_deleted = ROW_COUNT;
        deleted_count := deleted_count + table_deleted;
        
        -- Update last cleanup timestamp
        UPDATE data_retention_policies 
        SET last_cleanup = NOW() 
        WHERE table_name = policy.table_name;
    END LOOP;
    
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- =============================================
-- PERMISSIONS AND SECURITY
-- =============================================

-- Create application user roles
CREATE ROLE bpm_app_read;
CREATE ROLE bpm_app_write;
CREATE ROLE bpm_app_admin;

-- Grant read permissions
GRANT SELECT ON ALL TABLES IN SCHEMA public TO bpm_app_read;
GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO bpm_app_read;

-- Grant write permissions (includes read)
GRANT bmp_app_read TO bpm_app_write;
GRANT INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO bpm_app_write;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO bpm_app_write;

-- Grant admin permissions (includes write)
GRANT bpm_app_write TO bpm_app_admin;
GRANT CREATE, DROP, ALTER ON SCHEMA public TO bpm_app_admin;

-- Enable Row Level Security for multi-tenant data isolation
ALTER TABLE bands ENABLE ROW LEVEL SECURITY;
ALTER TABLE band_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE practice_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE tempo_readings ENABLE ROW LEVEL SECURITY;

-- Create policies for data access control (examples)
CREATE POLICY band_member_access ON band_members
    FOR ALL
    USING (user_id = current_setting('app.user_id')::UUID);

CREATE POLICY band_data_access ON bands
    FOR ALL
    USING (
        owner_id = current_setting('app.user_id')::UUID OR
        EXISTS (
            SELECT 1 FROM band_members bm 
            WHERE bm.band_id = bands.id 
            AND bm.user_id = current_setting('app.user_id')::UUID
            AND bm.is_active = true
        )
    );

-- Comments for documentation
COMMENT ON TABLE users IS 'Core user accounts with preferences and analytics';
COMMENT ON TABLE bands IS 'Musical groups/bands with member management';
COMMENT ON TABLE practice_sessions IS 'Real-time practice sessions with sync data';
COMMENT ON TABLE tempo_readings IS 'Time-series tempo data partitioned by time for performance';
COMMENT ON TABLE calibration_profiles IS 'User audio calibration settings for optimal beat detection';
COMMENT ON FUNCTION calculate_tempo_consensus IS 'Calculates weighted consensus BPM from recent readings';

-- Final database statistics and optimization
ANALYZE;