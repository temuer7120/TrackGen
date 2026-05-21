/**
 * 轨道式风力发电机 - 服务器端控制程序
 * 
 * 功能：
 * - 与主机无线通信
 * - 发送控制指令
 * - 接收状态数据
 * - 管理跳舞动作库
 * - Web控制界面
 */

const http = require('http');
const WebSocket = require('ws');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// ==================== 配置 ====================

const CONFIG = {
    // 服务器配置
    HTTP_PORT: 8080,
    WS_PORT: 8081,
    
    // 通信配置
    LORA_BAUD: 9600,
    LORA_PORT: '/dev/ttyUSB0',  // LoRa模块串口
    
    // 心跳配置
    HEARTBEAT_INTERVAL: 5000,   // 5秒
    HEARTBEAT_TIMEOUT: 30000,   // 30秒
    
    // 加密配置
    AES_KEY: '0123456789abcdef', // 32字符密钥
    TIME_WINDOW: 30,             // 时间窗口(秒)
    
    // 系统配置
    MAX_BLADE_COUNT: 100,
    DEFAULT_BLADE_COUNT: 20,
    TRACK_LENGTH_MM: 100000,    // 轨道周长(mm)
};

// ==================== 协议定义 ====================

const MSG_TYPE = {
    CONTROL: 0x01,
    STATUS: 0x02,
    HEARTBEAT: 0x03,
    SYNC_TIME: 0x04,
    DANCE: 0x05,
    POWER_DATA: 0x06,
    OTA: 0x07,
    ACK: 0x08,
    NACK: 0x09,
    ERROR: 0x0A,
    POSITION: 0x0B,
};

const CMD = {
    START: 0x01,
    STOP: 0x02,
    MAINTENANCE: 0x03,
    LOW_POWER: 0x04,
    HIGH_POWER: 0x05,
    DANCE: 0x06,
    SYNC: 0x07,
    RESET: 0x08,
};

const STATUS = {
    OFFLINE: 0x00,
    ONLINE: 0x01,
    RUNNING: 0x02,
    STOPPED: 0x03,
    MAINTENANCE: 0x04,
    ERROR: 0x05,
    DANCING: 0x06,
};

// ==================== 跳舞动作库 ====================

const danceLibrary = require('./dance_library.json');

// ==================== 全局状态 ====================

let systemState = {
    mode: 'stopped',           // stopped, running, maintenance, dancing
    windSpeed: 0,              // 风速 (0.1 m/s)
    windDirection: 180,        // 风向 (0.1°)
    powerLevel: 0,             // 功率等级 (0-100)
    bladeCount: CONFIG.DEFAULT_BLADE_COUNT,
    currentDance: null,
    currentSequence: null,
    isPlaying: false,
};

let hostState = {
    connected: false,
    lastHeartbeat: 0,
    status: STATUS.OFFLINE,
    position: 0,
    battery: 100,
    signal: 0,
    temperature: 250,          // 25.0°C
};

let devices = new Map();       // 从机状态

// ==================== 加密工具 ====================

/**
 * AES-128-CBC 加密
 */
function encrypt(plaintext) {
    const iv = crypto.randomBytes(16);
    const key = Buffer.from(CONFIG.AES_KEY, 'utf8');
    const cipher = crypto.createCipheriv('aes-128-cbc', key, iv);
    let encrypted = cipher.update(plaintext);
    encrypted = Buffer.concat([encrypted, cipher.final()]);
    return Buffer.concat([iv, encrypted]);
}

/**
 * AES-128-CBC 解密
 */
function decrypt(ciphertext) {
    const key = Buffer.from(CONFIG.AES_KEY, 'utf8');
    const iv = ciphertext.slice(0, 16);
    const encrypted = ciphertext.slice(16);
    const decipher = crypto.createDecipheriv('aes-128-cbc', key, iv);
    let decrypted = decipher.update(encrypted);
    decrypted = Buffer.concat([decrypted, decipher.final()]);
    return decrypted;
}

/**
 * 计算HMAC-MD5
 */
function calcHmac(data, key) {
    return crypto.createHmac('md5', key).update(data).digest('hex');
}

/**
 * 打包消息
 */
