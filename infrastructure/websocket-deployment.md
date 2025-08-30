# WebSocket Infrastructure Deployment Guide

## Overview

This guide provides complete deployment instructions for the Band Sync WebSocket infrastructure, including production-ready configurations, monitoring, and scaling strategies.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Local Development Setup](#local-development-setup)
3. [Production Deployment Options](#production-deployment-options)
4. [Container Deployment](#container-deployment)
5. [Cloud Provider Specific Instructions](#cloud-provider-specific-instructions)
6. [Load Balancing & Scaling](#load-balancing--scaling)
7. [Monitoring & Observability](#monitoring--observability)
8. [Security Configuration](#security-configuration)
9. [Maintenance & Operations](#maintenance--operations)

## Prerequisites

### System Requirements

- **Node.js**: 18+ LTS (20+ recommended)
- **npm**: 8+ or **yarn**: 1.22+
- **Redis**: 6+ (for session storage and scaling)
- **OS**: Ubuntu 20.04+, CentOS 8+, or equivalent

### Development Dependencies

```bash
# Install development dependencies
npm install --save-dev nodemon concurrently
```

### Production Dependencies

```bash
# Install production dependencies
npm install ws redis ioredis express helmet cors
```

## Local Development Setup

### 1. Clone and Setup

```bash
# Navigate to project directory
cd /path/to/BPM-App_v1

# Install dependencies
npm install

# Make scripts executable
chmod +x src/experiments/websocket-server.js
chmod +x src/experiments/websocket-load-test.js
```

### 2. Start Local Redis (Optional for Development)

```bash
# Using Docker
docker run -d --name redis-bandsync -p 6379:6379 redis:7-alpine

# Or install locally (Ubuntu/Debian)
sudo apt update
sudo apt install redis-server
sudo systemctl start redis
```

### 3. Start Development Server

```bash
# Terminal 1: Start WebSocket server
node src/experiments/websocket-server.js 8080

# Terminal 2: Run load test (optional)
node src/experiments/websocket-load-test.js ws://localhost:8080 2 2 1
```

### 4. Development Scripts

Add to your `package.json`:

```json
{
  "scripts": {
    "ws:dev": "nodemon src/experiments/websocket-server.js",
    "ws:test": "node src/experiments/websocket-load-test.js",
    "ws:monitor": "node -e \"console.log('WebSocket monitoring dashboard: http://localhost:8080/metrics')\""
  }
}
```

## Production Deployment Options

### Option 1: Single Server Deployment (Recommended for Start)

Suitable for up to 100 concurrent bands (400 connections).

#### Server Specifications

**Minimum**:
- 2 vCPU, 4GB RAM
- 40GB SSD storage
- Ubuntu 20.04 LTS

**Recommended**:
- 4 vCPU, 8GB RAM
- 80GB SSD storage
- Ubuntu 22.04 LTS

#### Deployment Steps

```bash
# 1. Update system
sudo apt update && sudo apt upgrade -y

# 2. Install Node.js 20
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# 3. Install PM2 for process management
sudo npm install -g pm2

# 4. Create application user
sudo useradd -m -s /bin/bash bandsync
sudo su - bandsync

# 5. Clone and setup application
git clone <your-repo> bandsync-app
cd bandsync-app
npm install --production

# 6. Create production configuration
mkdir -p config
```

Create `config/production.js`:

```javascript
module.exports = {
  server: {
    port: process.env.PORT || 8080,
    host: '0.0.0.0'
  },
  websocket: {
    heartbeatInterval: 5000,
    connectionTimeout: 15000,
    maxConnections: 1000
  },
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: process.env.REDIS_PORT || 6379,
    password: process.env.REDIS_PASSWORD
  },
  monitoring: {
    metricsEnabled: true,
    healthCheckPort: 9090
  }
};
```

#### PM2 Configuration

Create `ecosystem.config.js`:

```javascript
module.exports = {
  apps: [{
    name: 'bandsync-websocket',
    script: 'src/experiments/websocket-server.js',
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: '1G',
    env: {
      NODE_ENV: 'production',
      PORT: 8080
    },
    env_production: {
      NODE_ENV: 'production',
      PORT: 8080
    }
  }]
};
```

#### Start Production Server

```bash
# Start with PM2
pm2 start ecosystem.config.js --env production

# Save PM2 configuration
pm2 save

# Setup PM2 startup script
pm2 startup
# Run the command it outputs

# Monitor processes
pm2 status
pm2 logs bandsync-websocket
pm2 monit
```

### Option 2: Multi-Server Deployment (High Availability)

For 300+ concurrent bands with load balancing and redundancy.

#### Architecture Overview

```
Internet → Load Balancer → WebSocket Servers → Redis Cluster
```

#### Load Balancer Configuration (nginx)

Install nginx:

```bash
sudo apt install nginx
sudo systemctl enable nginx
```

Create `/etc/nginx/sites-available/bandsync-websocket`:

```nginx
upstream websocket_backend {
    # Use IP hash for session affinity
    ip_hash;
    server 10.0.1.10:8080;
    server 10.0.1.11:8080;
    server 10.0.1.12:8080;
}

map $http_upgrade $connection_upgrade {
    default upgrade;
    '' close;
}

server {
    listen 80;
    server_name your-domain.com;

    # Redirect HTTP to HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name your-domain.com;

    # SSL Configuration
    ssl_certificate /path/to/your/fullchain.pem;
    ssl_certificate_key /path/to/your/privkey.pem;
    
    # SSL Security
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512;
    ssl_prefer_server_ciphers off;
    ssl_session_cache shared:SSL:10m;

    # WebSocket proxy
    location /ws {
        proxy_pass http://websocket_backend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        
        # WebSocket timeouts
        proxy_read_timeout 3600s;
        proxy_send_timeout 3600s;
    }

    # Health check endpoint
    location /health {
        proxy_pass http://websocket_backend;
        proxy_set_header Host $host;
    }
}
```

Enable the site:

```bash
sudo ln -s /etc/nginx/sites-available/bandsync-websocket /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

## Container Deployment

### Docker Configuration

Create `Dockerfile`:

```dockerfile
FROM node:20-alpine

# Install dumb-init for proper signal handling
RUN apk add --no-cache dumb-init

# Create app directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production && npm cache clean --force

# Create non-root user
RUN addgroup -g 1001 -S nodejs
RUN adduser -S bandsync -u 1001

# Copy application code
COPY --chown=bandsync:nodejs . .

# Switch to non-root user
USER bandsync

# Expose port
EXPOSE 8080

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "
    const http = require('http');
    const options = { host: 'localhost', port: 8080, path: '/health', timeout: 2000 };
    const req = http.request(options, (res) => process.exit(res.statusCode === 200 ? 0 : 1));
    req.on('error', () => process.exit(1));
    req.end();
  "

# Start application
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "src/experiments/websocket-server.js"]
```

Create `docker-compose.yml`:

```yaml
version: '3.8'

services:
  websocket-server:
    build: .
    ports:
      - "8080:8080"
    environment:
      - NODE_ENV=production
      - REDIS_HOST=redis
      - REDIS_PORT=6379
    depends_on:
      - redis
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "wget", "--no-verbose", "--tries=1", "--spider", "http://localhost:8080/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 40s
    labels:
      - "traefik.enable=true"
      - "traefik.http.routers.websocket.rule=Host(`your-domain.com`)"
      - "traefik.http.services.websocket.loadbalancer.server.port=8080"

  redis:
    image: redis:7-alpine
    command: redis-server --appendonly yes --requirepass ${REDIS_PASSWORD}
    volumes:
      - redis_data:/data
    environment:
      - REDIS_PASSWORD=${REDIS_PASSWORD}
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "redis-cli", "--raw", "incr", "ping"]
      interval: 30s
      timeout: 3s
      retries: 5

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf:ro
      - ./ssl:/etc/nginx/ssl:ro
    depends_on:
      - websocket-server
    restart: unless-stopped

volumes:
  redis_data:
```

### Build and Deploy

```bash
# Build and start services
docker-compose up -d

# Scale WebSocket servers
docker-compose up -d --scale websocket-server=3

# View logs
docker-compose logs -f websocket-server

# Stop services
docker-compose down
```

## Cloud Provider Specific Instructions

### AWS EC2 Deployment

#### 1. Launch EC2 Instance

```bash
# Using AWS CLI
aws ec2 run-instances \
  --image-id ami-0c02fb55956c7d316 \
  --count 1 \
  --instance-type t3.medium \
  --key-name your-key-pair \
  --security-groups websocket-sg \
  --tag-specifications 'ResourceType=instance,Tags=[{Key=Name,Value=bandsync-websocket}]'
```

#### 2. Security Group Configuration

```bash
# Create security group
aws ec2 create-security-group \
  --group-name websocket-sg \
  --description "WebSocket server security group"

# Allow SSH
aws ec2 authorize-security-group-ingress \
  --group-name websocket-sg \
  --protocol tcp \
  --port 22 \
  --cidr 0.0.0.0/0

# Allow HTTP
aws ec2 authorize-security-group-ingress \
  --group-name websocket-sg \
  --protocol tcp \
  --port 80 \
  --cidr 0.0.0.0/0

# Allow HTTPS  
aws ec2 authorize-security-group-ingress \
  --group-name websocket-sg \
  --protocol tcp \
  --port 443 \
  --cidr 0.0.0.0/0

# Allow WebSocket (if direct access needed)
aws ec2 authorize-security-group-ingress \
  --group-name websocket-sg \
  --protocol tcp \
  --port 8080 \
  --cidr 0.0.0.0/0
```

#### 3. Application Load Balancer (ALB)

```bash
# Create ALB
aws elbv2 create-load-balancer \
  --name bandsync-websocket-alb \
  --subnets subnet-12345678 subnet-87654321 \
  --security-groups sg-websocket

# Create target group
aws elbv2 create-target-group \
  --name websocket-targets \
  --protocol HTTP \
  --port 8080 \
  --vpc-id vpc-12345678 \
  --health-check-path /health
```

### Google Cloud Platform

#### 1. Create Compute Engine Instance

```bash
# Create instance
gcloud compute instances create bandsync-websocket \
  --zone=us-central1-a \
  --machine-type=e2-standard-2 \
  --image-family=ubuntu-2004-lts \
  --image-project=ubuntu-os-cloud \
  --boot-disk-size=40GB \
  --boot-disk-type=pd-ssd \
  --tags=websocket-server
```

#### 2. Configure Firewall

```bash
# Allow HTTP/HTTPS
gcloud compute firewall-rules create allow-websocket \
  --allow tcp:80,tcp:443,tcp:8080 \
  --source-ranges 0.0.0.0/0 \
  --target-tags websocket-server
```

### DigitalOcean Droplet

#### 1. Create Droplet

```bash
# Using doctl
doctl compute droplet create bandsync-websocket \
  --size s-2vcpu-4gb \
  --image ubuntu-22-04-x64 \
  --region nyc1 \
  --ssh-keys your-ssh-key-id
```

#### 2. Load Balancer Setup

```bash
# Create load balancer
doctl compute load-balancer create \
  --name bandsync-lb \
  --forwarding-rules entry_protocol:https,entry_port:443,target_protocol:http,target_port:8080 \
  --health-check protocol:http,port:8080,path:/health \
  --region nyc1
```

## Load Balancing & Scaling

### Horizontal Scaling Strategy

#### 1. Session Affinity

Use consistent hashing or IP-based routing to ensure devices reconnect to the same server:

```javascript
// In load balancer (nginx)
upstream websocket_backend {
    ip_hash;  # Route based on client IP
    server 10.0.1.10:8080 weight=1;
    server 10.0.1.11:8080 weight=1;
    server 10.0.1.12:8080 weight=1;
}
```

#### 2. Redis for Cross-Server Communication

Enhanced WebSocket server with Redis pub/sub:

```javascript
const redis = require('redis');

class ScalableWebSocketServer extends BandSyncWebSocketServer {
    constructor(port = 8080) {
        super(port);
        
        // Redis connections
        this.redisClient = redis.createClient({
            host: process.env.REDIS_HOST || 'localhost',
            port: process.env.REDIS_PORT || 6379
        });
        
        this.redisSubscriber = redis.createClient({
            host: process.env.REDIS_HOST || 'localhost',
            port: process.env.REDIS_PORT || 6379
        });
        
        this.setupRedis();
    }
    
    setupRedis() {
        // Subscribe to cross-server messages
        this.redisSubscriber.subscribe('bandsync:broadcast');
        this.redisSubscriber.on('message', (channel, message) => {
            if (channel === 'bandsync:broadcast') {
                const data = JSON.parse(message);
                this.handleCrossServerMessage(data);
            }
        });
    }
    
    // Override broadcast to use Redis for cross-server communication
    broadcastToRoom(roomId, message, excludeWs = null) {
        // Local broadcast
        const localSent = super.broadcastToRoom(roomId, message, excludeWs);
        
        // Cross-server broadcast via Redis
        this.redisClient.publish('bandsync:broadcast', JSON.stringify({
            type: 'room_broadcast',
            roomId: roomId,
            message: message,
            serverId: this.serverId
        }));
        
        return localSent;
    }
}
```

### Auto-Scaling Configuration

#### AWS Auto Scaling Group

```bash
# Create launch template
aws ec2 create-launch-template \
  --launch-template-name bandsync-websocket-template \
  --launch-template-data '{
    "ImageId": "ami-0c02fb55956c7d316",
    "InstanceType": "t3.medium",
    "SecurityGroupIds": ["sg-websocket"],
    "UserData": "base64-encoded-startup-script"
  }'

# Create auto scaling group
aws autoscaling create-auto-scaling-group \
  --auto-scaling-group-name bandsync-websocket-asg \
  --launch-template LaunchTemplateName=bandsync-websocket-template,Version=1 \
  --min-size 2 \
  --max-size 10 \
  --desired-capacity 3 \
  --vpc-zone-identifier "subnet-12345,subnet-67890"
```

## Monitoring & Observability

### Application Metrics

Add monitoring endpoints to your server:

```javascript
// Add to websocket-server.js
const express = require('express');
const promClient = require('prom-client');

class MonitoredWebSocketServer extends BandSyncWebSocketServer {
    constructor(port = 8080) {
        super(port);
        
        // Prometheus metrics
        this.register = promClient.register;
        this.setupMetrics();
        this.setupHealthEndpoints();
    }
    
    setupMetrics() {
        // Connection metrics
        this.connectionGauge = new promClient.Gauge({
            name: 'websocket_connections_total',
            help: 'Total number of WebSocket connections',
            labelNames: ['status']
        });
        
        // Message metrics
        this.messageCounter = new promClient.Counter({
            name: 'websocket_messages_total',
            help: 'Total number of messages',
            labelNames: ['type', 'direction']
        });
        
        // Latency histogram
        this.latencyHistogram = new promClient.Histogram({
            name: 'websocket_latency_seconds',
            help: 'WebSocket message latency',
            buckets: [0.01, 0.05, 0.1, 0.5, 1, 2, 5]
        });
    }
    
    setupHealthEndpoints() {
        const app = express();
        
        // Health check
        app.get('/health', (req, res) => {
            const health = {
                status: 'healthy',
                timestamp: new Date().toISOString(),
                uptime: process.uptime(),
                connections: this.metrics.connections.active,
                memory: process.memoryUsage(),
                version: process.env.npm_package_version
            };
            
            res.json(health);
        });
        
        // Metrics endpoint
        app.get('/metrics', async (req, res) => {
            // Update Prometheus metrics
            this.updatePrometheusMetrics();
            
            res.set('Content-Type', this.register.contentType);
            res.end(await this.register.metrics());
        });
        
        // Start monitoring server
        const monitorPort = process.env.MONITOR_PORT || 9090;
        app.listen(monitorPort, () => {
            console.log(`Monitoring server listening on port ${monitorPort}`);
        });
    }
    
    updatePrometheusMetrics() {
        this.connectionGauge.set(
            { status: 'active' }, 
            this.metrics.connections.active
        );
        
        this.connectionGauge.set(
            { status: 'total' }, 
            this.metrics.connections.total
        );
    }
}
```

### External Monitoring Setup

#### Prometheus Configuration

Create `prometheus.yml`:

```yaml
global:
  scrape_interval: 15s

scrape_configs:
  - job_name: 'bandsync-websocket'
    static_configs:
      - targets: ['localhost:9090']
    metrics_path: '/metrics'
    scrape_interval: 5s
```

#### Grafana Dashboard

Import or create dashboard with panels for:
- Active connections over time
- Message throughput (messages/sec)
- Latency percentiles (P50, P95, P99)
- Memory usage
- CPU usage
- Error rates

### Log Management

#### Structured Logging

```javascript
const winston = require('winston');

const logger = winston.createLogger({
    level: 'info',
    format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.errors({ stack: true }),
        winston.format.json()
    ),
    defaultMeta: { service: 'websocket-server' },
    transports: [
        new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
        new winston.transports.File({ filename: 'logs/combined.log' })
    ]
});

if (process.env.NODE_ENV !== 'production') {
    logger.add(new winston.transports.Console({
        format: winston.format.simple()
    }));
}

// Use throughout the application
logger.info('Server started', { port: 8080, pid: process.pid });
logger.warn('High connection count', { connections: activeConnections });
logger.error('Connection error', { error: error.message, connectionId });
```

## Security Configuration

### SSL/TLS Setup

#### Let's Encrypt with Certbot

```bash
# Install certbot
sudo apt install certbot python3-certbot-nginx

# Obtain certificate
sudo certbot --nginx -d your-domain.com

# Auto-renewal
sudo crontab -e
# Add: 0 12 * * * /usr/bin/certbot renew --quiet
```

### WebSocket Security Headers

```javascript
// Add security middleware
const helmet = require('helmet');
const cors = require('cors');

app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            connectSrc: ["'self'", "wss://your-domain.com"]
        }
    }
}));

