'use client';

import { useEffect, useRef, useCallback, useState } from 'react';
import {
  analyzeBladeForce,
  optimizeBladeAngle,
  analyzeOrbitalTurbine,
  type ForceAnalysis,
  type WindCondition,
} from '@/lib/wind-sail-physics';

/**
 * 轨道风机物理分析模式 - 增强版
 * 用于分析叶片受力、扭矩和运动规律
 */

interface PhysicsAnalysisModeProps {
  trackRadius?: number;
  bladeLength?: number;
  windSpeed?: number;
  windDirection?: number;
  bladeCount?: number;
  selectedBlade?: number;
  showAllForces?: boolean;
  useOptimalAngles?: boolean;  // 是否使用优化角度
  showBladeLabels?: boolean;   // 显示叶片编号
  width?: number;
  height?: number;
}

export default function PhysicsAnalysisMode({
  trackRadius = 200,
  bladeLength = 35,
  windSpeed = 10,
  windDirection = 0,
  bladeCount = 40,
  selectedBlade = -1,
  showAllForces = true,
  useOptimalAngles = true,
  showBladeLabels = true,
  width = 800,
  height = 800,
}: PhysicsAnalysisModeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [analyses, setAnalyses] = useState<ForceAnalysis[]>([]);
  const [hoveredBlade, setHoveredBlade] = useState<number | null>(null);
  const [optimalAngles, setOptimalAngles] = useState<number[]>([]);
  const [totalTorque, setTotalTorque] = useState(0);

  // 风条件
  const wind: WindCondition = {
    speed: windSpeed,
    direction: windDirection,
  };

  // 分析整个系统
  useEffect(() => {
    const result = analyzeOrbitalTurbine(
      bladeCount,
      wind,
      bladeLength * 0.01, // 转换为米
      trackRadius * 0.01,
      useOptimalAngles
    );
    
    setAnalyses(result.blades);
    setOptimalAngles(result.optimalAngles);
    setTotalTorque(result.totalTorque);
  }, [bladeCount, wind, bladeLength, trackRadius, useOptimalAngles]);

  // 绘制函数
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    const centerX = width / 2;
    const centerY = height / 2;
    
    // 清空画布
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, width, height);
    
    // 绘制网格
    drawGrid(ctx, width, height);
    
    // 绘制轨道
    ctx.beginPath();
    ctx.arc(centerX, centerY, trackRadius, 0, Math.PI * 2);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 6;
    ctx.stroke();
    
    // 绘制风向指示
    drawWindIndicator(ctx, centerX, centerY, windDirection, windSpeed);
    
    // 绘制叶片和受力分析
    analyses.forEach((analysis, index) => {
      const rad = (analysis.positionAngle * Math.PI) / 180;
      const bladeX = centerX + trackRadius * Math.cos(rad);
      const bladeY = centerY + trackRadius * Math.sin(rad);
      
      const isSelected = selectedBlade === index || hoveredBlade === index;
      
      // 绘制叶片
      drawBlade(ctx, bladeX, bladeY, analysis, index, isSelected, showBladeLabels);
      
      // 绘制受力箭头
      if (showAllForces || isSelected) {
        drawForceArrows(ctx, bladeX, bladeY, analysis, isSelected);
      }
    });
    
    // 绘制图例
    drawLegend(ctx);
    
    // 绘制统计信息
    drawStatistics(ctx, analyses, totalTorque);
    
    // 绘制运动方向指示
    drawMotionIndicator(ctx, centerX, centerY, totalTorque);
    
  }, [width, height, trackRadius, windDirection, windSpeed, analyses, selectedBlade, showAllForces, hoveredBlade, showBladeLabels, totalTorque]);

  // 绘制网格
  const drawGrid = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.strokeStyle = '#1e293b';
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

  // 绘制风向指示器
  const drawWindIndicator = useCallback((
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    direction: number,
    speed: number
  ) => {
    ctx.save();
    ctx.translate(x, y);
    
    // 外圈
    ctx.beginPath();
    ctx.arc(0, 0, 45, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(59, 130, 246, 0.15)';
    ctx.fill();
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 2;
    ctx.stroke();
    
    // 方向标记
    const directions = [
      { label: '东', angle: 0 },
      { label: '南', angle: 90 },
      { label: '西', angle: 180 },
      { label: '北', angle: 270 },
    ];
    
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    directions.forEach(dir => {
      const rad = (dir.angle * Math.PI) / 180;
      const labelX = 58 * Math.cos(rad);
      const labelY = 58 * Math.sin(rad);
      ctx.fillText(dir.label, labelX, labelY);
    });
    
    // 风向箭头（风向=风吹向的方向）
    ctx.rotate(direction * Math.PI / 180);
    ctx.beginPath();
    ctx.moveTo(40, 0);
    ctx.lineTo(20, -8);
    ctx.lineTo(20, -3);
    ctx.lineTo(-10, -3);
    ctx.lineTo(-10, 3);
    ctx.lineTo(20, 3);
    ctx.lineTo(20, 8);
    ctx.closePath();
    ctx.fillStyle = '#3b82f6';
    ctx.fill();
    
    ctx.restore();
    
    // 风速文字
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${speed.toFixed(1)} m/s`, x, y + 70);
  }, []);

  // 绘制叶片
  const drawBlade = useCallback((
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    analysis: ForceAnalysis,
    index: number,
    isSelected: boolean,
    showLabel: boolean
  ) => {
    ctx.save();
    ctx.translate(x, y);
    
    // 径向方向 + 叶面角
    const totalRotation = analysis.positionAngle - 90 + analysis.bladeAngle;
    ctx.rotate((totalRotation * Math.PI) / 180);
    
    const bladeLen = 38;
    const bladeWidth = 14;
    
    // 叶片形状（风帆形：一边平一边鼓）
    ctx.beginPath();
    ctx.moveTo(0, 0); // 骨架边起点（支点）
    ctx.lineTo(0, bladeLen); // 骨架边终点（末端）
    
    // 鼓起的一边（凸面）
    ctx.bezierCurveTo(
      bladeWidth * 0.7, bladeLen * 0.75,
      bladeWidth * 0.9, bladeLen * 0.25,
      0, 0
    );
    ctx.closePath();
    
    // 颜色：根据切向力方向
    let fillColor: string;
    let strokeColor: string;
    
    if (index === 0) {
      // 主机叶片 - 深绿色
      fillColor = '#166534';
      strokeColor = '#22c55e';
    } else if (analysis.tangentialForce > 0.5) {
      // 正向推力 - 绿色系
      const intensity = Math.min(1, analysis.tangentialForce / 5);
      fillColor = `rgba(34, 197, 94, ${0.4 + intensity * 0.5})`;
      strokeColor = '#22c55e';
    } else if (analysis.tangentialForce < -0.5) {
      // 负向阻力 - 红色系
      const intensity = Math.min(1, Math.abs(analysis.tangentialForce) / 5);
      fillColor = `rgba(239, 68, 68, ${0.4 + intensity * 0.5})`;
      strokeColor = '#ef4444';
    } else {
      // 中性 - 灰色
      fillColor = '#475569';
      strokeColor = '#64748b';
    }
    
    ctx.fillStyle = fillColor;
    ctx.fill();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = isSelected ? 2.5 : 1.5;
    ctx.stroke();
    
    // 绘制骨架边高亮
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, bladeLen);
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = isSelected ? 2 : 1;
    ctx.stroke();
    
    // 绘制支点
    ctx.beginPath();
    ctx.arc(0, 0, isSelected ? 5 : 4, 0, Math.PI * 2);
    ctx.fillStyle = strokeColor;
    ctx.fill();
    
    // 绘制编号
    if (showLabel || isSelected) {
      ctx.save();
      ctx.rotate(-(totalRotation * Math.PI) / 180);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = `${isSelected ? 'bold ' : ''}${isSelected ? 12 : 10}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(index.toString(), bladeLen * 0.5, -10);
      ctx.restore();
    }
    
    ctx.restore();
  }, []);

  // 绘制受力箭头
  const drawForceArrows = useCallback((
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    analysis: ForceAnalysis,
    isSelected: boolean
  ) => {
    const scale = isSelected ? 40 : 25;
    
    // 红色箭头：合力（风力）
    const forceScale = analysis.totalForce.magnitude * scale;
    if (forceScale > 3) {
      drawArrow(
        ctx,
        x, y,
        analysis.totalForce.x * scale,
        analysis.totalForce.y * scale,
        '#ef4444',
        isSelected ? 3 : 2,
        isSelected ? `F=${analysis.totalForce.magnitude.toFixed(1)}N` : undefined
      );
    }
    
    // 绿色/红色箭头：切向力
    if (isSelected && Math.abs(analysis.tangentialForce) > 0.1) {
      const tangentDir = (analysis.positionAngle + 90) * Math.PI / 180;
      const tangentLen = Math.abs(analysis.tangentialForce) * scale * 2;
      const tangentColor = analysis.tangentialForce > 0 ? '#22c55e' : '#ef4444';
      
      // 切向力方向
      const actualDir = analysis.tangentialForce > 0 ? tangentDir : tangentDir + Math.PI;
      const endX = x + tangentLen * Math.cos(actualDir);
      const endY = y + tangentLen * Math.sin(actualDir);
      
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(endX, endY);
      ctx.strokeStyle = tangentColor;
      ctx.lineWidth = 4;
      ctx.stroke();
      
      // 箭头头部
      const arrowSize = 10;
      ctx.beginPath();
      ctx.moveTo(endX, endY);
      ctx.lineTo(
        endX - arrowSize * Math.cos(actualDir - 0.4),
        endY - arrowSize * Math.sin(actualDir - 0.4)
      );
      ctx.lineTo(
        endX - arrowSize * Math.cos(actualDir + 0.4),
        endY - arrowSize * Math.sin(actualDir + 0.4)
      );
      ctx.closePath();
      ctx.fillStyle = tangentColor;
      ctx.fill();
      
      // 标签
      ctx.fillStyle = tangentColor;
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      const labelX = x + (tangentLen + 20) * Math.cos(actualDir);
      const labelY = y + (tangentLen + 20) * Math.sin(actualDir);
      ctx.fillText(`Ft=${analysis.tangentialForce.toFixed(2)}N`, labelX, labelY);
    }
    
    // 显示攻角
    if (isSelected) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`攻角: ${analysis.attackAngle.toFixed(1)}°`, x, y - 45);
      ctx.fillText(`叶面角: ${analysis.bladeAngle.toFixed(1)}°`, x, y - 32);
    }
  }, []);

  // 绘制箭头
  const drawArrow = useCallback((
    ctx: CanvasRenderingContext2D,
    startX: number,
    startY: number,
    dx: number,
    dy: number,
    color: string,
    lineWidth: number,
    label?: string
  ) => {
    const endX = startX + dx;
    const endY = startY + dy;
    const length = Math.sqrt(dx * dx + dy * dy);
    
    if (length < 5) return;
    
    ctx.save();
    
    // 箭杆
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
    
    // 箭头头部
    const angle = Math.atan2(dy, dx);
    const arrowSize = Math.min(12, length * 0.3);
    
    ctx.beginPath();
    ctx.moveTo(endX, endY);
    ctx.lineTo(
      endX - arrowSize * Math.cos(angle - 0.4),
      endY - arrowSize * Math.sin(angle - 0.4)
    );
    ctx.lineTo(
      endX - arrowSize * Math.cos(angle + 0.4),
      endY - arrowSize * Math.sin(angle + 0.4)
    );
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    
    // 标签
    if (label) {
      ctx.fillStyle = color;
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      const labelX = (startX + endX) / 2;
      const labelY = (startY + endY) / 2 - 6;
      ctx.fillText(label, labelX, labelY);
    }
    
    ctx.restore();
  }, []);

  // 绘制图例
  const drawLegend = useCallback((ctx: CanvasRenderingContext2D) => {
    const x = 15;
    let y = 25;
    
    ctx.fillStyle = '#f1f5f9';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('物理分析模式', x, y);
    
    y += 22;
    ctx.font = '10px sans-serif';
    
    const items = [
      { color: '#ef4444', text: '红色箭头：风力' },
      { color: '#22c55e', text: '绿色：正向推力' },
      { color: '#ef4444', text: '红色：反向阻力' },
      { color: '#64748b', text: '灰色：中性' },
    ];
    
    items.forEach(item => {
      ctx.fillStyle = item.color;
      ctx.fillText('●', x, y);
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(item.text.slice(3), x + 12, y);
      y += 16;
    });
    
    // 显示角度模式
    y += 5;
    ctx.fillStyle = useOptimalAngles ? '#22c55e' : '#f59e0b';
    ctx.font = '10px sans-serif';
    ctx.fillText(useOptimalAngles ? '✓ 优化角度模式' : '○ 固定角度模式', x, y);
  }, [useOptimalAngles]);

  // 绘制统计信息
  const drawStatistics = useCallback((
    ctx: CanvasRenderingContext2D,
    data: ForceAnalysis[],
    totalT: number
  ) => {
    const x = width - 160;
    let y = 25;
    
    ctx.fillStyle = '#f1f5f9';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('系统状态', x, y);
    
    y += 22;
    ctx.font = '11px sans-serif';
    
    // 总扭矩
    ctx.fillStyle = totalT > 0 ? '#22c55e' : totalT < 0 ? '#ef4444' : '#94a3b8';
    ctx.fillText(`总扭矩: ${totalT.toFixed(1)} N·m`, x, y);
    y += 18;
    
    // 叶片统计
    const positiveCount = data.filter(a => a.tangentialForce > 0.5).length;
    const negativeCount = data.filter(a => a.tangentialForce < -0.5).length;
    const neutralCount = data.length - positiveCount - negativeCount;
    
    ctx.fillStyle = '#22c55e';
    ctx.fillText(`正向: ${positiveCount} 片`, x, y);
    y += 16;
    ctx.fillStyle = '#ef4444';
    ctx.fillText(`反向: ${negativeCount} 片`, x, y);
    y += 16;
    ctx.fillStyle = '#64748b';
    ctx.fillText(`中性: ${neutralCount} 片`, x, y);
    y += 22;
    
    // 运动方向
    ctx.fillStyle = '#f1f5f9';
    ctx.font = 'bold 12px sans-serif';
    let direction: string;
    if (totalT > 1) {
      direction = '⭮ 逆时针旋转';
    } else if (totalT < -1) {
      direction = '⭯ 顺时针旋转';
    } else {
      direction = '○ 静止';
    }
    ctx.fillText(direction, x, y);
  }, [width, totalTorque]);

  // 绘制运动方向指示
  const drawMotionIndicator = useCallback((
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    totalT: number
  ) => {
    // 绕轨道绘制运动方向箭头
    if (Math.abs(totalT) > 1) {
      const direction = totalT > 0 ? -1 : 1; // -1 = 逆时针
      const arrowCount = 8;
      
      ctx.strokeStyle = totalT > 0 ? '#22c55e' : '#ef4444';
      ctx.fillStyle = totalT > 0 ? '#22c55e' : '#ef4444';
      ctx.lineWidth = 3;
      
      for (let i = 0; i < arrowCount; i++) {
        const angle = (i * 360 / arrowCount + 90) * Math.PI / 180;
        const arrowX = x + (trackRadius + 25) * Math.cos(angle);
        const arrowY = y + (trackRadius + 25) * Math.sin(angle);
        
        ctx.save();
        ctx.translate(arrowX, arrowY);
        ctx.rotate(angle + Math.PI / 2 * direction);
        
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(-6, 4);
        ctx.lineTo(6, 4);
        ctx.closePath();
        ctx.fill();
        
        ctx.restore();
      }
    }
  }, [trackRadius]);

  // 鼠标交互
  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const centerX = width / 2;
    const centerY = height / 2;
    
    let found = -1;
    analyses.forEach((analysis, index) => {
      const rad = (analysis.positionAngle * Math.PI) / 180;
      const bladeX = centerX + trackRadius * Math.cos(rad);
      const bladeY = centerY + trackRadius * Math.sin(rad);
      
      const dist = Math.sqrt((mouseX - bladeX) ** 2 + (mouseY - bladeY) ** 2);
      if (dist < 35) {
        found = index;
      }
    });
    
    setHoveredBlade(found);
  }, [analyses, width, height, trackRadius]);

  // 绘制
  useEffect(() => {
    draw();
  }, [draw]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className="rounded-lg cursor-crosshair"
      style={{ background: '#0f172a' }}
      onMouseMove={handleMouseMove}
    />
  );
}