function packMessage(type, to, payload) {
    const seq = Date.now();
    const timestamp = Math.floor(Date.now() / 1000);
    
    const header = {
        start: [0xAA, 0x55],
        ver: 0x10,
        type: type,
        from: 'FF',
        to: to,
        seq: seq,
        timestamp: timestamp,
        length: payload.length,
    };
    
    const headerBuf = Buffer.alloc(16);
    headerBuf.writeUInt8(0xAA, 0);
    headerBuf.writeUInt8(0x55, 1);
    headerBuf.writeUInt8(0x10, 2);
    headerBuf.writeUInt8(type, 3);
    headerBuf.write(to, 4, 'ascii');
    headerBuf.writeUInt32BE(seq, 6);
    headerBuf.writeUInt32BE(timestamp, 10);
    headerBuf.writeUInt16BE(payload.length, 14);
    
    // CRC16计算
    const crcData = Buffer.concat([headerBuf, payload]);
    const crc = crc16(crcData);
    headerBuf.writeUInt16BE(crc, 14 + payload.length);
    
    return Buffer.concat([headerBuf, payload]);
}

/**
 * CRC16计算
 */
function crc16(data) {
    let crc = 0xFFFF;
    for (let i = 0; i < data.length; i++) {
        crc ^= data[i];
        for (let j = 0; j < 8; j++) {
            if (crc & 0x0001) {
                crc = (crc >> 1) ^ 0xA001;
            } else {
                crc = crc >> 1;
            }
        }
    }
    return crc;
}

// ==================== 串口通信 ====================

let SerialPort;
let loraPort;

async function initSerial() {
    try {
        SerialPort = require('serialport');
        loraPort = new SerialPort(CONFIG.LORA_PORT, {
            baudRate: CONFIG.LORA_BAUD,
            parity: 'none',
            dataBits: 8,
            stopBits: 1,
        });
        
        loraPort.on('open', () => {
            console.log('[LoRa] 串口已打开');
        });
        
        loraPort.on('data', (data) => {
            handleLoRaData(data);
        });
        
        loraPort.on('error', (err) => {
            console.error('[LoRa] 串口错误:', err.message);
        });
        
    } catch (err) {
        console.warn('[LoRa] 串口初始化失败，模拟模式:', err.message);
        simulateHostConnection();
    }
}

/**
 * 处理LoRa数据
 */
function handleLoRaData(data) {
    console.log('[LoRa] 收到数据:', data.toString('hex'));
    
    if (data.length < 16) return;
    
    const type = data[3];
    
    switch (type) {
        case MSG_TYPE.HEARTBEAT:
            handleHeartbeat(data);
            break;
        case MSG_TYPE.STATUS:
            handleStatus(data);
            break;
        case MSG_TYPE.POWER_DATA:
            handlePowerData(data);
            break;
        case MSG_TYPE.ACK:
            handleAck(data);
            break;
        default:
            console.log('[LoRa] 未知消息类型:', type);
    }
}

/**
 * 处理心跳
 */
function handleHeartbeat(data) {
    hostState.connected = true;
    hostState.lastHeartbeat = Date.now();
    hostState.status = data[10] || STATUS.ONLINE;
    hostState.battery = data[11];
    hostState.signal = data[12];
    
    broadcastState();
}

/**
 * 处理状态上报
 */
function handleStatus(data) {
    hostState.position = data.readUInt32BE(10);
    broadcastState();
}

/**
 * 处理发电量数据
 */
function handlePowerData(data) {
    // 解析发电量数据并存储
    console.log('[Power] 收到发电量数据');
}

/**
 * 处理确认应答
 */
function handleAck(data) {
    console.log('[ACK] 收到确认');
}

// ==================== 控制命令 ====================

/**
 * 发送控制命令到主机
 */
function sendCommand(cmd, params = {}) {
    const payload = Buffer.alloc(16);
    payload.writeUInt8(cmd, 0);
    
    switch (cmd) {
        case CMD.START:
            payload.writeUInt16BE(params.windSpeed || systemState.windSpeed, 1);
            payload.writeUInt16BE(params.windDirection || systemState.windDirection, 3);
            payload.writeUInt8(params.powerLevel || systemState.powerLevel, 5);
            break;
        case CMD.DANCE:
            payload.writeUInt8(params.danceId || 1, 0);
            payload.writeUInt8(params.sequenceId || 0, 1);
            payload.writeUInt32BE(params.startDelay || 2000, 2);
            payload.writeUInt8(params.repeat || 1, 6);
            break;
    }
    
    const message = packMessage(MSG_TYPE.CONTROL, '00', payload);
    sendLoRa(message);
    
    console.log(`[Command] 发送命令: ${CMD[cmd]}, 参数:`, params);
}

