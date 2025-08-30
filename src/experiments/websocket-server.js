#!/usr/bin/env node

/**
 * WebSocket Server for Band Sync Scaling Test
 * 
 * Features:
 * - Room-based session management
 * - Heartbeat mechanism for latency monitoring
 * - Connection stability tracking
 * - Performance metrics collection
 * - Memory and CPU usage monitoring
 * - Device state synchronization
 */

const WebSocket = require('ws');
const http = require('http');
const fs = require('fs');
const path = require('path');

class BandSyncWebSocketServer {
    constructor(port = 8080) {
        this.port = port;
        this.server = http.createServer();
        this.wss = new WebSocket.Server({ server: this.server });
        
        // Room management
        this.rooms = new Map(); // roomId -> Set of connections
        this.connections = new Map(); // websocket -> connection info
        
        // Performance tracking
        this.metrics = {
            connections: {
                total: 0,
                active: 0,
                peak: 0
            },
            messages: {
                sent: 0,
                received: 0,
                broadcast: 0
            },
            latency: {
                heartbeat: [],
                message: []
            },
            memory: [],
            cpu: []
        };
        
        // Heartbeat configuration
        this.heartbeatInterval = 5000; // 5 seconds
        this.connectionTimeout = 15000; // 15 seconds
        
        this.setupServer();
        this.startMetricsCollection();
    }
    
    setupServer() {
        this.wss.on('connection', (ws, req) => {
            this.handleConnection(ws, req);
        });
        
        this.wss.on('error', (error) => {
            console.error('WebSocket Server Error:', error);
        });
        
        // Cleanup disconnected connections periodically
        setInterval(() => {
            this.cleanupConnections();
        }, 30000);
    }
    
    handleConnection(ws, req) {
        const connectionId = this.generateConnectionId();
        const userAgent = req.headers['user-agent'] || 'unknown';
        const ip = req.socket.remoteAddress;
        
        const connectionInfo = {
            id: connectionId,
            ws: ws,
            roomId: null,
            deviceId: null,
            userId: null,
            connectedAt: Date.now(),
            lastHeartbeat: Date.now(),
            latencyHistory: [],
            messageCount: 0,
            userAgent: userAgent,
            ip: ip,
            isAlive: true
        };
        
        this.connections.set(ws, connectionInfo);
        this.metrics.connections.total++;
        this.metrics.connections.active++;
        this.updatePeakConnections();
        
        console.log(`[${new Date().toISOString()}] New connection: ${connectionId} from ${ip}`);
        
        // Setup message handling
        ws.on('message', (message) => {
            this.handleMessage(ws, message);
        });
        
        // Setup disconnection handling
        ws.on('close', (code, reason) => {
            this.handleDisconnection(ws, code, reason);
        });
        
        ws.on('error', (error) => {
            console.error(`Connection ${connectionId} error:`, error);
        });
        
        // Setup heartbeat
        ws.on('pong', () => {
            const info = this.connections.get(ws);
            if (info) {
                info.isAlive = true;
                const latency = Date.now() - info.lastHeartbeat;
                info.latencyHistory.push(latency);
                this.metrics.latency.heartbeat.push(latency);
                
                // Keep only last 100 measurements
                if (info.latencyHistory.length > 100) {
                    info.latencyHistory = info.latencyHistory.slice(-100);
                }
            }
        });
        
        // Start heartbeat for this connection
        this.startHeartbeat(ws);
        
        // Send connection acknowledgment
        this.sendMessage(ws, {
            type: 'connection_ack',
            connectionId: connectionId,
            timestamp: Date.now()
        });
    }
    