app.use(cors({
    origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'],
    credentials: true
}));
```

### Rate Limiting

```javascript
const rateLimit = require('express-rate-limit');

const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // limit each IP to 100 requests per windowMs
    message: 'Too many requests from this IP'
});

app.use('/ws', limiter);
```

### Environment Variables Security

Create `.env.production`:

```bash
NODE_ENV=production
PORT=8080
REDIS_HOST=your-redis-host
REDIS_PORT=6379
REDIS_PASSWORD=your-strong-redis-password
MONITOR_PORT=9090
ALLOWED_ORIGINS=https://your-frontend-domain.com
SSL_CERT_PATH=/path/to/cert.pem
SSL_KEY_PATH=/path/to/key.pem
```

## Maintenance & Operations

### Backup Strategy

#### Redis Data Backup

```bash
#!/bin/bash
# backup-redis.sh

DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/opt/backups/redis"
REDIS_HOST="localhost"
REDIS_PORT="6379"

mkdir -p $BACKUP_DIR

# Create backup
redis-cli -h $REDIS_HOST -p $REDIS_PORT --rdb $BACKUP_DIR/dump_$DATE.rdb

# Cleanup old backups (keep 7 days)
find $BACKUP_DIR -name "dump_*.rdb" -mtime +7 -delete