/**
 * 发送跳舞指令
 */
function sendDanceCommand(sequenceId) {
    const sequence = danceLibrary.sequences.find(s => s.id === sequenceId);
    if (!sequence) {
        console.error('[Dance] 序列不存在:', sequenceId);
        return false;
    }
    
    systemState.mode = 'dancing';
    systemState.currentSequence = sequence;
    systemState.isPlaying = true;
    
    const dancePayload = {
        sequenceId: sequenceId,
        startDelay: 2000,
        repeat: 0,  // 无限循环
        dances: sequence.dances,
    };
    
    sendCommand(CMD.DANCE, dancePayload);
    
    console.log('[Dance] 开始跳舞:', sequence.name);
    return true;
}

/**
 * 发送跳舞动作帧
 */
function sendDanceFrame(frameIndex) {
    if (!systemState.currentDance) return;
    
    const dance = danceLibrary.dances.find(d => d.id === systemState.currentDance);
    if (!dance || !dance.frames[frameIndex]) return;
    
    const frame = dance.frames[frameIndex];
    const payload = Buffer.alloc(8 + frame.blades.length * 4);
    
    payload.writeUInt8(frame.id, 0);
    payload.writeUInt16BE(frame.duration_ms, 1);
    payload.writeUInt8(frame.easing === 'linear' ? 0 : 
                       frame.easing === 'ease-in' ? 1 :
                       frame.easing === 'ease-out' ? 2 : 3, 3);
    payload.writeUInt8(frame.blades.length, 4);
    
    frame.blades.forEach((blade, i) => {
        payload.writeInt16LE(blade.blade_angle, 8 + i * 4);
        payload.writeInt16LE(blade.axis_angle, 10 + i * 4);
    });
    
    sendLoRa(packMessage(MSG_TYPE.DANCE, '00', payload));
}

/**
 * 发送跳舞动作数据
 */
function sendDanceData(danceId) {
    const dance = danceLibrary.dances.find(d => d.id === danceId);
    if (!dance) return;
    
    const payload = JSON.stringify(dance);
    const message = packMessage(MSG_TYPE.DANCE, '00', Buffer.from(payload));
    
    sendLoRa(message);
    
    console.log('[Dance] 发送舞蹈数据:', dance.name);
}

/**
 * 停止跳舞
 */
function stopDance() {
    systemState.mode = 'stopped';
    systemState.currentDance = null;
    systemState.currentSequence = null;
    systemState.isPlaying = false;
    
    sendCommand(CMD.STOP);
    
    console.log('[Dance] 停止跳舞');
}

// ==================== 模拟模式 ====================

/**
 * 模拟主机连接
 */
function simulateHostConnection() {
    console.log('[Simulate] 模拟模式启动');
    
    hostState.connected = true;
    hostState.lastHeartbeat = Date.now();
    hostState.status = STATUS.ONLINE;
    hostState.signal = 85;
    hostState.battery = 95;
    
    // 模拟心跳
    setInterval(() => {
        hostState.lastHeartbeat = Date.now();
        hostState.position = (hostState.position + 1000) % CONFIG.TRACK_LENGTH_MM;
        broadcastState();
    }, CONFIG.HEARTBEAT_INTERVAL);
}

// ==================== WebSocket ====================

let wss;

function initWebSocket() {
    wss = new WebSocket.Server({ port: CONFIG.WS_PORT });
    
    wss.on('connection', (ws) => {
        console.log('[WS] 客户端连接');
        
        ws.on('message', (message) => {
            handleWsMessage(ws, message);
        });
        
        ws.on('close', () => {
            console.log('[WS] 客户端断开');
        });
    });
    
    console.log(`[WS] WebSocket服务启动，端口: ${CONFIG.WS_PORT}`);
}

/**
 * 处理WebSocket消息
 */
function handleWsMessage(ws, message) {
    try {
        const data = JSON.parse(message);
        
        switch (data.type) {
            case 'command':
                handleCommand(data);
                break;
            case 'dance':
                handleDanceCommand(data);
                break;
            case 'config':
                handleConfig(data);
                break;
            case 'getState':
                ws.send(JSON.stringify({ type: 'state', data: getSystemState() }));
                break;
            default:
                console.log('[WS] 未知消息类型:', data.type);
        }
    } catch (err) {
        console.error('[WS] 消息解析错误:', err.message);
    }
}

/**
 * 处理控制命令
 */