    handleMessage(ws, message) {
        try {
            const data = JSON.parse(message);
            const connectionInfo = this.connections.get(ws);
            
            if (!connectionInfo) {
                console.warn('Message from unknown connection');
                return;
            }
            
            connectionInfo.messageCount++;
            this.metrics.messages.received++;
            
            switch (data.type) {
                case 'join_room':
                    this.handleJoinRoom(ws, data);
                    break;
                    
                case 'leave_room':
                    this.handleLeaveRoom(ws, data);
                    break;
                    
                case 'tempo_sync':
                    this.handleTempoSync(ws, data);
                    break;
                    
                case 'beat_sync':
                    this.handleBeatSync(ws, data);
                    break;
                    
                case 'device_state':
                    this.handleDeviceState(ws, data);
                    break;
                    
                case 'ping':
                    this.handlePing(ws, data);
                    break;
                    
                case 'get_metrics':
                    this.handleGetMetrics(ws);
                    break;
                    
                default:
                    console.warn(`Unknown message type: ${data.type}`);
            }
            
        } catch (error) {
            console.error('Error parsing message:', error);
            this.sendMessage(ws, {
                type: 'error',
                message: 'Invalid JSON message'
            });
        }
    }
    
    handleJoinRoom(ws, data) {
        const { roomId, deviceId, userId } = data;
        const connectionInfo = this.connections.get(ws);
        
        if (!connectionInfo) return;
        
        // Leave current room if any
        if (connectionInfo.roomId) {
            this.leaveRoom(ws, connectionInfo.roomId);
        }
        
        // Join new room
        if (!this.rooms.has(roomId)) {
            this.rooms.set(roomId, new Set());
        }
        
        this.rooms.get(roomId).add(ws);
        connectionInfo.roomId = roomId;
        connectionInfo.deviceId = deviceId;
        connectionInfo.userId = userId;
        
        const roomSize = this.rooms.get(roomId).size;
        
        console.log(`Connection ${connectionInfo.id} joined room ${roomId} (${roomSize} devices)`);
        
        // Notify room members
        this.broadcastToRoom(roomId, {
            type: 'device_joined',
            roomId: roomId,
            deviceId: deviceId,
            userId: userId,
            roomSize: roomSize,
            timestamp: Date.now()
        }, ws);
        
        // Send room state to new member
        this.sendMessage(ws, {
            type: 'room_joined',
            roomId: roomId,
            deviceId: deviceId,
            roomSize: roomSize,
            timestamp: Date.now()
        });
    }
    
    handleLeaveRoom(ws, data) {
        const connectionInfo = this.connections.get(ws);
        if (!connectionInfo || !connectionInfo.roomId) return;
        
        this.leaveRoom(ws, connectionInfo.roomId);
    }
    
    leaveRoom(ws, roomId) {
        const connectionInfo = this.connections.get(ws);
        if (!connectionInfo) return;
        
        const room = this.rooms.get(roomId);
        if (room) {
            room.delete(ws);
            
            // Notify remaining room members
            this.broadcastToRoom(roomId, {
                type: 'device_left',
                roomId: roomId,
                deviceId: connectionInfo.deviceId,
                userId: connectionInfo.userId,
                roomSize: room.size,
                timestamp: Date.now()
            });
            
            // Clean up empty rooms
            if (room.size === 0) {
                this.rooms.delete(roomId);
                console.log(`Room ${roomId} deleted (empty)`);
            }
        }
        
        connectionInfo.roomId = null;
        connectionInfo.deviceId = null;
        connectionInfo.userId = null;
    }
    
    handleTempoSync(ws, data) {
        const connectionInfo = this.connections.get(ws);
        if (!connectionInfo || !connectionInfo.roomId) return;
        
        const message = {
            type: 'tempo_sync',
            bpm: data.bpm,
            deviceId: connectionInfo.deviceId,
            userId: connectionInfo.userId,
            timestamp: Date.now(),
            serverTimestamp: Date.now()
        };
        
        this.broadcastToRoom(connectionInfo.roomId, message, ws);
        this.metrics.messages.broadcast++;
    }
    
    handleBeatSync(ws, data) {
        const connectionInfo = this.connections.get(ws);
        if (!connectionInfo || !connectionInfo.roomId) return;
        
        const message = {
            type: 'beat_sync',
            beatNumber: data.beatNumber,
            timestamp: data.timestamp,
            deviceId: connectionInfo.deviceId,
            userId: connectionInfo.userId,
            serverTimestamp: Date.now()
        };
        
        this.broadcastToRoom(connectionInfo.roomId, message, ws);
        this.metrics.messages.broadcast++;
    }
    
