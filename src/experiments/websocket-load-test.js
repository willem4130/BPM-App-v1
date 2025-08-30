#!/usr/bin/env node

/**
 * WebSocket Load Testing Client for Band Sync Scaling Test
 * 
 * Simulates multiple band sessions with multiple devices each
 * Tests 10 concurrent sessions with 4 devices each (40 connections)
 * 
 * Features:
 * - Concurrent session simulation
 * - Device behavior simulation (tempo sync, beat sync, reconnection)
 * - Network resilience testing (disconnect/reconnect cycles)
 * - Performance metrics collection
 * - Real-time monitoring and reporting
 */

const WebSocket = require('ws');
const EventEmitter = require('events');
const fs = require('fs').promises;
const path = require('path');

class DeviceSimulator extends EventEmitter {
    constructor(sessionId, deviceId, userId, serverUrl) {
        super();
        
        this.sessionId = sessionId;
        this.deviceId = deviceId;
        this.userId = userId;
        this.serverUrl = serverUrl;
        
        this.ws = null;
        this.isConnected = false;
        this.connectionId = null;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 5;
        this.reconnectDelay = 1000;
        
        // Performance tracking
        this.metrics = {
            connectTime: 0,
            disconnectCount: 0,
            reconnectCount: 0,
            messagesReceived: 0,
            messagesSent: 0,
            latencyMeasurements: [],
            errors: []
        };
        
        // Simulation state
        this.currentBPM = 120 + Math.random() * 60; // Random BPM between 120-180
        this.beatCounter = 0;
        this.isPlaying = false;
        
        // Timers
        this.heartbeatTimer = null;
        this.tempoSyncTimer = null;
        this.beatSyncTimer = null;
        this.networkTestTimer = null;
    }
    
    async connect() {
        return new Promise((resolve, reject) => {
            const startTime = Date.now();
            
            try {
                this.ws = new WebSocket(this.serverUrl);
                
                this.ws.on('open', () => {
                    this.isConnected = true;
                    this.reconnectAttempts = 0;
                    this.metrics.connectTime = Date.now() - startTime;
                    
                    console.log(`Device ${this.deviceId} connected to session ${this.sessionId}`);
                    
                    // Join room immediately
                    this.send({
                        type: 'join_room',
                        roomId: this.sessionId,
                        deviceId: this.deviceId,
                        userId: this.userId
                    });
                    
                    this.startSimulation();
                    resolve();
                });
                
                this.ws.on('message', (data) => {
                    this.handleMessage(data);
                });
                
                this.ws.on('close', (code, reason) => {
                    this.handleDisconnect(code, reason);
                });
                
                this.ws.on('error', (error) => {
                    this.metrics.errors.push({
                        timestamp: Date.now(),
                        error: error.message,
                        type: 'websocket_error'
                    });
                    
                    if (!this.isConnected) {
                        reject(error);
                    }
                });
                
            } catch (error) {
                reject(error);
            }
        });
    }
    
    handleMessage(data) {
        try {
            const message = JSON.parse(data);
            this.metrics.messagesReceived++;
            
            switch (message.type) {
                case 'connection_ack':
                    this.connectionId = message.connectionId;
                    break;
                    
                case 'room_joined':
                    console.log(`Device ${this.deviceId} joined room with ${message.roomSize} devices`);
                    this.emit('roomJoined', message.roomSize);
                    break;
                    
                case 'device_joined':
                    if (message.deviceId !== this.deviceId) {
                        console.log(`Device ${message.deviceId} joined session ${this.sessionId}`);
                    }
                    break;
                    
                case 'tempo_sync':
                    if (message.deviceId !== this.deviceId) {
                        this.handleTempoSync(message);
                    }
                    break;
                    
                case 'beat_sync':
                    if (message.deviceId !== this.deviceId) {
                        this.handleBeatSync(message);
                    }
                    break;
                    
                case 'pong':
                    const latency = Date.now() - message.clientTimestamp;
                    this.metrics.latencyMeasurements.push(latency);
                    break;
                    
                case 'metrics_response':
                    this.emit('metricsReceived', message.metrics);
                    break;
            }
            
        } catch (error) {
            this.metrics.errors.push({
                timestamp: Date.now(),
                error: error.message,
                type: 'message_parse_error'
            });
        }
    }
    
