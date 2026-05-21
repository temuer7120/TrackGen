'use client';

import { useState, useMemo, useEffect, useRef } from 'react';
import {
  analyzeBlade,
  optimizeBlade,
  type BladeAnalysisResult,
  type OptimizationResult,
} from '@/lib/wind-sail-physics-v5';
import {
  calculateBladeQuaternion,
  getChordDirection,
  getNormalDirection,
  slerp,
  type BladeOrientation,
} from '@/lib/quaternion-utils';

/**
 * 轨道风机物理分析 - 四元数增强版 V8
 * 全屏动画布局
 */

// 默认物理参数
const DEFAULT_WIND_SPEED = 10;
const DEFAULT_BLADE_SPEED = 0;
const DEFAULT_BLADE_AREA = 12;
const DEFAULT_TRACK_RADIUS = 10;
const DEFAULT_BLADE_LENGTH = 5;

export default function QuaternionPhysicsPage() {
  // 控制参数
  const [windSpeed, setWindSpeed] = useState(DEFAULT_WIND_SPEED);
  const [bladeSpeed, setBladeSpeed] = useState(DEFAULT_BLADE_SPEED);
  const [selectedPosition, setSelectedPosition] = useState(90);
  const [showQuaternion, setShowQuaternion] = useState(true);
  const [showControls, setShowControls] = useState(true);
  
  // 四元数插值状态
  const [fromOrientation, setFromOrientation] = useState<BladeOrientation | null>(null);
  const [toOrientation, setToOrientation] = useState<BladeOrientation | null>(null);
  const [interpolationT, setInterpolationT] = useState(0);
  
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // 计算选中叶片的物理分析
  const bladeAnalysis = useMemo(() => {
    const optimal = optimizeBlade(selectedPosition, windSpeed, bladeSpeed, DEFAULT_BLADE_AREA, DEFAULT_TRACK_RADIUS);
    return analyzeBlade(
      selectedPosition,
      optimal.optimalBladeAngle,
      windSpeed,
      bladeSpeed,
      DEFAULT_BLADE_AREA,
      DEFAULT_TRACK_RADIUS,
      DEFAULT_BLADE_LENGTH
    );
  }, [selectedPosition, windSpeed, bladeSpeed]);

  // 计算选中叶片的最优参数
  const optimalResult = useMemo(() => {
    return optimizeBlade(selectedPosition, windSpeed, bladeSpeed, DEFAULT_BLADE_AREA, DEFAULT_TRACK_RADIUS);
  }, [selectedPosition, windSpeed, bladeSpeed]);

  // 计算四元数姿态
  const orientation = useMemo(() => {
    return calculateBladeQuaternion(selectedPosition, optimalResult.optimalBladeAngle);
  }, [selectedPosition, optimalResult.optimalBladeAngle]);

  // 初始化四元数插值状态
  useEffect(() => {
    const from = calculateBladeQuaternion(0, 0);
    const to = calculateBladeQuaternion(selectedPosition, optimalResult.optimalBladeAngle);
    setFromOrientation(from);
    setToOrientation(to);
    setInterpolationT(0);
  }, [selectedPosition, optimalResult.optimalBladeAngle]);

  // 自动播放SLERP动画
  useEffect(() => {
    let animationId: number;
    let startTime: number | null = null;
    const duration = 2000; // 2秒完成一次插值
    
    const animate = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const t = Math.min(1, elapsed / duration);
      setInterpolationT(t);
      
      if (t < 1) {
        animationId = requestAnimationFrame(animate);
      } else {
        // 重置并重新开始
        startTime = null;
        animationId = requestAnimationFrame(animate);
      }
    };
    
    animationId = requestAnimationFrame(animate);
    
    return () => cancelAnimationFrame(animationId);
  }, []);

  // 计算多个位置的叶片分析
  const allPositionsAnalysis = useMemo(() => {
    const results = [];
    for (let pos = 0; pos < 360; pos += 15) {
      const optimal = optimizeBlade(pos, windSpeed, bladeSpeed, DEFAULT_BLADE_AREA, DEFAULT_TRACK_RADIUS);
      const analysis = analyzeBlade(
        pos,
        optimal.optimalBladeAngle,
        windSpeed,
        bladeSpeed,
        DEFAULT_BLADE_AREA,
        DEFAULT_TRACK_RADIUS,
        DEFAULT_BLADE_LENGTH
      );
      const orient = calculateBladeQuaternion(pos, optimal.optimalBladeAngle);
      results.push({
        position: pos,
        analysis,
        optimal,
        orientation: orient,
      });
    }
    return results;
  }, [windSpeed, bladeSpeed]);

  // 响应式调整canvas尺寸
  useEffect(() => {
    const handleResize = () => {
      const container = containerRef.current;
      const canvas = canvasRef.current;
      if (!container || !canvas) return;
      
      const size = Math.min(container.clientWidth, container.clientHeight);
      canvas.width = size;
      canvas.height = size;
    };
    
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // 绘制Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    const width = canvas.width;
    const height = canvas.height;
    const centerX = width / 2;
    const centerY = height / 2;
    const scale = (width / 2 - 60) / DEFAULT_TRACK_RADIUS; // 自适应缩放
    
    // 清空
    ctx.fillStyle = '#0a0f1a';
    ctx.fillRect(0, 0, width, height);
    
    // 绘制网格
    ctx.strokeStyle = '#1a2a3a';
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= 20; i++) {
      const x = (width / 20) * i;
      const y = (height / 20) * i;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    
    // 绘制轨道
    const trackRadiusPx = DEFAULT_TRACK_RADIUS * scale;
    ctx.beginPath();
    ctx.arc(centerX, centerY, trackRadiusPx, 0, Math.PI * 2);
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 8;
    ctx.stroke();
    
    // 绘制中心圆
    ctx.beginPath();
    ctx.arc(centerX, centerY, 15, 0, Math.PI * 2);
    ctx.fillStyle = '#1e3a5f';
    ctx.fill();
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 3;
    ctx.stroke();
    
    // 绘制顺风区/逆风区标注
    ctx.font = `${Math.max(12, width / 50)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(34, 197, 94, 0.6)';
    ctx.fillText('顺风区', centerX, centerY - trackRadiusPx - 20);
    ctx.fillStyle = 'rgba(239, 68, 68, 0.6)';
    ctx.fillText('逆风区', centerX, centerY + trackRadiusPx + 30);
    
    // 绘制方向标记
    ctx.fillStyle = '#64748b';
    ctx.font = `${Math.max(14, width / 45)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('东', centerX + trackRadiusPx + 25, centerY);
    ctx.fillText('南', centerX, centerY + trackRadiusPx + 25);
    ctx.fillText('西', centerX - trackRadiusPx - 25, centerY);
    ctx.fillText('北', centerX, centerY - trackRadiusPx - 25);
    
    // 绘制风向（180°从东边来，向西吹）
    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate((180) * Math.PI / 180);
    const arrowSize = 40;
    ctx.beginPath();
    ctx.moveTo(trackRadiusPx - 20, 0);
    ctx.lineTo(trackRadiusPx - 20 - arrowSize, -arrowSize / 3);
    ctx.lineTo(trackRadiusPx - 20 - arrowSize, arrowSize / 3);
    ctx.closePath();
    ctx.fillStyle = '#f59e0b';
    ctx.fill();
    ctx.restore();
    
    // 绘制风速文字
    ctx.fillStyle = '#94a3b8';
    ctx.font = `${Math.max(12, width / 50)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(`风速: ${windSpeed.toFixed(1)} m/s`, centerX, centerY + 25);
    
    // 计算当前插值四元数
    let currentChord = orientation.chordDirection;
    let currentNormal = orientation.normalDirection;
    if (fromOrientation && toOrientation) {
      const interpolated = slerp(fromOrientation.quaternion, toOrientation.quaternion, interpolationT);
      currentChord = getChordDirection(interpolated);
      currentNormal = getNormalDirection(interpolated);
    }
    
    // 绘制所有叶片
    allPositionsAnalysis.forEach((item, index) => {
      const posRad = (item.position * Math.PI) / 180;
      const bladeX = centerX + trackRadiusPx * Math.cos(posRad);
      const bladeY = centerY + trackRadiusPx * Math.sin(posRad);
      const isSelected = Math.abs(item.position - selectedPosition) < 8;
      
      const chord = item.orientation.chordDirection;
      const len = 25;
      
      ctx.save();
      ctx.translate(bladeX, bladeY);
      
      let bladeColor: string;
      if (item.analysis.torque > 10) {
        bladeColor = '#22c55e';
      } else if (item.analysis.torque > 0) {
        bladeColor = '#4ade80';
      } else if (item.analysis.torque > -10) {
        bladeColor = '#f87171';
      } else {
        bladeColor = '#ef4444';
      }
      
      // 绘制叶片线
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(chord.x * len, chord.y * len);
      ctx.strokeStyle = isSelected ? '#fbbf24' : bladeColor;
      ctx.lineWidth = isSelected ? 5 : 3;
      ctx.stroke();
      
      // 绘制支点
      ctx.beginPath();
      ctx.arc(0, 0, isSelected ? 8 : 5, 0, Math.PI * 2);
      ctx.fillStyle = isSelected ? '#fbbf24' : bladeColor;
      ctx.fill();
      
      // 绘制扭矩值（选中的）
      if (isSelected) {
        ctx.fillStyle = '#fbbf24';
        ctx.font = `bold ${Math.max(11, width / 55)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(`扭矩: ${item.analysis.torque.toFixed(1)}`, 0, -20);
        ctx.fillText(`攻角: ${item.analysis.attackAngle.toFixed(1)}°`, 0, -35);
      }
      
      ctx.restore();
    });
    
    // 绘制选中叶片的法向力方向
    const selectedPosRad = (selectedPosition * Math.PI) / 180;
    const selectedBladeX = centerX + trackRadiusPx * Math.cos(selectedPosRad);
    const selectedBladeY = centerY + trackRadiusPx * Math.sin(selectedPosRad);
    
    const normalLen = 60;
    ctx.beginPath();
    ctx.moveTo(selectedBladeX, selectedBladeY);
    ctx.lineTo(selectedBladeX + currentNormal.x * normalLen, selectedBladeY + currentNormal.y * normalLen);
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    
    // 绘制图例
    const fontSize = Math.max(12, width / 50);
    ctx.fillStyle = '#f1f5f9';
    ctx.font = `bold ${fontSize}px sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText('四元数增强物理模型 V8', 20, 30);
    
    ctx.font = `${fontSize - 2}px sans-serif`;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('● 绿色: 正扭矩 | 红色: 负扭矩 | 黄色: 选中', 20, 50);
    ctx.fillText('蓝色虚线: 法向力方向', 20, 70);
    
    // 绘制四元数信息面板
    if (showQuaternion) {
      const panelWidth = 220;
      const panelHeight = 120;
      const panelX = 20;
      const panelY = 90;
      
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(panelX, panelY, panelWidth, panelHeight);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      ctx.strokeRect(panelX, panelY, panelWidth, panelHeight);
      
      ctx.fillStyle = '#f1f5f9';
      ctx.font = `bold ${fontSize}px monospace`;
      ctx.fillText('四元数姿态', panelX + 15, panelY + 25);
      
      const q = orientation.quaternion;
      ctx.fillStyle = '#22d3ee';
      ctx.font = `${fontSize - 2}px monospace`;
      ctx.fillText(`w: ${q.w.toFixed(4)}`, panelX + 15, panelY + 50);
      ctx.fillText(`x: ${q.x.toFixed(4)}`, panelX + 15, panelY + 70);
      ctx.fillText(`y: ${q.y.toFixed(4)}`, panelX + 15, panelY + 90);
      ctx.fillText(`z: ${q.z.toFixed(4)}`, panelX + 15, panelY + 110);
    }
    
    // 绘制SLERP进度
    const slerpBarWidth = 200;
    const slerpBarHeight = 20;
    const slerpBarX = width - slerpBarWidth - 20;
    const slerpBarY = 30;
    
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(slerpBarX - 10, slerpBarY - 25, slerpBarWidth + 20, slerpBarHeight + 45);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.strokeRect(slerpBarX - 10, slerpBarY - 25, slerpBarWidth + 20, slerpBarHeight + 45);
    
    ctx.fillStyle = '#f1f5f9';
    ctx.font = `bold ${fontSize - 2}px sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText('SLERP 插值进度', slerpBarX, slerpBarY - 8);
    
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(slerpBarX, slerpBarY, slerpBarWidth, slerpBarHeight);
    
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(slerpBarX, slerpBarY, slerpBarWidth * interpolationT, slerpBarHeight);
    
    ctx.fillStyle = '#fff';
    ctx.font = `${fontSize - 2}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(`${(interpolationT * 100).toFixed(0)}%`, slerpBarX + slerpBarWidth / 2, slerpBarY + 15);

  }, [allPositionsAnalysis, selectedPosition, orientation, showQuaternion, windSpeed, interpolationT, fromOrientation, toOrientation]);

  // 渲染悬浮控制面板
  const renderControlPanel = () => (
    <div className="absolute bottom-6 left-6 bg-slate-900/90 backdrop-blur-sm rounded-xl border border-slate-700 p-5 w-80">
      <h3 className="text-white text-sm font-semibold mb-4">参数控制</h3>
      
      <div className="space-y-4">
        {/* 风速 */}
        <div>
          <div className="flex justify-between text-xs mb-1">
            <span className="text-slate-300">风速</span>
            <span className="text-blue-400">{windSpeed.toFixed(1)} m/s</span>
          </div>
          <input type="range" min="0" max="25" step="0.5" value={windSpeed} 
            onChange={(e) => setWindSpeed(parseFloat(e.target.value))}
            className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500" />
        </div>

        {/* 叶片速度 */}
        <div>
          <div className="flex justify-between text-xs mb-1">
            <span className="text-slate-300">叶片速度</span>
            <span className="text-blue-400">{bladeSpeed.toFixed(1)} m/s</span>
          </div>
          <input type="range" min="0" max="10" step="0.5" value={bladeSpeed}
            onChange={(e) => setBladeSpeed(parseFloat(e.target.value))}
            className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500" />
        </div>

        {/* 位置角 */}
        <div>
          <div className="flex justify-between text-xs mb-1">
            <span className="text-slate-300">分析位置角</span>
            <span className="text-yellow-400">{selectedPosition}°</span>
          </div>
          <input type="range" min="0" max="345" step="15" value={selectedPosition}
            onChange={(e) => setSelectedPosition(parseInt(e.target.value))}
            className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-yellow-500" />
        </div>
      </div>
    </div>
  );

  // 渲染悬浮详情面板
  const renderDetailPanel = () => (
    <div className="absolute bottom-6 right-6 bg-slate-900/90 backdrop-blur-sm rounded-xl border border-slate-700 p-5 w-80">
      <h3 className="text-white text-sm font-semibold mb-3">选中叶片详情</h3>
      
      <div className="space-y-2 text-xs">
        <div className="flex justify-between">
          <span className="text-slate-400">位置角</span>
          <span className="text-blue-400">{selectedPosition}°</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">叶面角</span>
          <span className="text-green-400">{optimalResult.optimalBladeAngle.toFixed(1)}°</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">弦线方向</span>
          <span className="text-cyan-400">{optimalResult.optimalChordAngle.toFixed(1)}°</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">攻角</span>
          <span className="text-yellow-400">{bladeAnalysis.attackAngle.toFixed(1)}°</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">扭矩</span>
          <span className={bladeAnalysis.torque > 0 ? 'text-green-400' : 'text-red-400'}>
            {bladeAnalysis.torque.toFixed(2)} N·m
          </span>
        </div>
      </div>
      
      <div className="mt-3 pt-3 border-t border-slate-700">
        <div className="text-xs text-slate-400 mb-1">弦线向量</div>
        <div className="text-xs font-mono text-cyan-400">
          ({orientation.chordDirection.x.toFixed(3)}, {orientation.chordDirection.y.toFixed(3)}, {orientation.chordDirection.z.toFixed(3)})
        </div>
      </div>
    </div>
  );

  return (
    <div ref={containerRef} className="fixed inset-0 bg-slate-950 overflow-hidden">
      {/* 全屏Canvas */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full cursor-crosshair"
        onClick={(e) => {
          const canvas = canvasRef.current;
          if (!canvas) return;
          
          const rect = canvas.getBoundingClientRect();
          const scaleX = canvas.width / rect.width;
          const scaleY = canvas.height / rect.height;
          const mx = (e.clientX - rect.left) * scaleX;
          const my = (e.clientY - rect.top) * scaleY;
          const cx = canvas.width / 2;
          const cy = canvas.height / 2;
          
          const dx = mx - cx;
          const dy = my - cy;
          let angle = Math.atan2(dy, dx) * 180 / Math.PI;
          if (angle < 0) angle += 360;
          
          const step = 15;
          const nearestPos = Math.round(angle / step) * step;
          setSelectedPosition(nearestPos % 360);
        }}
      />
      
      {/* 顶部标题栏 */}
      <div className="absolute top-0 left-0 right-0 h-14 bg-gradient-to-b from-slate-950/90 to-transparent flex items-center px-6">
        <h1 className="text-white text-lg font-bold">
          轨道式风力发电机 · 四元数增强物理模型 V8
        </h1>
        <div className="ml-auto flex items-center gap-4">
          <button
            onClick={() => setShowQuaternion(!showQuaternion)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              showQuaternion 
                ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/50' 
                : 'bg-slate-800/50 text-slate-400 border border-slate-700'
            }`}
          >
            四元数信息
          </button>
          <button
            onClick={() => setShowControls(!showControls)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              showControls 
                ? 'bg-blue-500/20 text-blue-400 border border-blue-500/50' 
                : 'bg-slate-800/50 text-slate-400 border border-slate-700'
            }`}
          >
            控制面板
          </button>
        </div>
      </div>
      
      {/* 控制面板 */}
      {showControls && renderControlPanel()}
      
      {/* 详情面板 */}
      {showControls && renderDetailPanel()}
      
      {/* 底部说明 */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-slate-900/80 backdrop-blur-sm rounded-xl border border-slate-700/50 px-6 py-3">
        <div className="flex items-center gap-6 text-xs text-slate-400">
          <span>
            <span className="text-green-400">●</span> 正扭矩（推动旋转）
          </span>
          <span>
            <span className="text-red-400">●</span> 负扭矩（阻碍旋转）
          </span>
          <span>
            <span className="text-yellow-400">●</span> 选中叶片
          </span>
          <span>
            <span className="text-blue-400">- -</span> 法向力方向
          </span>
        </div>
      </div>
    </div>
  );
}