    handleDeviceState(ws, data) {
        const connectionInfo = this.connections.get(ws);
        if (!connectionInfo || !connectionInfo.roomId) return;
        
        const message = {
            type: 'device_state',
            state: data.state,
            deviceId: connectionInfo.deviceId,
            userId: connectionInfo.userId,
            timestamp: Date.now()
        };
        
        this.broadcastToRoom(connectionInfo.roomId, message, ws);
        this.metrics.messages.broadcast++;
    }
    
    handlePing(ws, data) {
        const connectionInfo = this.connections.get(ws);
        if (!connectionInfo) return;
        
        const latency = Date.now() - data.timestamp;
        this.metrics.latency.message.push(latency);
        
        this.sendMessage(ws, {
            type: 'pong',
            clientTimestamp: data.timestamp,
            serverTimestamp: Date.now(),
            latency: latency
        });
    }
    
    handleGetMetrics(ws) {
        const metrics = this.getMetricsSummary();
        this.sendMessage(ws, {
            type: 'metrics_response',
            metrics: metrics,
            timestamp: Date.now()
        });
    }
    
    broadcastToRoom(roomId, message, excludeWs = null) {
        const room = this.rooms.get(roomId);
        if (!room) return;
        
        const messageStr = JSON.stringify(message);
        let sentCount = 0;
        
        room.forEach(ws => {
            if (ws !== excludeWs && ws.readyState === WebSocket.OPEN) {
                ws.send(messageStr);
                sentCount++;
            }
        });
        
        this.metrics.messages.sent += sentCount;
        return sentCount;
    }
    