    handleTempoSync(message) {
        // Simulate tempo adjustment with some probability
        if (Math.random() < 0.3) { // 30% chance to adjust tempo
            this.currentBPM = message.bpm + (Math.random() - 0.5) * 5; // ±2.5 BPM variation
        }
    }
    
    handleBeatSync(message) {
        // Simulate beat synchronization
        const timeDiff = message.serverTimestamp - message.timestamp;
        if (Math.abs(timeDiff) > 50) { // If more than 50ms off
            // Adjust beat timing slightly
            this.beatCounter = message.beatNumber;
        }
    }
    
    handleDisconnect(code, reason) {
        this.isConnected = false;
        this.metrics.disconnectCount++;
        this.stopTimers();
        
        console.log(`Device ${this.deviceId} disconnected (code: ${code})`);
        
        // Attempt reconnection if not intentional disconnect
        if (code !== 1000 && this.reconnectAttempts < this.maxReconnectAttempts) {
            setTimeout(() => {
                this.attemptReconnect();
            }, this.reconnectDelay * Math.pow(2, this.reconnectAttempts));
        }
        
        this.emit('disconnected', code, reason);
    }
    
    async attemptReconnect() {
        this.reconnectAttempts++;
        this.metrics.reconnectCount++;
        
        console.log(`Device ${this.deviceId} attempting reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts})`);
        
        try {
            await this.connect();
            console.log(`Device ${this.deviceId} successfully reconnected`);
            this.emit('reconnected');
        } catch (error) {
            console.error(`Device ${this.deviceId} reconnect failed:`, error.message);
            
            if (this.reconnectAttempts < this.maxReconnectAttempts) {
                setTimeout(() => {
                    this.attemptReconnect();
                }, this.reconnectDelay * Math.pow(2, this.reconnectAttempts));
            } else {
                this.emit('reconnectFailed');
            }
        }
    }
    
    startSimulation() {
        // Start heartbeat/ping testing
        this.heartbeatTimer = setInterval(() => {
            this.send({
                type: 'ping',
                timestamp: Date.now()
            });
        }, 5000);
        
        // Start tempo sync simulation (every 10-30 seconds)
        this.tempoSyncTimer = setInterval(() => {
            // Random tempo changes
            if (Math.random() < 0.2) { // 20% chance
                this.currentBPM += (Math.random() - 0.5) * 10; // ±5 BPM
                this.currentBPM = Math.max(60, Math.min(200, this.currentBPM)); // Clamp to reasonable range
                
                this.send({
                    type: 'tempo_sync',
                    bpm: Math.round(this.currentBPM)
                });
            }
        }, 10000 + Math.random() * 20000);
        
        // Start beat sync simulation
        this.beatSyncTimer = setInterval(() => {
            if (this.isPlaying) {
                this.beatCounter++;
                
                // Send beat sync occasionally
                if (this.beatCounter % 4 === 1) { // Every 4 beats
                    this.send({
                        type: 'beat_sync',
                        beatNumber: this.beatCounter,
                        timestamp: Date.now()
                    });
                }
            }
        }, (60 / this.currentBPM) * 1000); // Beat interval based on BPM
        
        // Random play/pause
        setTimeout(() => {
            this.isPlaying = true;
            this.send({
                type: 'device_state',
                state: 'playing'
            });
        }, Math.random() * 5000);
        
        // Simulate network instability (random disconnects for testing resilience)
        if (Math.random() < 0.1) { // 10% of devices will have network issues
            this.networkTestTimer = setTimeout(() => {
                this.simulateNetworkDisconnect();
            }, 30000 + Math.random() * 60000); // Between 30-90 seconds
        }
    }
    
    simulateNetworkDisconnect() {
        console.log(`Device ${this.deviceId} simulating network disconnect`);
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.close(1000, 'Network simulation');
        }
        
