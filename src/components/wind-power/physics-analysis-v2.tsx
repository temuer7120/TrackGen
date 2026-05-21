'use client';

import { useEffect, useRef, useCallback, useState } from 'react';
import {
  analyzeBlade,
  findOptimalBladeAngle,
  analyzeOrbitalTurbineSystem,
  type BladeAnalysisResult,
} from '@/lib/wind-sail-physics-v2';

/**
 * 轨道风机物理分析模式 V2
 * 使用精确的风帆空气动力学模型
 */

interface PhysicsAnalysisV2Props {
  trackRadius?: number;      // 轨道半径 (像素)
  bladeLength?: number;      // 叶片长度 (像素)
  windSpeed?: number;        // 风速 (m/s)
  windDirection?: number;    // 风向 (度)
  bladeCount?: number;       // 叶片数量
  bladeVelocity?: number;    // 叶片运动速度 (m/s)
  selectedBlade?: number;    // 选中的叶片
  showForces?: boolean;      // 显示力箭头
  useOptimalAngles?: boolean; // 使用优化角度
  width?: number;
  height?: number;
}

export default function PhysicsAnalysisV2({
  trackRadius = 200,
  bladeLength = 40,
  windSpeed = 10,
  windDirection = 0,
  bladeCount = 40,
  bladeVelocity = 0,
  selectedBlade = -1,
  showForces = true,
  useOptimalAngles = true,
  width = 800,
  height = 800,
}: PhysicsAnalysisV2Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [analyses, setAnalyses] = useState<BladeAnalysisResult[]>([]);
  const [optimalAngles, setOptimalAngles] = useState<number[]>([]);
  const [hoveredBlade, setHoveredBlade] = useState<number | null>(null);
  const [totalTorque, setTotalTorque] = useState(0);
  const [totalTangentialForce, setTotalTangentialForce] = useState(0);

  // 物理参数转换（像素转米）
  const trackRadiusM = trackRadius * 0.01; // 200像素 = 2米
  const bladeArea = bladeLength * 0.01 * 0.15; // 叶片面积约 0.4m × 0.15m

  // 分析系统
  useEffect(() => {
    const result = analyzeOrbitalTurbineSystem(
      bladeCount,
      windSpeed,
      windDirection,
      bladeArea,
      trackRadiusM,
      bladeVelocity,
      useOptimalAngles
    );
    
    setAnalyses(result.blades);
    setOptimalAngles(result.optimalAngles);
    setTotalTorque(result.totalTorque);
    setTotalTangentialForce(result.totalTangentialForce);
  }, [bladeCount, windSpeed, windDirection, bladeVelocity, bladeArea, trackRadiusM, useOptimalAngles]);

  // 绘制函数
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    const centerX = width / 2;
    const centerY = height / 2;
    
    // 背景
    ctx.fillStyle = '#0a0f1a';
    ctx.fillRect(0, 0, width, height);
    
    // 网格
    drawGrid(ctx, width, height);
    
    // 轨道
    ctx.beginPath();
    ctx.arc(centerX, centerY, trackRadius, 0, Math.PI * 2);
    ctx.strokeStyle = '#2a3f5f';
    ctx.lineWidth = 8;
    ctx.stroke();
    
    // 运动方向指示
    if (totalTorque !== 0) {
      drawMotionArrows(ctx, centerX, centerY, trackRadius, totalTorque);
    }
    
    // 风向指示器
    drawWindIndicator(ctx, centerX, centerY, windDirection, windSpeed);
    
    // 叶片
    analyses.forEach((analysis, index) => {
      const rad = (analysis.positionAngle * Math.PI) / 180;
      const bladeX = centerX + trackRadius * Math.cos(rad);
      const bladeY = centerY + trackRadius * Math.sin(rad);
      
      const isSelected = selectedBlade === index || hoveredBlade === index;
      
      drawBlade(ctx, bladeX, bladeY, analysis, index, isSelected);
      
      if (showForces && (isSelected || hoveredBlade === null)) {
        drawForceArrows(ctx, bladeX, bladeY, analysis, isSelected);
      }
    });
    
    // 图例
    drawLegend(ctx, analyses);
    
    // 统计
    drawStatistics(ctx, analyses, totalTorque, totalTangentialForce);
    
  }, [width, height, trackRadius, windDirection, windSpeed, analyses, selectedBlade, hoveredBlade, showForces, totalTorque, totalTangentialForce]);

  // 绘制网格
  const drawGrid = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.strokeStyle = '#1a2a3a';
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= 20; i++) {
      const x = (w / 20) * i;
      const y = (h / 20) * i;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  };

  // 绘制运动方向箭头
  const drawMotionArrows = (ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number, torque: number) => {
    const arrowCount = 8;
    const isCCW = torque > 0;
    const color = isCCW ? '#22c55e' : '#ef4444';
    
    ctx.fillStyle = color;
    
    for (let i = 0; i < arrowCount; i++) {
      const angle = (i * 360 / arrowCount) * Math.PI / 180;
      const x = cx + (radius + 30) * Math.cos(angle);
      const y = cy + (radius + 30) * Math.sin(angle);
      
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle + (isCCW ? -Math.PI / 2 : Math.PI / 2));
      
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(-5, 5);
      ctx.lineTo(5, 5);
      ctx.closePath();
      ctx.fill();
      
      ctx.restore();
    }
  };

  // 绘制风向指示器
  const drawWindIndicator = (ctx: CanvasRenderingContext2D, x: number, y: number, direction: number, speed: number) => {
    ctx.save();
    ctx.translate(x, y);
    
    // 外圈
    ctx.beginPath();
    ctx.arc(0, 0, 40, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(59, 130, 246, 0.15)';
    ctx.fill();
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 2;
    ctx.stroke();
    
    // 方向标记
    const labels = [
      { text: '东', angle: 0 },
      { text: '南', angle: 90 },
      { text: '西', angle: 180 },
      { text: '北', angle: 270 },
    ];
    
    ctx.fillStyle = '#64748b';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    labels.forEach(label => {
      const rad = (label.angle * Math.PI) / 180;
      ctx.fillText(label.text, 55 * Math.cos(rad), 55 * Math.sin(rad));
    });
    
    // 风向箭头
    ctx.rotate(direction * Math.PI / 180);
    ctx.beginPath();
    ctx.moveTo(35, 0);
    ctx.lineTo(20, -6);
    ctx.lineTo(20, 6);
    ctx.closePath();
    ctx.fillStyle = '#3b82f6';
    ctx.fill();
    
    ctx.restore();
    
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${speed.toFixed(1)} m/s`, x, y + 65);
  };

  // 绘制叶片
  const drawBlade = (ctx: CanvasRenderingContext2D, x: number, y: number, analysis: BladeAnalysisResult, index: number, isSelected: boolean) => {
    ctx.save();
    ctx.translate(x, y);
    
    // 旋转到弦长方向
    const totalRotation = analysis.positionAngle - 90 + analysis.bladeAngle;
    ctx.rotate((totalRotation * Math.PI) / 180);
    
    const len = bladeLength;
    const width = 14;
    
    // 叶片形状
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, len);
    ctx.bezierCurveTo(width * 0.7, len * 0.75, width * 0.9, len * 0.25, 0, 0);
    ctx.closePath();
    
    // 颜色基于切向力
    let fillColor: string;
    let strokeColor: string;
    
    if (index === 0) {
      fillColor = '#166534';
      strokeColor = '#22c55e';
    } else if (analysis.tangentialForce > 0.5) {
      const intensity = Math.min(1, analysis.tangentialForce / 5);
      fillColor = `rgba(34, 197, 94, ${0.4 + intensity * 0.5})`;
      strokeColor = '#22c55e';
    } else if (analysis.tangentialForce < -0.5) {
      const intensity = Math.min(1, Math.abs(analysis.tangentialForce) / 5);
      fillColor = `rgba(239, 68, 68, ${0.4 + intensity * 0.5})`;
      strokeColor = '#ef4444';
    } else {
      fillColor = '#374151';
      strokeColor = '#6b7280';
    }
    
    ctx.fillStyle = fillColor;
    ctx.fill();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = isSelected ? 2.5 : 1.5;
    ctx.stroke();
    
    // 骨架边
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, len);
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = isSelected ? 2 : 1;
    ctx.stroke();
    
    // 支点
    ctx.beginPath();
    ctx.arc(0, 0, isSelected ? 5 : 4, 0, Math.PI * 2);
    ctx.fillStyle = strokeColor;
    ctx.fill();
    
    // 编号
    ctx.save();
    ctx.rotate(-(totalRotation * Math.PI) / 180);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = `${isSelected ? 'bold ' : ''}${isSelected ? 12 : 9}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(index.toString(), len * 0.5, -10);
    ctx.restore();
    
    ctx.restore();
  };

  // 绘制力箭头
  const drawForceArrows = (ctx: CanvasRenderingContext2D, x: number, y: number, analysis: BladeAnalysisResult, isSelected: boolean) => {
    const scale = isSelected ? 40 : 20;
    
    // 合力（红色）
    if (analysis.totalForce.magnitude * scale > 3) {
      drawArrow(
        ctx, x, y,
        analysis.totalForce.x * scale,
        analysis.totalForce.y * scale,
        '#ef4444',
        isSelected ? 3 : 2,
        isSelected ? `F=${analysis.totalForce.magnitude.toFixed(2)}N` : undefined
      );
    }
    
    // 切向力（绿色/红色）
    if (isSelected && Math.abs(analysis.tangentialForce) > 0.1) {
      const tangentDir = (analysis.positionAngle + 90) * Math.PI / 180;
      const actualDir = analysis.tangentialForce > 0 ? tangentDir : tangentDir + Math.PI;
      const tangentLen = Math.abs(analysis.tangentialForce) * scale * 2;
      const tangentColor = analysis.tangentialForce > 0 ? '#22c55e' : '#ef4444';
      
      const endX = x + tangentLen * Math.cos(actualDir);
      const endY = y + tangentLen * Math.sin(actualDir);
      
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(endX, endY);
      ctx.strokeStyle = tangentColor;
      ctx.lineWidth = 4;
      ctx.stroke();
      
      // 箭头
      const arrowSize = 10;
      ctx.beginPath();
      ctx.moveTo(endX, endY);
      ctx.lineTo(endX - arrowSize * Math.cos(actualDir - 0.4), endY - arrowSize * Math.sin(actualDir - 0.4));
      ctx.lineTo(endX - arrowSize * Math.cos(actualDir + 0.4), endY - arrowSize * Math.sin(actualDir + 0.4));
      ctx.closePath();
      ctx.fillStyle = tangentColor;
      ctx.fill();
      
      // 标签
      ctx.fillStyle = tangentColor;
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`Ft=${analysis.tangentialForce.toFixed(2)}N`, x + (tangentLen + 25) * Math.cos(actualDir), y + (tangentLen + 25) * Math.sin(actualDir));
    }
    
    // 详细信息
    if (isSelected) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`攻角: ${analysis.attackAngle.toFixed(1)}°`, x, y - 50);
      ctx.fillText(`叶面角: ${analysis.bladeAngle.toFixed(1)}°`, x, y - 37);
      ctx.fillText(`相对风速: ${analysis.relativeWindSpeed.toFixed(1)} m/s`, x, y - 24);
    }
  };

  // 绘制箭头
  const drawArrow = (ctx: CanvasRenderingContext2D, sx: number, sy: number, dx: number, dy: number, color: string, width: number, label?: string) => {
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len < 5) return;
    
    const ex = sx + dx;
    const ey = sy + dy;
    const angle = Math.atan2(dy, dx);
    
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
    
    const arrowSize = Math.min(12, len * 0.3);
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex - arrowSize * Math.cos(angle - 0.4), ey - arrowSize * Math.sin(angle - 0.4));
    ctx.lineTo(ex - arrowSize * Math.cos(angle + 0.4), ey - arrowSize * Math.sin(angle + 0.4));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    
    if (label) {
      ctx.fillStyle = color;
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, (sx + ex) / 2, (sy + ey) / 2 - 6);
    }
  };

  // 绘制图例
  const drawLegend = (ctx: CanvasRenderingContext2D, data: BladeAnalysisResult[]) => {
    const x = 15;
    let y = 25;
    
    ctx.fillStyle = '#f1f5f9';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('物理分析模式 V2', x, y);
    
    y += 20;
    ctx.font = '10px sans-serif';
    
    const items = [
      { color: '#ef4444', text: '红色箭头: 合力' },
      { color: '#22c55e', text: '绿色: 正向推力' },
      { color: '#ef4444', text: '红色: 反向阻力' },
      { color: '#6b7280', text: '灰色: 中性' },
    ];
    
    items.forEach(item => {
      ctx.fillStyle = item.color;
      ctx.fillText('●', x, y);
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(item.text.slice(3), x + 12, y);
      y += 15;
    });
  };

  // 绘制统计
  const drawStatistics = (ctx: CanvasRenderingContext2D, data: BladeAnalysisResult[], totalT: number, totalF: number) => {
    const x = width - 150;
    let y = 25;
    
    ctx.fillStyle = '#f1f5f9';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('系统状态', x, y);
    
    y += 20;
    ctx.font = '11px sans-serif';
    
    // 总扭矩
    ctx.fillStyle = totalT > 0 ? '#22c55e' : totalT < 0 ? '#ef4444' : '#94a3b8';
    ctx.fillText(`总扭矩: ${totalT.toFixed(1)} N·m`, x, y);
    y += 16;
    
    // 总切向力
    ctx.fillStyle = totalF > 0 ? '#22c55e' : totalF < 0 ? '#ef4444' : '#94a3b8';
    ctx.fillText(`总切向力: ${totalF.toFixed(1)} N`, x, y);
    y += 16;
    
    // 统计
    const positive = data.filter(a => a.tangentialForce > 0.5).length;
    const negative = data.filter(a => a.tangentialForce < -0.5).length;
    const neutral = data.length - positive - negative;
    
    ctx.fillStyle = '#22c55e';
    ctx.fillText(`正向: ${positive} 片`, x, y);
    y += 14;
    ctx.fillStyle = '#ef4444';
    ctx.fillText(`反向: ${negative} 片`, x, y);
    y += 14;
    ctx.fillStyle = '#6b7280';
    ctx.fillText(`中性: ${neutral} 片`, x, y);
    y += 20;
    
    // 运动方向
    ctx.fillStyle = '#f1f5f9';
    ctx.font = 'bold 12px sans-serif';
    const dir = totalT > 1 ? '⭮ 逆时针' : totalT < -1 ? '⭯ 顺时针' : '○ 静止';
    ctx.fillText(dir, x, y);
  };

  // 鼠标交互
  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const cx = width / 2;
    const cy = height / 2;
    
    let found = -1;
    analyses.forEach((a, i) => {
      const rad = (a.positionAngle * Math.PI) / 180;
      const bx = cx + trackRadius * Math.cos(rad);
      const by = cy + trackRadius * Math.sin(rad);
      if (Math.sqrt((mx - bx) ** 2 + (my - by) ** 2) < 30) {
        found = i;
      }
    });
    
    setHoveredBlade(found);
  }, [analyses, width, height, trackRadius]);

  useEffect(() => {
    draw();
  }, [draw]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className="rounded-lg cursor-crosshair"
      style={{ background: '#0a0f1a' }}
      onMouseMove={handleMouseMove}
    />
  );
}