function handleCommand(data) {
    switch (data.cmd) {
        case 'start':
            systemState.mode = 'running';
            sendCommand(CMD.START);
            break;
        case 'stop':
            systemState.mode = 'stopped';
            stopDance();
            sendCommand(CMD.STOP);
            break;
        case 'maintenance':
            systemState.mode = 'maintenance';
            sendCommand(CMD.MAINTENANCE);
            break;
        case 'low_power':
            systemState.powerLevel = 30;
            sendCommand(CMD.LOW_POWER, { powerLevel: 30 });
            break;
        case 'high_power':
            systemState.powerLevel = 100;
            sendCommand(CMD.HIGH_POWER, { powerLevel: 100 });
            break;
    }
    
    broadcastState();
}

/**
 * 处理跳舞命令
 */
function handleDanceCommand(data) {
    if (data.action === 'play') {
        sendDanceCommand(data.sequenceId);
    } else if (data.action === 'stop') {
        stopDance();
    }
}

/**
 * 处理配置命令
 */
function handleConfig(data) {
    if (data.windSpeed !== undefined) {
        systemState.windSpeed = data.windSpeed;
    }
    if (data.windDirection !== undefined) {
        systemState.windDirection = data.windDirection;
    }
    if (data.bladeCount !== undefined) {
        systemState.bladeCount = data.bladeCount;
    }
    
    broadcastState();
}

/**
 * 广播状态到所有WebSocket客户端
 */
function broadcastState() {
    const state = getSystemState();
    const message = JSON.stringify({ type: 'state', data: state });
    
    if (wss) {
        wss.clients.forEach(client => {
            if (client.readyState === WebSocket.OPEN) {
                client.send(message);
            }
        });
    }
}

/**
 * 获取系统状态
 */
function getSystemState() {
    return {
        mode: systemState.mode,
        windSpeed: systemState.windSpeed,
        windDirection: systemState.windDirection,
        powerLevel: systemState.powerLevel,
        bladeCount: systemState.bladeCount,
        host: hostState,
        danceLibrary: danceLibrary.dances.map(d => ({
            id: d.id,
            name: d.name,
            description: d.description,
        })),
        sequences: danceLibrary.sequences.map(s => ({
            id: s.id,
            name: s.name,
            description: s.description,
        })),
    };
}

// ==================== HTTP服务器 ====================

function initHttp() {
    const server = http.createServer((req, res) => {
        if (req.url === '/api/state') {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(getSystemState()));
        } else if (req.url === '/api/dances') {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(danceLibrary));
        } else if (req.url.startsWith('/api/command')) {
            let body = '';
            req.on('data', chunk => body += chunk);
            req.on('end', () => {
                const cmd = JSON.parse(body);
                handleCommand(cmd);
                res.writeHead(200);
                res.end('OK');
            });
        } else {
            res.writeHead(200, { 'Content-Type': 'text/html' });
            res.end(getControlPage());
        }
    });
    
    server.listen(CONFIG.HTTP_PORT, () => {
        console.log(`[HTTP] 服务器启动，端口: ${CONFIG.HTTP_PORT}`);
    });
}

/**
 * 控制页面HTML
 */
