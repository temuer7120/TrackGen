/**
 * 系统模拟器 - 在没有硬件的情况下模拟整个系统运行
 */

const WebSocket = require('ws');
const http = require('http');
const fs = require('fs');
const path = require('path');

// ==================== 配置 ====================

const CONFIG = {
    HOST_ID: '01',
    SLAVE_COUNT: 14,
    HEARTBEAT_INTERVAL: 5000,
    STATUS_INTERVAL: 1000,
    SIMULATION_INTERVAL: 100
};

// ==================== 模拟数据 ====================

let simState = {
    // 系统状态
    mode: 'stopped', // stopped, running, dancing
    windSpeed: 12.5,
    windDirection: 180,
    powerLevel: 100,
    
    // 跳舞状态
    danceId: 1,
    danceFrame: 0,
    dancePlaying: false,
    
    // 从机状态
    slaves: [],
    
    // 统计数据
    totalPower: 0,
    totalEnergy: 0,
    uptime: 0
};

// ==================== 跳舞动作库 ====================

const DANCES = {
    1: { name: '波浪', frames: 24 },
    2: { name: '同步', frames: 18 },
    3: { name: '拍手', frames: 20 },
    4: { name: '旋转', frames: 12 },
    5: { name: '心形', frames: 14 },
    6: { name: '圆形', frames: 18 },
    7: { name: '招手', frames: 19 },
    8: { name: '呼吸', frames: 20 },
    9: { name: '闪烁', frames: 21 },
    10: { name: '随机', frames: 17 }
};

// ==================== 初始化从机 ====================

function initSlaves() {
    simState.slaves = [];
    for (let i = 1; i <= CONFIG.SLAVE_COUNT; i++) {
        const positionAngle = ((i - 1) * 360 / CONFIG.SLAVE_COUNT);
        simState.slaves.push({
            id: i.toString().padStart(2, '0'),
            online: true,
            status: 'stopped',
            position: positionAngle,
            bladeAngle: 0,
            axisAngle: 0,
            voltage: 220,
            current: 0,
            power: 0,
            errorCode: 0
        });
    }
}

// ==================== 计算叶片角度 ====================

function calculateBladeAngles() {
    const windRad = (simState.windDirection * Math.PI) / 180;
    
    simState.slaves.forEach((slave, index) => {
        if (simState.mode === 'running') {
            // 基于物理模型计算角度
            const posRad = (slave.position * Math.PI) / 180;
            const relativeAngle = Math.abs(Math.sin((posRad - windRad)));
            
            // 最佳攻角约30度
            const optimalAngle = 30 * relativeAngle;
            const bladeAngle = Math.round(optimalAngle * 10); // 0.1度
            
            // 模拟平滑过渡
            const diff = bladeAngle - slave.bladeAngle;
            slave.bladeAngle += diff * 0.1;
            
            // 模拟发电
            const efficiency = 0.5 + 0.5 * relativeAngle;
            slave.power = Math.round(simState.windSpeed * 5 * efficiency);
            slave.current = Math.round(slave.power / 220 * 10);
            
        } else if (simState.mode === 'stopped') {
            slave.bladeAngle *= 0.9;
            slave.power = 0;
            slave.current = 0;
        }
    });
}

// ==================== 更新跳舞状态 ====================