        // Reconnect after 5-15 seconds
        setTimeout(() => {
            if (this.reconnectAttempts < this.maxReconnectAttempts) {
                this.attemptReconnect();
            }
        }, 5000 + Math.random() * 10000);
    }
    
    send(message) {
        if (this.isConnected && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(message));
            this.metrics.messagesSent++;
            return true;
        }
        return false;
    }
    
    stopTimers() {
        if (this.heartbeatTimer) {
            clearInterval(this.heartbeatTimer);
            this.heartbeatTimer = null;
        }
        if (this.tempoSyncTimer) {
            clearInterval(this.tempoSyncTimer);
            this.tempoSyncTimer = null;
        }
        if (this.beatSyncTimer) {
            clearInterval(this.beatSyncTimer);
            this.beatSyncTimer = null;
        }
        if (this.networkTestTimer) {
            clearTimeout(this.networkTestTimer);
            this.networkTestTimer = null;
        }
    }
    
    disconnect() {
        this.stopTimers();
        if (this.ws && this.isConnected) {
            this.ws.close(1000, 'Normal closure');
        }
    }
    
    getMetrics() {
        return {
            ...this.metrics,
            latencyStats: this.calculateLatencyStats(),
            connectionStats: {
                isConnected: this.isConnected,
                connectionId: this.connectionId,
                reconnectAttempts: this.reconnectAttempts
            }
        };
    }
    
    calculateLatencyStats() {
        const latencies = this.metrics.latencyMeasurements;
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
}

class LoadTester extends EventEmitter {
    constructor(serverUrl = 'ws://localhost:8080') {
        super();
        
        this.serverUrl = serverUrl;
        this.sessions = new Map();
        this.devices = [];
        this.isRunning = false;
        
        // Test configuration
        this.config = {
            sessionCount: 10,
            devicesPerSession: 4,
            testDuration: 5 * 60 * 1000, // 5 minutes
            reportInterval: 30 * 1000 // 30 seconds
        };
        
        // Metrics
        this.testStartTime = 0;
        this.reportTimer = null;
        this.finalReport = null;
    }
    
    async startLoadTest() {
        console.log('Starting WebSocket Load Test...');
        console.log(`Target: ${this.serverUrl}`);
        console.log(`Configuration: ${this.config.sessionCount} sessions × ${this.config.devicesPerSession} devices = ${this.config.sessionCount * this.config.devicesPerSession} total connections`);
        console.log(`Test duration: ${this.config.testDuration / 1000}s`);
        console.log('');
        
        this.testStartTime = Date.now();
        this.isRunning = true;
        
        // Create and connect all devices
        await this.createDevices();
        await this.connectAllDevices();
        
        // Start periodic reporting
        this.startReporting();
        
        // Run test for specified duration
        setTimeout(() => {
            this.stopLoadTest();
        }, this.config.testDuration);
        
        return new Promise((resolve) => {
            this.on('testComplete', (report) => {
                resolve(report);
            });
        });
    }
    
    async createDevices() {
        console.log('Creating device simulators...');
        
        for (let sessionId = 1; sessionId <= this.config.sessionCount; sessionId++) {
            const sessionName = `session_${sessionId}`;
            this.sessions.set(sessionName, []);
            
            for (let deviceNum = 1; deviceNum <= this.config.devicesPerSession; deviceNum++) {
                const deviceId = `device_${sessionId}_${deviceNum}`;
                const userId = `user_${sessionId}_${deviceNum}`;
                
                const device = new DeviceSimulator(sessionName, deviceId, userId, this.serverUrl);
                
                // Track device events
                device.on('disconnected', () => {
                    console.log(`⚠️  Device ${deviceId} disconnected`);
                });
                
                device.on('reconnected', () => {
                    console.log(`✅ Device ${deviceId} reconnected`);
                });
                
                device.on('reconnectFailed', () => {
                    console.log(`❌ Device ${deviceId} failed to reconnect`);
                });
                
                this.devices.push(device);
                this.sessions.get(sessionName).push(device);
            }
        }
        
        console.log(`Created ${this.devices.length} device simulators`);
    }
    