function getControlPage() {
    return `
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>轨道风机控制系统</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #1a1a2e; color: #eee; min-height: 100vh; }
        .container { max-width: 1200px; margin: 0 auto; padding: 20px; }
        h1 { text-align: center; color: #00d9ff; margin-bottom: 30px; }
        .panel { background: #16213e; border-radius: 12px; padding: 20px; margin-bottom: 20px; }
        .panel-title { font-size: 18px; color: #00d9ff; margin-bottom: 15px; border-bottom: 1px solid #0f3460; padding-bottom: 10px; }
        .status-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 15px; }
        .status-item { background: #0f3460; padding: 15px; border-radius: 8px; text-align: center; }
        .status-label { color: #888; font-size: 12px; margin-bottom: 5px; }
        .status-value { font-size: 24px; color: #00d9ff; }
        .btn-group { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 15px; }
        .btn { padding: 12px 24px; border: none; border-radius: 8px; font-size: 14px; cursor: pointer; transition: all 0.3s; }
        .btn-primary { background: #00d9ff; color: #1a1a2e; }
        .btn-primary:hover { background: #00b8d4; }
        .btn-danger { background: #ff4757; color: white; }
        .btn-danger:hover { background: #ff3344; }
        .btn-success { background: #2ed573; color: white; }
        .btn-success:hover { background: #26b863; }
        .btn-warning { background: #ffa502; color: white; }
        .btn-warning:hover { background: #ff9500; }
        .btn:disabled { opacity: 0.5; cursor: not-allowed; }
        .dance-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 15px; }
        .dance-card { background: #0f3460; padding: 15px; border-radius: 8px; cursor: pointer; transition: all 0.3s; }
        .dance-card:hover { background: #1a4a80; transform: translateY(-2px); }
        .dance-card.active { border: 2px solid #00d9ff; }
        .dance-name { font-size: 16px; color: #00d9ff; margin-bottom: 5px; }
        .dance-desc { font-size: 12px; color: #888; }
        .indicator { display: inline-block; width: 12px; height: 12px; border-radius: 50%; margin-right: 8px; }
        .indicator.online { background: #2ed573; box-shadow: 0 0 10px #2ed573; }
        .indicator.offline { background: #ff4757; box-shadow: 0 0 10px #ff4757; }
        input[type="range"] { width: 100%; margin: 10px 0; }
        .log-container { background: #0a0a15; padding: 15px; border-radius: 8px; max-height: 200px; overflow-y: auto; font-family: monospace; font-size: 12px; }
        .log-item { margin-bottom: 5px; padding: 5px; border-radius: 4px; }
        .log-item.info { background: #0f3460; }
        .log-item.success { background: #1b4332; color: #2ed573; }
        .log-item.error { background: #4a1515; color: #ff4757; }
        .log-time { color: #666; margin-right: 10px; }
    </style>
</head>
<body>
    <div class="container">
        <h1>轨道式风力发电机控制系统</h1>
        
        <div class="panel">
            <div class="panel-title">系统状态</div>
            <div class="status-grid">
                <div class="status-item">
                    <div class="status-label">连接状态</div>
                    <div class="status-value"><span class="indicator" id="connIndicator"></span><span id="connStatus">离线</span></div>
                </div>
                <div class="status-item">
                    <div class="status-label">运行模式</div>
                    <div class="status-value" id="modeDisplay">停止</div>
                </div>
                <div class="status-item">
                    <div class="status-label">风速</div>
                    <div class="status-value"><span id="windSpeed">0</span> m/s</div>
                </div>
                <div class="status-item">
                    <div class="status-label">风向</div>
                    <div class="status-value"><span id="windDirection">180</span>°</div>
                </div>
                <div class="status-item">
                    <div class="status-label">功率等级</div>
                    <div class="status-value"><span id="powerLevel">0</span>%</div>
                </div>
                <div class="status-item">
                    <div class="status-label">信号强度</div>
                    <div class="status-value"><span id="signal">0</span>%</div>
                </div>
            </div>
        </div>
        
        <div class="panel">
            <div class="panel-title">控制指令</div>
            <div class="btn-group">
                <button class="btn btn-success" onclick="sendCommand('start')">启动</button>
                <button class="btn btn-danger" onclick="sendCommand('stop')">停止</button>
                <button class="btn btn-warning" onclick="sendCommand('maintenance')">维护</button>
                <button class="btn btn-primary" onclick="sendCommand('low_power')">低功率</button>
                <button class="btn btn-primary" onclick="sendCommand('high_power')">高功率</button>
            </div>
            <div>
                <label>风速: <span id="windSpeedLabel">10</span> m/s</label>
                <input type="range" min="0" max="30" value="10" id="windSpeedSlider" onchange="updateWindSpeed(this.value)">
                <label>风向: <span id="windDirLabel">180</span>°</label>
                <input type="range" min="0" max="360" value="180" id="windDirSlider" onchange="updateWindDir(this.value)">
            </div>
        </div>
        
        <div class="panel">
            <div class="panel-title">跳舞模式</div>
            <div class="btn-group">
                <button class="btn btn-danger" onclick="stopDance()">停止跳舞</button>
            </div>
            <div class="dance-grid" id="danceGrid"></div>
        </div>
        
        <div class="panel">
            <div class="panel-title">操作日志</div>
            <div class="log-container" id="logContainer"></div>
        </div>
    </div>
    
    <script>
        let ws;
        let state = {};
        
        function connect() {
            ws = new WebSocket('ws://' + location.hostname + ':${CONFIG.WS_PORT}');
            
            ws.onopen = () => {
                addLog('WebSocket已连接', 'success');
            };
            
            ws.onmessage = (event) => {
                const msg = JSON.parse(event.data);
                if (msg.type === 'state') {
                    updateState(msg.data);
                }
            };
            
            ws.onclose = () => {
                addLog('WebSocket断开，3秒后重连', 'error');
                setTimeout(connect, 3000);
            };
        }
        
        function updateState(data) {
            state = data;
            
            document.getElementById('connIndicator').className = 'indicator ' + (data.host.connected ? 'online' : 'offline');
            document.getElementById('connStatus').textContent = data.host.connected ? '在线' : '离线';
            document.getElementById('modeDisplay').textContent = {
                stopped: '停止',
                running: '运行中',
                maintenance: '维护',
                dancing: '跳舞中'
            }[data.mode] || '停止';
            document.getElementById('windSpeed').textContent = (data.windSpeed / 10).toFixed(1);
            document.getElementById('windDirection').textContent = (data.windDirection / 10).toFixed(0);
            document.getElementById('powerLevel').textContent = data.powerLevel;
            document.getElementById('signal').textContent = data.host.signal || 0;
            
            document.getElementById('windSpeedSlider').value = data.windSpeed / 10;
            document.getElementById('windSpeedLabel').textContent = (data.windSpeed / 10).toFixed(1);
            document.getElementById('windDirSlider').value = data.windDirection / 10;
            document.getElementById('windDirLabel').textContent = (data.windDirection / 10).toFixed(0);
            
            // 更新跳舞卡片
            const grid = document.getElementById('danceGrid');
            if (grid.children.length === 0 && data.sequences) {
                data.sequences.forEach(seq => {
                    const card = document.createElement('div');
                    card.className = 'dance-card';
                    card.innerHTML = '<div class="dance-name">序列 ' + seq.id + '</div><div class="dance-desc">' + seq.name + '</div>';
                    card.onclick = () => playDance(seq.id);
                    grid.appendChild(card);
                });
            }
        }
        
        function sendCommand(cmd) {
            if (ws && ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ type: 'command', cmd: cmd }));
                addLog('发送命令: ' + cmd);
            }
        }
        
        function playDance(sequenceId) {
            if (ws && ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ type: 'dance', action: 'play', sequenceId: sequenceId }));
                addLog('开始跳舞: 序列 ' + sequenceId);
            }
        }
        
        function stopDance() {
            if (ws && ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ type: 'dance', action: 'stop' }));
                addLog('停止跳舞');
            }
        }
        
        function updateWindSpeed(value) {
            document.getElementById('windSpeedLabel').textContent = value;
            if (ws && ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ type: 'config', windSpeed: parseFloat(value) * 10 }));
            }
        }
        
        function updateWindDir(value) {
            document.getElementById('windDirLabel').textContent = value;
            if (ws && ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ type: 'config', windDirection: parseFloat(value) * 10 }));
            }
        }
        
        function addLog(message, type = 'info') {
            const container = document.getElementById('logContainer');
            const item = document.createElement('div');
            item.className = 'log-item ' + type;
            item.innerHTML = '<span class="log-time">' + new Date().toLocaleTimeString() + '</span>' + message;
            container.insertBefore(item, container.firstChild);
            if (container.children.length > 50) {
                container.removeChild(container.lastChild);
            }
        }
        
        connect();
    </script>
</body>
</html>
    `;
}