echo "Redis backup completed: $BACKUP_DIR/dump_$DATE.rdb"
```

#### Application Logs Rotation

```bash
# Configure logrotate
sudo nano /etc/logrotate.d/bandsync

# Add configuration:
/home/bandsync/bandsync-app/logs/*.log {
    daily
    missingok
    rotate 30
    compress
    delaycompress
    notifempty
    copytruncate
}
```

### Update Deployment

#### Zero-Downtime Updates

```bash
#!/bin/bash
# deploy.sh - Zero downtime deployment script

echo "Starting deployment..."

# 1. Pull latest changes
git pull origin main

# 2. Install dependencies
npm ci --production

# 3. Run tests
npm test

# 4. Reload PM2 with zero downtime
pm2 reload ecosystem.config.js

# 5. Verify deployment
sleep 10
curl -f http://localhost:8080/health || exit 1

echo "Deployment completed successfully"
```

### Health Monitoring Script

```bash
#!/bin/bash
# health-check.sh - Automated health monitoring

WEBSOCKET_URL="ws://localhost:8080"
HEALTH_URL="http://localhost:8080/health"
ALERT_EMAIL="admin@yourcompany.com"

# Check health endpoint
HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" $HEALTH_URL)

if [ $HTTP_STATUS -ne 200 ]; then
    echo "ALERT: WebSocket server health check failed (HTTP $HTTP_STATUS)" | \
        mail -s "WebSocket Server Alert" $ALERT_EMAIL
    
    # Attempt restart
    pm2 restart bandsync-websocket
fi

# Check WebSocket connectivity
node -e "
    const WebSocket = require('ws');
    const ws = new WebSocket('$WEBSOCKET_URL');
    ws.on('open', () => { console.log('OK'); ws.close(); });
    ws.on('error', () => { console.log('ERROR'); process.exit(1); });
" 2>/dev/null || {
    echo "ALERT: WebSocket connection failed" | \
        mail -s "WebSocket Connection Alert" $ALERT_EMAIL
}
```

### Performance Tuning

#### System Limits

```bash
# Increase file descriptor limits
echo "* soft nofile 65535" >> /etc/security/limits.conf
echo "* hard nofile 65535" >> /etc/security/limits.conf

# TCP optimization for high connection counts
echo "net.core.somaxconn = 65535" >> /etc/sysctl.conf
echo "net.ipv4.tcp_max_syn_backlog = 65535" >> /etc/sysctl.conf
echo "net.core.netdev_max_backlog = 5000" >> /etc/sysctl.conf

sysctl -p
```

#### Node.js Optimization

```bash
# Set Node.js memory and optimization flags
export NODE_OPTIONS="--max-old-space-size=4096 --optimize-for-size"
```

## Troubleshooting

### Common Issues

#### 1. Connection Limit Exceeded

**Symptoms**: New connections fail, `EMFILE` errors
**Solution**:
```bash
# Check current limits
ulimit -n

# Increase system limits
sudo nano /etc/security/limits.conf
# Add: * soft nofile 65535
#      * hard nofile 65535
```

#### 2. Memory Leaks

**Symptoms**: Gradually increasing memory usage
**Solution**:
```bash
# Monitor memory usage
pm2 monit

# Enable garbage collection logging
export NODE_OPTIONS="--expose-gc --trace-gc"

# Restart if memory exceeds threshold
pm2 restart bandsync-websocket
```

#### 3. Redis Connection Issues

**Symptoms**: Cross-server messaging fails
**Solution**:
```bash
# Check Redis connectivity
redis-cli ping

# Check Redis logs
sudo tail -f /var/log/redis/redis-server.log

# Restart Redis if needed
sudo systemctl restart redis
```

### Debug Mode

Enable detailed logging for troubleshooting:

```bash
DEBUG=websocket:* NODE_ENV=development node src/experiments/websocket-server.js
```

This comprehensive deployment guide covers all aspects of setting up, deploying, and maintaining the WebSocket infrastructure for the Band Sync application, from local development to production-scale deployments.