    async connectAllDevices() {
        console.log('Connecting all devices...');
        
        const connectionPromises = this.devices.map(async (device, index) => {
            // Stagger connections to avoid overwhelming the server
            await new Promise(resolve => setTimeout(resolve, index * 100));
            
            try {
                await device.connect();
                return { success: true, device: device.deviceId };
            } catch (error) {
                console.error(`Failed to connect device ${device.deviceId}:`, error.message);
                return { success: false, device: device.deviceId, error: error.message };
            }
        });
        
        const results = await Promise.allSettled(connectionPromises);
        const successful = results.filter(r => r.status === 'fulfilled' && r.value.success).length;
        const failed = results.length - successful;
        
        console.log(`✅ Connected: ${successful}/${this.devices.length} devices`);
        if (failed > 0) {
            console.log(`❌ Failed: ${failed} devices`);
        }
        console.log('');
    }
    
    startReporting() {
        this.reportTimer = setInterval(() => {
            this.generateProgressReport();
        }, this.config.reportInterval);
        
        // Generate initial report
        setTimeout(() => {
            this.generateProgressReport();
        }, 5000);
    }
    
    generateProgressReport() {
        const elapsed = Date.now() - this.testStartTime;
        const remaining = Math.max(0, this.config.testDuration - elapsed);
        
        const connectedDevices = this.devices.filter(d => d.isConnected).length;
        const totalMessages = this.devices.reduce((sum, d) => sum + d.metrics.messagesSent + d.metrics.messagesReceived, 0);
        const totalErrors = this.devices.reduce((sum, d) => sum + d.metrics.errors.length, 0);
        const reconnects = this.devices.reduce((sum, d) => sum + d.metrics.reconnectCount, 0);
        
        // Calculate latency statistics
        const allLatencies = this.devices.reduce((all, d) => all.concat(d.metrics.latencyMeasurements), []);
        const latencyStats = this.calculateLatencyStats(allLatencies);
        
        console.log(`\n📊 PROGRESS REPORT - ${Math.round(elapsed / 1000)}s elapsed, ${Math.round(remaining / 1000)}s remaining`);
        console.log(`🔗 Connections: ${connectedDevices}/${this.devices.length} active`);
        console.log(`📨 Messages: ${totalMessages} total`);
        console.log(`⚡ Latency: ${latencyStats.avg}ms avg, ${latencyStats.p95}ms p95, ${latencyStats.p99}ms p99`);
        console.log(`🔄 Reconnects: ${reconnects}`);
        console.log(`❌ Errors: ${totalErrors}`);
        console.log(`📈 Sessions: ${this.sessions.size} rooms active`);
        
        this.emit('progressReport', {
            elapsed,
            remaining,
            connectedDevices,
            totalMessages,
            latencyStats,
            reconnects,
            errors: totalErrors
        });
    }
    
    async stopLoadTest() {
        console.log('\n🛑 Stopping load test...');
        this.isRunning = false;
        
        if (this.reportTimer) {
            clearInterval(this.reportTimer);
        }
        
        // Generate final report
        await this.generateFinalReport();
        
        // Disconnect all devices
        console.log('Disconnecting all devices...');
        this.devices.forEach(device => {
            device.disconnect();
        });
        
        console.log('✅ Load test completed');
        this.emit('testComplete', this.finalReport);
    }
    