// ==================== 发送LoRa数据 ====================

function sendLoRa(data) {
    if (loraPort && loraPort.isOpen) {
        loraPort.write(data, (err) => {
            if (err) {
                console.error('[LoRa] 发送失败:', err.message);
            } else {
                console.log('[LoRa] 发送数据:', data.toString('hex'));
            }
        });
    } else {
        console.log('[LoRa] 模拟发送数据:', data.toString('hex'));
    }
}

// ==================== 主程序 ====================

async function main() {
    console.log('========================================');
    console.log('  轨道式风力发电机控制系统 - 服务器');
    console.log('  版本: 1.0.0');
    console.log('========================================');
    
    // 初始化串口
    await initSerial();
    
    // 初始化WebSocket
    initWebSocket();
    
    // 初始化HTTP服务器
    initHttp();
    
    // 启动心跳检测
    setInterval(() => {
        if (hostState.connected && Date.now() - hostState.lastHeartbeat > CONFIG.HEARTBEAT_TIMEOUT) {
            hostState.connected = false;
            hostState.status = STATUS.OFFLINE;
            console.warn('[Heartbeat] 主机离线');
            broadcastState();
        }
    }, CONFIG.HEARTBEAT_INTERVAL);
    
    console.log('[System] 系统启动完成');
}

main().catch(console.error);