function updateDance() {
    if (!simState.dancePlaying || simState.mode !== 'dancing') return;
    
    const dance = DANCES[simState.danceId];
    if (!dance) return;
    
    // 根据跳舞ID计算各从机角度
    const frame = simState.danceFrame;
    
    simState.slaves.forEach((slave, index) => {
        const posAngle = slave.position;
        
        switch (simState.danceId) {
            case 1: // 波浪
                const wavePhase = ((posAngle / 360) * Math.PI * 2 + frame * 0.3);
                slave.bladeAngle = Math.sin(wavePhase) * 90 * 10;
                break;
                
            case 2: // 同步
                const syncPhase = (frame * 0.2) % (Math.PI * 2);
                slave.bladeAngle = Math.sin(syncPhase) * 90 * 10;
                break;
                
            case 3: // 拍手
                const clapPhase = (frame * 0.4) % (Math.PI * 2);
                slave.bladeAngle = Math.abs(Math.sin(clapPhase)) > 0.7 ? 60 * 10 : 0;
                break;
                
            case 4: // 旋转
                const spinAngle = (frame * 30 + index * 25) % 360;
                slave.bladeAngle = spinAngle * 10;
                break;
                
            case 5: // 心形
                const heartT = (frame * 0.1 + index * 0.5) % (Math.PI * 2);
                const heartX = 16 * Math.pow(Math.sin(heartT), 3);
                const heartY = 13 * Math.cos(heartT) - 5 * Math.cos(2 * heartT) 
                             - 2 * Math.cos(3 * heartT) - Math.cos(4 * heartT);
                slave.bladeAngle = (heartX + heartY) * 5;
                break;
                
            case 6: // 圆形
                const circleAngle = (frame * 0.2 + index * 25) % 360;
                slave.bladeAngle = circleAngle * 10;
                break;
                
            case 7: // 招手
                const waveTime = frame * 0.3;
                const baseWave = Math.sin(waveTime) * 30;
                const fastWave = Math.sin(waveTime * 3) * 15;
                slave.bladeAngle = (baseWave + fastWave) * 10;
                break;
                
            case 8: // 呼吸
                const breathPhase = (frame * 0.1) % (Math.PI * 2);
                slave.bladeAngle = (Math.sin(breathPhase) + 1) * 45 * 10;
                break;
                
            case 9: // 闪烁
                const flashOn = Math.floor(frame / 2) % 2 === 0;
                slave.bladeAngle = flashOn ? 180 * 10 : 0;
                break;
                
            case 10: // 随机
                const randomSeed = (frame * 17 + index * 31) % 360;
                slave.bladeAngle = Math.sin(randomSeed * 0.1) * 90 * 10;
                break;
        }
        
        // 跳舞时模拟小功率发电
        slave.power = Math.abs(slave.bladeAngle) > 100 ? Math.round(Math.random() * 100 + 50) : 10;
        slave.current = Math.round(slave.power / 220 * 10);
    });
}

// ==================== 更新统计数据 ====================

function updateStats() {
    simState.totalPower = simState.slaves.reduce((sum, s) => sum + s.power, 0);
    
    // 累积能量 (Wh)
    const dt = CONFIG.SIMULATION_INTERVAL / 1000 / 3600; // 转换为小时
    simState.totalEnergy += simState.totalPower * dt;
    
    // 更新在线状态 (模拟偶尔掉线)
    if (Math.random() < 0.01) {
        const randomSlave = simState.slaves[Math.floor(Math.random() * simState.slaves.length)];
        randomSlave.online = !randomSlave.online;
    }
}

// ==================== 模拟运行循环 ====================

function simulationLoop() {
    // 更新风速和风向 (缓慢变化)
    if (simState.mode === 'running') {
        simState.windSpeed += (Math.random() - 0.5) * 0.5;
        simState.windSpeed = Math.max(3, Math.min(25, simState.windSpeed));
        
        simState.windDirection += (Math.random() - 0.5) * 2;
        if (simState.windDirection < 0) simState.windDirection += 360;
        if (simState.windDirection >= 360) simState.windDirection -= 360;
    }
    
    // 计算角度
    calculateBladeAngles();
    
    // 更新跳舞
    if (simState.dancePlaying) {
        simState.danceFrame++;
        const dance = DANCES[simState.danceId];
        if (simState.danceFrame >= dance.frames * 10) {
            simState.danceFrame = 0; // 循环
        }
        updateDance();
    }
    
    // 更新统计
    updateStats();
    
    // 更新时间
    simState.uptime += CONFIG.SIMULATION_INTERVAL;
}

// ==================== WebSocket服务器 ====================

let wss;
let clients = [];