    sendMessage(ws, message) {
        if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify(message));
            this.metrics.messages.sent++;
            return true;
        }
        return false;
    }
    
    handleDisconnection(ws, code, reason) {
        const connectionInfo = this.connections.get(ws);
        
        if (connectionInfo) {
            console.log(`[${new Date().toISOString()}] Disconnection: ${connectionInfo.id} (code: ${code})`);
            
            // Leave room if in one
            if (connectionInfo.roomId) {
                this.leaveRoom(ws, connectionInfo.roomId);
            }
            
            this.connections.delete(ws);
            this.metrics.connections.active--;
        }
    }
    
    startHeartbeat(ws) {
        const heartbeatTimer = setInterval(() => {
            const connectionInfo = this.connections.get(ws);
            
            if (!connectionInfo) {
                clearInterval(heartbeatTimer);
                return;
            }
            
            if (!connectionInfo.isAlive) {
                console.log(`Connection ${connectionInfo.id} timeout - terminating`);
                ws.terminate();
                clearInterval(heartbeatTimer);
                return;
            }
            
            connectionInfo.isAlive = false;
            connectionInfo.lastHeartbeat = Date.now();
            ws.ping();
            
        }, this.heartbeatInterval);
        
        // Store timer reference for cleanup
        const connectionInfo = this.connections.get(ws);
        if (connectionInfo) {
            connectionInfo.heartbeatTimer = heartbeatTimer;
        }
    }
    
    cleanupConnections() {
        const now = Date.now();
        let cleanedUp = 0;
        
        this.connections.forEach((info, ws) => {
            const timeSinceLastHeartbeat = now - info.lastHeartbeat;
            
            if (timeSinceLastHeartbeat > this.connectionTimeout) {
                console.log(`Cleaning up stale connection: ${info.id}`);
                ws.terminate();
                cleanedUp++;
            }
        });
        
        if (cleanedUp > 0) {
            console.log(`Cleaned up ${cleanedUp} stale connections`);
        }
    }
    
    startMetricsCollection() {
        setInterval(() => {
            this.collectSystemMetrics();
        }, 1000);
    }
    
    collectSystemMetrics() {
        const used = process.memoryUsage();
        const memoryMB = Math.round(used.heapUsed / 1024 / 1024);
        
        this.metrics.memory.push({
            timestamp: Date.now(),
            heapUsed: memoryMB,
            heapTotal: Math.round(used.heapTotal / 1024 / 1024),
            external: Math.round(used.external / 1024 / 1024)
        });
        
        // Keep only last 300 entries (5 minutes at 1 second intervals)
        if (this.metrics.memory.length > 300) {
            this.metrics.memory = this.metrics.memory.slice(-300);
        }
        
        // Keep latency arrays manageable
        if (this.metrics.latency.heartbeat.length > 1000) {
            this.metrics.latency.heartbeat = this.metrics.latency.heartbeat.slice(-1000);
        }
        if (this.metrics.latency.message.length > 1000) {
            this.metrics.latency.message = this.metrics.latency.message.slice(-1000);
        }
    }
    
    updatePeakConnections() {
        if (this.metrics.connections.active > this.metrics.connections.peak) {
            this.metrics.connections.peak = this.metrics.connections.active;
        }
    }
    
    getMetricsSummary() {
        const heartbeatLatencies = this.metrics.latency.heartbeat;
        const messageLatencies = this.metrics.latency.message;
        
        return {
            connections: {
                ...this.metrics.connections,
                rooms: this.rooms.size
            },
            messages: {...this.metrics.messages},
            latency: {
                heartbeat: this.calculateLatencyStats(heartbeatLatencies),
                message: this.calculateLatencyStats(messageLatencies)
            },
            memory: {
                current: this.metrics.memory[this.metrics.memory.length - 1] || {},
                average: this.calculateAverageMemory()
            },
            rooms: Array.from(this.rooms.entries()).map(([roomId, connections]) => ({
                roomId,
                deviceCount: connections.size
            }))
        };
    }
    
    calculateLatencyStats(latencies) {
        if (latencies.length === 0) {
            return { avg: 0, min: 0, max: 0, p50: 0, p95: 0, p99: 0, count: 0 };
        }
        
        const sorted = [...latencies].sort((a, b) => a - b);
        const count = sorted.length;
        const sum = sorted.reduce((a, b) => a + b, 0);
        
        return {
            avg: Math.round(sum / count),
            min: sorted[0],
            max: sorted[count - 1],
            p50: sorted[Math.floor(count * 0.5)],
            p95: sorted[Math.floor(count * 0.95)],
            p99: sorted[Math.floor(count * 0.99)],
            count: count
        };
    }
    
    calculateAverageMemory() {
        if (this.metrics.memory.length === 0) return 0;
        
        const sum = this.metrics.memory.reduce((total, entry) => total + entry.heapUsed, 0);
        return Math.round(sum / this.metrics.memory.length);
    }
    
    generateConnectionId() {
        return `conn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }
    
    start() {
        this.server.listen(this.port, () => {
            console.log(`[${new Date().toISOString()}] WebSocket server started on port ${this.port}`);
            console.log(`Heartbeat interval: ${this.heartbeatInterval}ms`);
            console.log(`Connection timeout: ${this.connectionTimeout}ms`);
        });
    }
    
    stop() {
        console.log('Shutting down WebSocket server...');
        
        // Close all connections
        this.connections.forEach((info, ws) => {
            if (info.heartbeatTimer) {
                clearInterval(info.heartbeatTimer);
            }
            ws.close(1001, 'Server shutdown');
        });
        
        // Close server
        this.wss.close(() => {
            this.server.close(() => {
                console.log('WebSocket server shut down');
            });
        });
    }
}

// CLI usage
if (require.main === module) {
    const port = parseInt(process.argv[2]) || 8080;
    const server = new BandSyncWebSocketServer(port);
    
    // Graceful shutdown
    process.on('SIGINT', () => {
        console.log('\nReceived SIGINT, shutting down gracefully...');
        server.stop();
        process.exit(0);
    });
    
    process.on('SIGTERM', () => {
        console.log('\nReceived SIGTERM, shutting down gracefully...');
        server.stop();
        process.exit(0);
    });
    
    server.start();
}

module.exports = BandSyncWebSocketServer;