    async generateFinalReport() {
        const totalDuration = Date.now() - this.testStartTime;
        
        // Collect metrics from all devices
        const deviceMetrics = this.devices.map(device => ({
            deviceId: device.deviceId,
            sessionId: device.sessionId,
            metrics: device.getMetrics()
        }));
        
        // Aggregate metrics
        const totalConnections = this.devices.length;
        const successfulConnections = deviceMetrics.filter(d => d.metrics.connectionStats.isConnected || d.metrics.messagesReceived > 0).length;
        const totalMessages = deviceMetrics.reduce((sum, d) => sum + d.metrics.messagesSent + d.metrics.messagesReceived, 0);
        const totalErrors = deviceMetrics.reduce((sum, d) => sum + d.metrics.errors.length, 0);
        const totalReconnects = deviceMetrics.reduce((sum, d) => sum + d.metrics.reconnectCount, 0);
        
        // Latency analysis
        const allLatencies = deviceMetrics.reduce((all, d) => all.concat(d.metrics.latencyMeasurements), []);
        const latencyStats = this.calculateLatencyStats(allLatencies);
        
        // Connection stability
        const connectionSuccess = (successfulConnections / totalConnections) * 100;
        const avgReconnectsPerDevice = totalReconnects / totalConnections;
        
        // Performance metrics
        const messagesPerSecond = totalMessages / (totalDuration / 1000);
        
        this.finalReport = {
            testConfig: this.config,
            duration: totalDuration,
            connections: {
                total: totalConnections,
                successful: successfulConnections,
                successRate: connectionSuccess,
                avgReconnectsPerDevice: avgReconnectsPerDevice
            },
            messages: {
                total: totalMessages,
                messagesPerSecond: Math.round(messagesPerSecond)
            },
            latency: latencyStats,
            errors: {
                total: totalErrors,
                errorRate: (totalErrors / totalMessages) * 100
            },
            sessions: {
                total: this.sessions.size,
                avgDevicesPerSession: totalConnections / this.sessions.size
            },
            deviceMetrics: deviceMetrics
        };
        
        // Display final report
        console.log('\n📋 FINAL LOAD TEST REPORT');
        console.log('═'.repeat(50));
        console.log(`⏱️  Duration: ${Math.round(totalDuration / 1000)}s`);
        console.log(`🔗 Connections: ${successfulConnections}/${totalConnections} (${connectionSuccess.toFixed(1)}% success)`);
        console.log(`📨 Messages: ${totalMessages} total (${messagesPerSecond.toFixed(1)}/sec)`);
        console.log(`⚡ Latency: ${latencyStats.avg}ms avg, ${latencyStats.p99}ms p99`);
        console.log(`🔄 Reconnects: ${totalReconnects} total (${avgReconnectsPerDevice.toFixed(1)} per device)`);
        console.log(`❌ Errors: ${totalErrors} (${((totalErrors / totalMessages) * 100).toFixed(2)}% error rate)`);
        console.log(`📈 Sessions: ${this.sessions.size} concurrent rooms`);
        
        // Save detailed report
        await this.saveReport();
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
    
    async saveReport() {
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const filename = `websocket-load-test-${timestamp}.json`;
        const filepath = path.join(process.cwd(), 'src', 'experiments', filename);
        
        try {
            await fs.writeFile(filepath, JSON.stringify(this.finalReport, null, 2));
            console.log(`\n💾 Detailed report saved to: ${filename}`);
        } catch (error) {
            console.error('Failed to save report:', error.message);
        }
    }
}

// CLI Usage
async function main() {
    const args = process.argv.slice(2);
    const serverUrl = args[0] || 'ws://localhost:8080';
    const sessionCount = parseInt(args[1]) || 10;
    const devicesPerSession = parseInt(args[2]) || 4;
    const durationMinutes = parseInt(args[3]) || 5;
    
    console.log('WebSocket Load Tester');
    console.log('====================');
    
    const loadTester = new LoadTester(serverUrl);
    loadTester.config.sessionCount = sessionCount;
    loadTester.config.devicesPerSession = devicesPerSession;
    loadTester.config.testDuration = durationMinutes * 60 * 1000;
    
    // Handle graceful shutdown
    process.on('SIGINT', () => {
        console.log('\n⏹️  Received SIGINT, stopping load test...');
        loadTester.stopLoadTest();
    });
    
    try {
        const report = await loadTester.startLoadTest();
        
        // Exit with appropriate code based on results
        const successRate = report.connections.successRate;
        const errorRate = report.errors.errorRate;
        
        if (successRate >= 95 && errorRate < 1) {
            console.log('\n✅ Load test PASSED');
            process.exit(0);
        } else {
            console.log('\n❌ Load test FAILED - High error rate or connection failures');
            process.exit(1);
        }
        
    } catch (error) {
        console.error('\n💥 Load test failed with error:', error.message);
        process.exit(1);
    }
}

if (require.main === module) {
    main().catch(console.error);
}

module.exports = { LoadTester, DeviceSimulator };