function startWebSocketServer(port) {
    wss = new WebSocket.Server({ port });
    
    console.log(`[模拟器] WebSocket服务器启动在端口 ${port}`);
    
    wss.on('connection', (ws) => {
        console.log('[模拟器] 客户端连接');
        clients.push(ws);
        
        // 发送初始状态
        ws.send(JSON.stringify({
            type: 'init',
            data: {
                hostId: CONFIG.HOST_ID,
                slaveCount: CONFIG.SLAVE_COUNT,
                state: simState
            }
        }));
        
        ws.on('message', (message) => {
            try {
                const cmd = JSON.parse(message);
                handleCommand(cmd);
                
                // 广播状态更新
                broadcastState();
            } catch (e) {
                console.error('[模拟器] 解析命令失败:', e);
            }
        });
        
        ws.on('close', () => {
            console.log('[模拟器] 客户端断开');
            clients = clients.filter(c => c !== ws);
        });
    });
}

// ==================== 处理控制命令 ====================

function handleCommand(cmd) {
    console.log('[模拟器] 收到命令:', cmd);
    
    switch (cmd.type) {
        case 'start':
            simState.mode = 'running';
            simState.slaves.forEach(s => s.status = 'running');
            break;
            
        case 'stop':
            simState.mode = 'stopped';
            simState.dancePlaying = false;
            simState.slaves.forEach(s => {
                s.status = 'stopped';
                s.power = 0;
            });
            break;
            
        case 'maintenance':
            simState.mode = 'maintenance';
            simState.slaves.forEach(s => s.status = 'maintenance');
            break;
            
        case 'dance':
            simState.mode = 'dancing';
            simState.danceId = cmd.danceId || 1;
            simState.danceFrame = 0;
            simState.dancePlaying = true;
            simState.slaves.forEach(s => s.status = 'dancing');
            break;
            
        case 'stopDance':
            simState.dancePlaying = false;
            simState.mode = 'stopped';
            break;
            
        case 'setWind':
            simState.windSpeed = cmd.windSpeed || 12.5;
            simState.windDirection = cmd.windDirection || 180;
            break;
            
        case 'setPower':
            simState.powerLevel = cmd.powerLevel || 100;
            break;
    }
}

// ==================== 广播状态 ====================

function broadcastState() {
    const message = JSON.stringify({
        type: 'stateUpdate',
        data: simState
    });
    
    clients.forEach(ws => {
        if (ws.readyState === WebSocket.OPEN) {
            ws.send(message);
        }
    });
}

// ==================== HTTP服务器 (Web界面) ====================

function startHttpServer(port) {
    const server = http.createServer((req, res) => {
        if (req.url === '/' || req.url === '/index.html') {
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(getWebInterface());
        } else if (req.url === '/api/state') {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(simState));
        } else if (req.url === '/api/slaves') {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(simState.slaves));
        } else {
            res.writeHead(404);
            res.end('Not Found');
        }
    });
    
    server.listen(port, () => {
        console.log(`[模拟器] HTTP服务器启动在 http://localhost:${port}`);
    });
}

// ==================== Web界面 ====================

function getWebInterface() {
    return `
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>轨道式风力发电机 - 模拟器</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
            font-family: 'Segoe UI', Arial, sans-serif;
            background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
            color: #eee;
            min-height: 100vh;
            padding: 20px;
        }
        .container { max-width: 1400px; margin: 0 auto; }
        h1 {
            text-align: center;
            color: #4ecdc4;
            margin-bottom: 10px;
            font-size: 2em;
        }
        .subtitle {
            text-align: center;
            color: #888;
            margin-bottom: 30px;
        }
        .grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
            gap: 20px;
            margin-bottom: 20px;
        }
        .card {
            background: rgba(255,255,255,0.05);
            border-radius: 15px;
            padding: 20px;
            border: 1px solid rgba(255,255,255,0.1);
        }
        .card h2 {
            color: #4ecdc4;
            margin-bottom: 15px;
            font-size: 1.2em;
            border-bottom: 1px solid rgba(78,205,196,0.3);
            padding-bottom: 10px;
        }
        .status-bar {
            display: flex;
            gap: 20px;
            margin-bottom: 20px;
            flex-wrap: wrap;
        }
        .status-item {
            background: rgba(78,205,196,0.1);
            padding: 15px 25px;
            border-radius: 10px;
            text-align: center;
            flex: 1;
            min-width: 150px;
        }
        .status-item.online { border-left: 4px solid #4ecdc4; }
        .status-item.warning { border-left: 4px solid #ffe66d; }
        .status-item.error { border-left: 4px solid #ff6b6b; }
        .status-label { font-size: 0.9em; color: #888; }
        .status-value { font-size: 1.8em; font-weight: bold; color: #fff; }
        .btn-group {
            display: flex;
            gap: 10px;
            flex-wrap: wrap;
            margin-bottom: 20px;
        }
        .btn {
            padding: 12px 24px;
            border: none;
            border-radius: 8px;
            cursor: pointer;
            font-size: 1em;
            font-weight: bold;
            transition: all 0.3s;
        }
        .btn-start { background: #4ecdc4; color: #1a1a2e; }
        .btn-stop { background: #ff6b6b; color: #fff; }
        .btn-dance { background: #ffe66d; color: #1a1a2e; }
        .btn:hover { transform: translateY(-2px); box-shadow: 0 5px 15px rgba(0,0,0,0.3); }
        .btn:active { transform: translateY(0); }
        .btn:disabled { opacity: 0.5; cursor: not-allowed; }
        
        /* 3D可视化 */
        .visualizer {
            width: 100%;
            height: 400px;
            background: rgba(0,0,0,0.3);
            border-radius: 10px;
            position: relative;
            overflow: hidden;
        }
        .track {
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            width: 300px;
            height: 300px;
            border: 3px solid #4ecdc4;
            border-radius: 50%;
        }
        .blade {
            position: absolute;
            width: 8px;
            height: 140px;
            background: linear-gradient(to top, #4ecdc4, #45b7aa);
            border-radius: 4px;
            transform-origin: bottom center;
            left: calc(50% - 4px);
            top: calc(50% - 140px);
            transition: transform 0.1s;
        }
        .blade::after {
            content: '';
            position: absolute;
            bottom: -10px;
            left: -6px;
            width: 20px;
            height: 20px;
            background: #4ecdc4;
            border-radius: 50%;
        }
        .wind-arrow {
            position: absolute;
            top: 20px;
            left: 50%;
            transform: translateX(-50%);
            font-size: 2em;
            color: #87ceeb;
        }
        .stats {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 10px;
            margin-top: 20px;
        }
        .stat {
            background: rgba(0,0,0,0.2);
            padding: 10px;
            border-radius: 8px;
            text-align: center;
        }
        .stat-label { font-size: 0.8em; color: #888; }
        .stat-value { font-size: 1.2em; color: #4ecdc4; }
        
        /* 跳舞控制 */
        .dance-grid {
            display: grid;
            grid-template-columns: repeat(5, 1fr);
            gap: 10px;
        }
        .dance-btn {
            padding: 15px 10px;
            background: rgba(255,255,255,0.1);
            border: 1px solid rgba(255,255,255,0.2);
            border-radius: 8px;
            cursor: pointer;
            text-align: center;
            transition: all 0.3s;
        }
        .dance-btn:hover {
            background: rgba(78,205,196,0.2);
            border-color: #4ecdc4;
        }
        .dance-btn.active {
            background: rgba(78,205,196,0.3);
            border-color: #4ecdc4;
        }
        .dance-icon { font-size: 2em; margin-bottom: 5px; }
        .dance-name { font-size: 0.9em; }
        
        /* 3D Canvas */
        .canvas-container {
            width: 100%;
            height: 350px;
            background: #000;
            border-radius: 10px;
        }
        
        /* 进度条 */
        .progress-bar {
            height: 20px;
            background: rgba(255,255,255,0.1);
            border-radius: 10px;
            overflow: hidden;
            margin-top: 15px;
        }
        .progress-fill {
            height: 100%;
            background: linear-gradient(90deg, #4ecdc4, #45b7aa);
            transition: width 0.1s;
        }
        .progress-text {
            text-align: center;
            margin-top: 5px;
            font-size: 0.9em;
            color: #888;
        }
        
        /* 滑车列表 */
        .slave-list {
            max-height: 300px;
            overflow-y: auto;
        }
        .slave-item {
            display: flex;
            align-items: center;
            padding: 10px;
            background: rgba(0,0,0,0.2);
            border-radius: 8px;
            margin-bottom: 8px;
        }
        .slave-id { font-weight: bold; width: 60px; }
        .slave-status { 
            width: 10px; 
            height: 10px; 
            border-radius: 50%; 
            margin-right: 10px;
        }
        .slave-status.online { background: #4ecdc4; }
        .slave-status.offline { background: #ff6b6b; }
        .slave-angle { flex: 1; text-align: right; color: #888; }
        .slave-power { 
            width: 80px; 
            text-align: right; 
            color: #ffe66d;
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>🌊 轨道式风力发电机控制系统</h1>
        <p class="subtitle">模拟器模式 - 无需硬件即可体验系统功能</p>
        
        <div class="status-bar">
            <div class="status-item online" id="sysStatus">
                <div class="status-label">系统状态</div>
                <div class="status-value" id="statusText">停止</div>
            </div>
            <div class="status-item online">
                <div class="status-label">风速 (m/s)</div>
                <div class="status-value" id="windSpeed">12.5</div>
            </div>
            <div class="status-item online">
                <div class="status-label">风向 (°)</div>
                <div class="status-value" id="windDirection">180</div>
            </div>
            <div class="status-item online">
                <div class="status-label">总功率 (W)</div>
                <div class="status-value" id="totalPower">0</div>
            </div>
            <div class="status-item online">
                <div class="status-label">在线从机</div>
                <div class="status-value" id="onlineCount">14/14</div>
            </div>
        </div>
        
        <div class="grid">
            <div class="card">
                <h2>🎛️ 控制面板</h2>
                <div class="btn-group">
                    <button class="btn btn-start" onclick="sendCommand('start')">▶ 启动</button>
                    <button class="btn btn-stop" onclick="sendCommand('stop')">■ 停止</button>
                    <button class="btn btn-start" onclick="sendCommand('maintenance')">🔧 维护</button>
                </div>
                <div>
                    <label>风速: <span id="windSpeedSliderVal">12.5</span> m/s</label>
                    <input type="range" min="3" max="25" value="12.5" 
                           style="width:100%" onchange="setWind(this.value)">
                </div>
            </div>
            
            <div class="card">
                <h2>🎭 跳舞控制</h2>
                <div class="dance-grid" id="danceGrid"></div>
                <div class="btn-group" style="margin-top:15px">
                    <button class="btn btn-dance" id="btnDance" onclick="startDance()">🎵 开始跳舞</button>
                    <button class="btn btn-stop" onclick="sendCommand('stopDance')">⏹ 停止跳舞</button>
                </div>
                <div class="progress-bar">
                    <div class="progress-fill" id="danceProgress" style="width:0%"></div>
                </div>
                <div class="progress-text" id="danceProgressText">选择舞蹈动作</div>
            </div>
        </div>
        
        <div class="grid">
            <div class="card">
                <h2>🎬 3D可视化</h2>
                <div class="canvas-container">
                    <canvas id="canvas" width="100%" height="100%"></canvas>
                </div>
            </div>
            
            <div class="card">
                <h2>📊 从机状态</h2>
                <div class="slave-list" id="slaveList"></div>
            </div>
        </div>
    </div>
    
    <script>
        let ws;
        let selectedDance = 1;
        let animationId;
        
        const dances = [
            { id: 1, name: '波浪', icon: '🌊' },
            { id: 2, name: '同步', icon: '╬' },
            { id: 3, name: '拍手', icon: '👏' },
            { id: 4, name: '旋转', icon: '🔄' },
            { id: 5, name: '心形', icon: '❤️' },
            { id: 6, name: '圆形', icon: '⭕' },
            { id: 7, name: '招手', icon: '👋' },
            { id: 8, name: '呼吸', icon: '💨' },
            { id: 9, name: '闪烁', icon: '⚡' },
            { id: 10, name: '随机', icon: '❓' }
        ];
        
        // 初始化跳舞按钮
        function initDanceButtons() {
            const grid = document.getElementById('danceGrid');
            dances.forEach(d => {
                const btn = document.createElement('div');
                btn.className = 'dance-btn' + (d.id === 1 ? ' active' : '');
                btn.innerHTML = '<div class="dance-icon">' + d.icon + '</div><div class="dance-name">' + d.name + '</div>';
                btn.onclick = () => selectDance(d.id);
                grid.appendChild(btn);
            });
        }
        
        function selectDance(id) {
            selectedDance = id;
            document.querySelectorAll('.dance-btn').forEach((btn, i) => {
                btn.classList.toggle('active', dances[i].id === id);
            });
        }
        
        function startDance() {
            sendCommand('dance', { danceId: selectedDance });
        }
        
        function sendCommand(type, data = {}) {
            if (ws && ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ type, ...data }));
            }
        }
        
        function setWind(value) {
            document.getElementById('windSpeedSliderVal').textContent = value;
            sendCommand('setWind', { windSpeed: parseFloat(value) });
        }
        
        function updateUI(state) {
            // 状态
            const statusMap = { stopped: '停止', running: '运行中', dancing: '跳舞中', maintenance: '维护' };
            document.getElementById('statusText').textContent = statusMap[state.mode] || '停止';
            document.getElementById('windSpeed').textContent = state.windSpeed.toFixed(1);
            document.getElementById('windDirection').textContent = Math.round(state.windDirection);
            document.getElementById('totalPower').textContent = Math.round(state.totalPower);
            
            // 在线从机数
            const online = state.slaves.filter(s => s.online).length;
            document.getElementById('onlineCount').textContent = online + '/' + state.slaves.length;
            
            // 跳舞进度
            if (state.mode === 'dancing') {
                const dance = dances.find(d => d.id === state.danceId) || dances[0];
                const progress = (state.danceFrame / (dance.frames * 10)) * 100;
                document.getElementById('danceProgress').style.width = progress + '%';
                document.getElementById('danceProgressText').textContent = 
                    dance.name + ' - 帧 ' + state.danceFrame + '/' + (dance.frames * 10);
            }
            
            // 更新从机列表
            updateSlaveList(state.slaves);
        }
        
        function updateSlaveList(slaves) {
            const list = document.getElementById('slaveList');
            list.innerHTML = slaves.map(s => '
                <div class="slave-item">
                    <span class="slave-status ' + (s.online ? 'online' : 'offline') + '"></span>
                    <span class="slave-id">从机' + s.id + '</span>
                    <span class="slave-power">' + Math.round(s.power) + 'W</span>
                    <span class="slave-angle">' + (s.bladeAngle / 10).toFixed(1) + '°</span>
                </div>
            ').join('');
        }
        
        // 3D Canvas
        let canvas, ctx;
        let blades = [];
        
        function initCanvas() {
            canvas = document.getElementById('canvas');
            ctx = canvas.getContext('2d');
            resizeCanvas();
            window.addEventListener('resize', resizeCanvas);
        }
        
        function resizeCanvas() {
            canvas.width = canvas.parentElement.clientWidth;
            canvas.height = canvas.parentElement.clientHeight;
        }
        
        function drawVisualization(state) {
            ctx.fillStyle = '#000';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            const cx = canvas.width / 2;
            const cy = canvas.height / 2;
            const radius = Math.min(cx, cy) * 0.4;
            
            // 绘制轨道
            ctx.strokeStyle = '#4ecdc4';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(cx, cy, radius, 0, Math.PI * 2);
            ctx.stroke();
            
            // 绘制支柱
            const pillarCount = 7;
            for (let i = 0; i < pillarCount; i++) {
                const angle = (i * 360 / pillarCount - 90) * Math.PI / 180;
                const x = cx + Math.cos(angle) * radius;
                const y = cy + Math.sin(angle) * radius;
                
                ctx.fillStyle = '#333';
                ctx.beginPath();
                ctx.arc(x, y, 15, 0, Math.PI * 2);
                ctx.fill();
                
                ctx.fillStyle = '#4ecdc4';
                ctx.beginPath();
                ctx.arc(x, y, 10, 0, Math.PI * 2);
                ctx.fill();
            }
            
            // 绘制风向
            const windRad = (state.windDirection * Math.PI) / 180;
            ctx.fillStyle = '#87ceeb';
            ctx.font = '24px Arial';
            ctx.fillText('→', cx - Math.cos(windRad) * 80, cy + Math.sin(windRad) * 80 + 8);
            
            // 绘制叶片
            state.slaves.forEach((slave, i) => {
                if (!slave.online) return;
                
                const posRad = (slave.position * Math.PI) / 180 - Math.PI / 2;
                const x = cx + Math.cos(posRad) * radius;
                const y = cy + Math.sin(posRad) * radius;
                
                const bladeAngle = (slave.bladeAngle / 10) * Math.PI / 180;
                const totalAngle = posRad + bladeAngle;
                
                ctx.save();
                ctx.translate(x, y);
                ctx.rotate(totalAngle);
                
                // 叶片
                const gradient = ctx.createLinearGradient(0, 0, 0, -radius * 0.8);
                gradient.addColorStop(0, '#4ecdc4');
                gradient.addColorStop(1, '#45b7aa');
                ctx.fillStyle = gradient;
                ctx.fillRect(-4, -radius * 0.8, 8, radius * 0.8);
                
                // 叶片尖端
                ctx.fillStyle = '#fff';
                ctx.beginPath();
                ctx.arc(0, -radius * 0.8, 6, 0, Math.PI * 2);
                ctx.fill();
                
                ctx.restore();
                
                // 功率指示
                if (state.mode === 'running' || state.mode === 'dancing') {
                    ctx.fillStyle = '#ffe66d';
                    ctx.font = '10px Arial';
                    ctx.fillText(Math.round(slave.power) + 'W', x + 20, y + 4);
                }
            });
            
            // 中心
            ctx.fillStyle = '#4ecdc4';
            ctx.beginPath();
            ctx.arc(cx, cy, 20, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#1a1a2e';
            ctx.beginPath();
            ctx.arc(cx, cy, 12, 0, Math.PI * 2);
            ctx.fill();
        }
        
        function animate() {
            fetch('/api/state')
                .then(r => r.json())
                .then(state => {
                    updateUI(state);
                    drawVisualization(state);
                });
            animationId = requestAnimationFrame(animate);
        }
        
        // 连接WebSocket
        function connect() {
            ws = new WebSocket('ws://' + location.host.replace('/index.html','') + ':8080');
            
            ws.onopen = () => console.log('已连接模拟器');
            ws.onmessage = (e) => {
                const msg = JSON.parse(e.data);
                if (msg.type === 'stateUpdate') {
                    updateUI(msg.data);
                }
            };
            ws.onclose = () => {
                console.log('断开连接，3秒后重连...');
                setTimeout(connect, 3000);
            };
        }
        
        // 初始化
        initDanceButtons();
        initCanvas();
        animate();
        connect();
    </script>
</body>
</html>
    `;
}

// ==================== 主程序 ====================

function main() {
    const PORT = process.env.PORT || 5000;
    const WS_PORT = 8080;
    
    // 初始化
    initSlaves();
    
    // 启动服务器
    startHttpServer(PORT);
    startWebSocketServer(WS_PORT);
    
    // 启动模拟循环
    setInterval(simulationLoop, CONFIG.SIMULATION_INTERVAL);
    
    // 状态广播
    setInterval(broadcastState, CONFIG.STATUS_INTERVAL);
    
    console.log('═'.repeat(60));
    console.log('  轨道式风力发电机系统模拟器');
    console.log('═'.repeat(60));
    console.log('');
    console.log('  访问地址: http://localhost:' + PORT);
    console.log('  WebSocket: ws://localhost:' + WS_PORT);
    console.log('');
    console.log('  从机数量: ' + CONFIG.SLAVE_COUNT);
    console.log('  通信协议: LoRa模拟');
    console.log('');
    console.log('  按 Ctrl+C 退出');
    console.log('');
}

// 运行
main();
