'use client';

import { useEffect, useRef, useCallback, useState } from 'react';
import { 
  optimizeBladeWithContinuity,
} from '@/lib/wind-sail-physics-v5';
import {
  TOTAL_GENERATOR_COUNT,
  TRACK_RADIUS,
  MIN_STARTUP_POWER,
  updateGeneratorSystemState,
  type GeneratorSystemState,
} from '@/lib/generator-control';

/**
 * 轨道式风力发电机可视化组件
 * 俯视图展示：圆形轨道 + 风帆式叶片 + 发电机
 * 物理模型：V5.1 - 基于弦线方向定义修正
 * 
 * 系统配置：
 * - 14台发电机，均匀分布在轨道内侧
 * - 总装机70kW
 * 
 * 启动逻辑：
 * - 启动风速：系统功率 > 15kW
 * - 先接入1台，功率每增加5kW增加1台
 * - 以圆心对称成对启动
 */

interface BladeData {
  id: number;
  positionAngle: number;
  bladeAngle: number;
  chordAngle: number;
  bladeShaftAngle: number;
  x: number;
  y: number;
  tangentialForce: number;
  normalForce: number;
  bulgeDirection: number;
  bulgeAmount: number;
}

// 物理常量
const BLADE_MASS = 10;
const BLADE_AREA = 12; // 叶片面积（上下成对，单片4m×1.5m=6m²，共12m²）
const FRICTION_COEFF = 0.05;
const GRAVITY = 9.8;
const GENERATOR_LOAD = 50;

// 发电机间隔角度（14台均匀分布）
const GENERATOR_ANGLE_INTERVAL = 360 / TOTAL_GENERATOR_COUNT; // ≈ 25.71°

interface OrbitalWindTurbineVisualizerProps {
  trackRadius?: number;
  bladeCount?: number;
  windSpeed?: number;
  onWindSpeedChange?: (speed: number) => void;
  animationSpeed?: number;
}

export default function OrbitalWindTurbineVisualizer({
  trackRadius = 200,
  bladeCount = 40,
  windSpeed = 10,
  onWindSpeedChange,
  animationSpeed = 1,
}: OrbitalWindTurbineVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const animationFrameRef = useRef<number | undefined>(undefined);
  const bladesRef = useRef<BladeData[]>([]);
  const timeRef = useRef<number>(0);
  const generatorAnglesRef = useRef<number[]>(Array(TOTAL_GENERATOR_COUNT).fill(0));
  
  // 物理状态
  const velocityRef = useRef<number>(0);
  const totalForceRef = useRef<number>(0);
  const powerOutputRef = useRef<number>(0);
  
  // 发电机系统状态
  const generatorSystemRef = useRef<GeneratorSystemState | null>(null);
  
  // 显示用状态
  const [bladeVelocity, setBladeVelocity] = useState(0);
  const [totalTorque, setTotalTorque] = useState(0);
  const [powerOutput, setPowerOutput] = useState(0);
  const [activeGeneratorCount, setActiveGeneratorCount] = useState(0);
  
  // 容器尺寸
  const [dimensions, setDimensions] = useState({ width: 600, height: 600 });
  
  // 根据容器尺寸计算显示用的轨道半径（占容器的 85%）
  const displayTrackRadius = Math.min(dimensions.width, dimensions.height) * 0.42;
  
  // 根据系统功率确定工作的发电机数量
  const updateGeneratorState = useCallback((systemPower: number) => {
    generatorSystemRef.current = updateGeneratorSystemState(systemPower, generatorSystemRef.current || undefined);
    return generatorSystemRef.current.activeCount;
  }, []);
  
  // 监听容器尺寸变化
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    
    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      const size = Math.min(rect.width, rect.height);
      if (size > 0) {
        setDimensions({ width: size, height: size });
      }
    };
    
    updateSize();
    
    const resizeObserver = new ResizeObserver(updateSize);
    resizeObserver.observe(container);
    
    return () => resizeObserver.disconnect();
  }, []);
  
  // 绘制轨道
  const drawTrack = useCallback((ctx: CanvasRenderingContext2D, centerX: number, centerY: number) => {
    const tr = displayTrackRadiusRef.current;
    ctx.beginPath();
    ctx.arc(centerX, centerY, tr, 0, Math.PI * 2);
    ctx.strokeStyle = '#374151';
    ctx.lineWidth = 6;
    ctx.stroke();
    
    // 绘制顺风区/逆风区分界线（y=0，即水平直径）
    ctx.beginPath();
    ctx.moveTo(centerX - tr - 10, centerY);
    ctx.lineTo(centerX + tr + 10, centerY);
    ctx.strokeStyle = '#9ca3af';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
    
    // 标注区域（画布坐标系：y向下为正，所以上方是北半圆y<0逆风区，下方是南半圆y>0顺风区）
    // 上方区域（北半圆，y<0）- 逆风区
    ctx.fillStyle = 'rgba(59, 130, 246, 0.08)';
    ctx.fillRect(centerX - tr - 5, centerY - tr - 20, tr * 2 + 10, tr);
    
    // 下方区域（南半圆，y>0）- 顺风区
    ctx.fillStyle = 'rgba(34, 197, 94, 0.1)';
    ctx.fillRect(centerX - tr - 5, centerY, tr * 2 + 10, tr);
    
    ctx.font = '10px sans-serif';
    ctx.fillStyle = '#3b82f6';
    ctx.fillText('逆风区', centerX - 25, centerY - tr - 5);
    ctx.fillStyle = '#22c55e';
    ctx.fillText('顺风区', centerX - 25, centerY + tr + 15);
  }, []);

  // 绘制发电机（14台，均匀分布在轨道内侧，与轨道内切）
  const drawGenerators = useCallback((ctx: CanvasRenderingContext2D, centerX: number, centerY: number) => {
    const tr = displayTrackRadiusRef.current;
    const gearRadius = tr * 0.05; // 发电机齿轮半径（按比例）
    const generatorRadius = tr - gearRadius - 2; // 发电机中心到圆心的距离（与轨道内切）
    const baseRadius = tr * 0.03; // 发电机底座半径
    const generatorSystem = generatorSystemRef.current;
    
    for (let i = 0; i < TOTAL_GENERATOR_COUNT; i++) {
      const angle = i * GENERATOR_ANGLE_INTERVAL; // 均匀分布
      const rad = (angle * Math.PI) / 180;
      const x = centerX + generatorRadius * Math.cos(rad);
      const y = centerY + generatorRadius * Math.sin(rad);
      
      // 检查该发电机是否工作
      const genInfo = generatorSystem?.generators.find(g => g.id === i);
      const isActive = genInfo?.isActive || false;
      
      ctx.save();
      ctx.translate(x, y);
      
      // 发电机底座
      ctx.beginPath();
      ctx.arc(0, 0, baseRadius, 0, Math.PI * 2);
      
      if (isActive) {
        // 工作中的发电机 - 绿色渐变
        const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, baseRadius);
        gradient.addColorStop(0, '#22c55e');
        gradient.addColorStop(1, '#16a34a');
        ctx.fillStyle = gradient;
        ctx.strokeStyle = '#15803d';
      } else {
        // 未启动 - 灰色
        ctx.fillStyle = '#6b7280';
        ctx.strokeStyle = '#4b5563';
      }
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.stroke();
      
      // 工作中的发电机显示旋转齿轮
      if (isActive) {
        ctx.rotate((generatorAnglesRef.current[i] * Math.PI) / 180);
        
        // 齿轮
        const teethCount = 8;
        const innerR = gearRadius * 0.5;
        const outerR = gearRadius;
        
        ctx.beginPath();
        for (let t = 0; t < teethCount; t++) {
          const toothAngle = (t * 2 * Math.PI) / teethCount;
          const nextAngle = ((t + 0.5) * 2 * Math.PI) / teethCount;
          
          if (t === 0) {
            ctx.moveTo(outerR * Math.cos(toothAngle), outerR * Math.sin(toothAngle));
          }
          ctx.lineTo(outerR * Math.cos(toothAngle), outerR * Math.sin(toothAngle));
          ctx.lineTo(innerR * Math.cos(nextAngle), innerR * Math.sin(nextAngle));
        }
        ctx.closePath();
        
        ctx.fillStyle = '#86efac';
        ctx.strokeStyle = '#22c55e';
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.stroke();
        
        // 齿轮中心
        ctx.beginPath();
        ctx.arc(0, 0, baseRadius * 0.5, 0, Math.PI * 2);
        ctx.fillStyle = '#15803d';
        ctx.fill();
      } else {
        // 未启动时显示静止的简化齿轮
        const teethCount = 8;
        const innerR = gearRadius * 0.5;
        const outerR = gearRadius;
        
        ctx.beginPath();
        for (let t = 0; t < teethCount; t++) {
          const toothAngle = (t * 2 * Math.PI) / teethCount;
          const nextAngle = ((t + 0.5) * 2 * Math.PI) / teethCount;
          
          if (t === 0) {
            ctx.moveTo(outerR * Math.cos(toothAngle), outerR * Math.sin(toothAngle));
          }
          ctx.lineTo(outerR * Math.cos(toothAngle), outerR * Math.sin(toothAngle));
          ctx.lineTo(innerR * Math.cos(nextAngle), innerR * Math.sin(nextAngle));
        }
        ctx.closePath();
        
        ctx.fillStyle = '#9ca3af';
        ctx.strokeStyle = '#6b7280';
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.stroke();
        
        // 齿轮中心
        ctx.beginPath();
        ctx.arc(0, 0, baseRadius * 0.5, 0, Math.PI * 2);
        ctx.fillStyle = '#4b5563';
        ctx.fill();
      }
      
      // 工作指示灯（只有工作的发电机显示）
      if (isActive) {
        ctx.beginPath();
        ctx.arc(0, -gearRadius - 4, baseRadius * 0.35, 0, Math.PI * 2);
        ctx.fillStyle = '#22c55e';
        ctx.fill();
        ctx.strokeStyle = '#15803d';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      
      ctx.restore();
    }
  }, []);

  // 绘制风帆叶片
  const drawSailBlade = useCallback((
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    positionAngle: number,
    bladeAngle: number,
    bladeShaftAngle: number,
    bladeId: number,
    tangentialForce: number = 0,
    bulgeDirection: number = 0,
    bulgeAmount: number = 0.5,
  ) => {
    ctx.save();
    ctx.translate(x, y);
    
    const chordAngle = bladeAngle;
    let bulgeOffset = bulgeDirection - chordAngle;
    while (bulgeOffset > 180) bulgeOffset -= 360;
    while (bulgeOffset < -180) bulgeOffset += 360;
    
    ctx.rotate((chordAngle * Math.PI) / 180);
    
    // 根据轨道半径动态计算叶片大小
    const tr = displayTrackRadiusRef.current;
    const bladeLength = tr * 0.22;
    const bladeWidth = tr * 0.075;
    
    const bulgeSign = bulgeOffset > 0 ? 1 : -1;
    const maxBulge = bladeWidth * 1.2;
    const bulge = bulgeSign * maxBulge * bulgeAmount;
    
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(bladeLength, 0);
    ctx.bezierCurveTo(
      bladeLength * 0.75, bulge * 0.6,
      bladeLength * 0.35, bulge * 0.9,
      0, 0
    );
    ctx.closePath();
    
    const gradient = ctx.createLinearGradient(0, bulge > 0 ? -bladeWidth : 0, 0, bulge > 0 ? bladeWidth : 0);
    
    // 判断顺风区/逆风区
    const posRad = (positionAngle * Math.PI) / 180;
    const yPos = Math.sin(posRad);
    const isTailwind = yPos >= 0; // 顺风区：y >= 0
    
    const intensity = Math.min(1, Math.abs(tangentialForce) / 200);
    
    if (bladeId === 0) {
      // 第一片叶片特殊标记
      gradient.addColorStop(0, '#166534');
      gradient.addColorStop(0.5, '#15803d');
      gradient.addColorStop(1, '#14532d');
    } else if (isTailwind) {
      // 顺风区 - 绿色系
      if (tangentialForce > 1) {
        gradient.addColorStop(0, `rgba(34, 197, 94, ${0.5 + intensity * 0.5})`);
        gradient.addColorStop(0.5, `rgba(74, 222, 128, ${0.5 + intensity * 0.5})`);
        gradient.addColorStop(1, `rgba(22, 163, 74, ${0.5 + intensity * 0.5})`);
      } else {
        gradient.addColorStop(0, '#22c55e');
        gradient.addColorStop(0.5, '#4ade80');
        gradient.addColorStop(1, '#16a34a');
      }
    } else {
      // 逆风区 - 蓝色系
      if (tangentialForce > 1) {
        // 逆风区正扭矩 - 深蓝
        gradient.addColorStop(0, `rgba(37, 99, 235, ${0.5 + intensity * 0.5})`);
        gradient.addColorStop(0.5, `rgba(59, 130, 246, ${0.5 + intensity * 0.5})`);
        gradient.addColorStop(1, `rgba(30, 64, 175, ${0.5 + intensity * 0.5})`);
      } else if (tangentialForce < -1) {
        // 逆风区阻力 - 橙色
        gradient.addColorStop(0, `rgba(251, 146, 60, ${0.4 + intensity * 0.4})`);
        gradient.addColorStop(0.5, `rgba(253, 186, 116, ${0.4 + intensity * 0.4})`);
        gradient.addColorStop(1, `rgba(234, 88, 12, ${0.4 + intensity * 0.4})`);
      } else {
        // 零扭矩 - 灰色
        gradient.addColorStop(0, '#9ca3af');
        gradient.addColorStop(0.5, '#d1d5db');
        gradient.addColorStop(1, '#6b7280');
      }
    }
    
    ctx.fillStyle = gradient;
    ctx.fill();
    
    let borderColor: string;
    if (bladeId === 0) {
      borderColor = '#14532d';
    } else if (isTailwind) {
      borderColor = tangentialForce > 1 ? '#15803d' : '#16a34a';
    } else {
      borderColor = tangentialForce > 1 ? '#1e40af' : (tangentialForce < -1 ? '#c2410c' : '#4b5563');
    }
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = bladeId === 0 ? 2 : 1;
    ctx.stroke();
    
    // 骨架线
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(bladeLength, 0);
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = bladeId === 0 ? 2 : 1.5;
    ctx.stroke();
    
    // 支点
    const pivotSize = Math.max(3, tr * 0.025);
    ctx.beginPath();
    ctx.arc(0, 0, bladeId === 0 ? pivotSize * 1.3 : pivotSize, 0, Math.PI * 2);
    ctx.fillStyle = borderColor;
    ctx.fill();
    
    ctx.restore();
  }, []);

  // 绘制风向指示器
  const drawWindIndicator = useCallback((ctx: CanvasRenderingContext2D, x: number, y: number, speed: number) => {
    const tr = displayTrackRadiusRef.current;
    const indicatorRadius = tr * 0.12; // 风向指示器大小按轨道半径比例
    
    ctx.save();
    ctx.translate(x, y);
    
    ctx.beginPath();
    ctx.arc(0, 0, indicatorRadius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(59, 130, 246, 0.15)';
    ctx.fill();
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 2;
    ctx.stroke();
    
    const directions = [
      { label: '东', angle: 0, offset: indicatorRadius + 10 },
      { label: '南', angle: 90, offset: indicatorRadius + 10 },
      { label: '西', angle: 180, offset: indicatorRadius + 10 },
      { label: '北', angle: 270, offset: indicatorRadius + 10 },
    ];
    
    ctx.fillStyle = '#1f2937';
    ctx.font = `bold ${Math.max(10, indicatorRadius * 0.3)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    directions.forEach(dir => {
      const rad = (dir.angle * Math.PI) / 180;
      const labelX = dir.offset * Math.cos(rad);
      const labelY = dir.offset * Math.sin(rad);
      ctx.fillText(dir.label, labelX, labelY);
    });
    
    // 零点标记（标记东方向，位置角0°）
    ctx.beginPath();
    ctx.arc(tr * 0.13, 0, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#ef4444';
    ctx.fill();
    ctx.strokeStyle = '#b91c1c';
    ctx.lineWidth = 1;
    ctx.stroke();
    
    // 风向箭头（风向180°，向西吹，箭头指向西）
    ctx.beginPath();
    ctx.moveTo(-indicatorRadius * 0.7, 0);  // 箭头尖端指向西（左边）
    ctx.lineTo(indicatorRadius * 0.2, -indicatorRadius * 0.2);
    ctx.lineTo(indicatorRadius * 0.1, 0);
    ctx.lineTo(indicatorRadius * 0.2, indicatorRadius * 0.2);
    ctx.closePath();
    ctx.fillStyle = '#3b82f6';
    ctx.fill();
    ctx.strokeStyle = '#1e40af';
    ctx.lineWidth = 1;
    ctx.stroke();
    
    ctx.restore();
    
    ctx.fillStyle = '#1f2937';
    ctx.font = `bold ${Math.max(12, indicatorRadius * 0.35)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(`${speed} m/s`, x, y + indicatorRadius + 25);
    
    ctx.font = `${Math.max(10, indicatorRadius * 0.28)}px sans-serif`;
    ctx.fillStyle = '#6b7280';
    ctx.fillText('风向180°（向西吹）', x, y + indicatorRadius + 40);
    
    // 顺风区/逆风区说明（画布坐标系：上方y<0逆风区，下方y>0顺风区）
    ctx.font = `${Math.max(9, indicatorRadius * 0.25)}px sans-serif`;
    ctx.fillStyle = '#3b82f6';
    ctx.fillText('▲ 逆风区 (y<0)', x - 40, y + indicatorRadius + 55);
    ctx.fillStyle = '#22c55e';
    ctx.fillText('▼ 顺风区 (y>0)', x + 40, y + indicatorRadius + 55);
  }, []);

  // 绘制图例
  const drawLegend = useCallback((ctx: CanvasRenderingContext2D, x: number, y: number) => {
    const tr = displayTrackRadiusRef.current;
    const legendWidth = tr * 3.5; // 图例宽度按轨道半径比例
    const fontSize = Math.max(9, tr * 0.06);
    const rowHeight = tr * 0.18;
    
    // 背景
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.fillRect(x - 5, y - 12, legendWidth, rowHeight);
    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 5, y - 12, legendWidth, rowHeight);
    
    // 参数在一行内显示
    ctx.font = `${fontSize}px sans-serif`;
    ctx.textAlign = 'left';
    
    const spacing = legendWidth / 6;
    let currentX = x;
    
    // 叶片
    ctx.fillStyle = '#1f2937';
    ctx.fillText(`叶片: ${bladeCount}片`, currentX, y + 5);
    currentX += spacing;
    
    // 风速
    ctx.fillStyle = '#6b7280';
    ctx.fillText(`风速: ${windSpeed.toFixed(1)}m/s`, currentX, y + 5);
    currentX += spacing;
    
    // 速度
    ctx.fillStyle = '#2563eb';
    ctx.fillText(`速度: ${bladeVelocity.toFixed(2)}m/s`, currentX, y + 5);
    currentX += spacing;
    
    // 扭矩
    ctx.fillStyle = '#059669';
    ctx.fillText(`扭矩: ${totalTorque.toFixed(1)}N·m`, currentX, y + 5);
    currentX += spacing;
    
    // 功率
    ctx.fillStyle = '#d97706';
    ctx.fillText(`功率: ${(powerOutput / 1000).toFixed(2)}kW`, currentX, y + 5);
    currentX += spacing;
    
    // 发电机
    ctx.fillStyle = '#7c3aed';
    ctx.fillText(`发电机: ${activeGeneratorCount}/${TOTAL_GENERATOR_COUNT}台`, currentX, y + 5);
  }, [bladeCount, windSpeed, bladeVelocity, totalTorque, powerOutput, activeGeneratorCount]);

  // 动画循环参数
  const paramsRef = useRef({
    windSpeed,
    trackRadius,
    animationSpeed,
    bladeCount,
    realTrackRadius: TRACK_RADIUS,
  });
  
  // 同步 dimensions 到 ref
  const dimensionsRef = useRef(dimensions);
  const displayTrackRadiusRef = useRef(displayTrackRadius);
  
  useEffect(() => {
    dimensionsRef.current = dimensions;
    displayTrackRadiusRef.current = displayTrackRadius;
  }, [dimensions, displayTrackRadius]);
  
  useEffect(() => {
    paramsRef.current = {
      windSpeed,
      trackRadius: displayTrackRadius,
      animationSpeed,
      bladeCount,
      realTrackRadius: TRACK_RADIUS,
    };
  }, [windSpeed, displayTrackRadius, animationSpeed, bladeCount]);
  
  // 初始化和启动动画
  useEffect(() => {
    const { trackRadius: tr, bladeCount: bc, realTrackRadius } = paramsRef.current;
    
    // 初始化叶片
    const initialBlades: BladeData[] = [];
    
    const warmupWindSpeed = 10;
    const warmupVelocity = 0;
    const warmupArea = BLADE_AREA;
    
    for (let i = 0; i < bc; i++) {
      const positionAngle = (360 / bc) * i;
      
      let prevBladeAngle: number | null = null;
      let prevChordAngle: number | null = null;
      let prevBulgeDirection: number | null = null;
      
      for (let step = 0; step < 24; step++) {
        const posAngle = positionAngle + (step * 15);
        const result = optimizeBladeWithContinuity(
          posAngle,
          prevBladeAngle,
          prevChordAngle,
          prevBulgeDirection,
          warmupWindSpeed,
          warmupVelocity,
          warmupArea,
          realTrackRadius
        );
        prevBladeAngle = result.optimalBladeAngle;
        prevChordAngle = result.optimalChordAngle;
        prevBulgeDirection = result.bulgeDirection;
      }
      
      const finalResult = optimizeBladeWithContinuity(
        positionAngle,
        prevBladeAngle,
        prevChordAngle,
        prevBulgeDirection,
        warmupWindSpeed,
        warmupVelocity,
        warmupArea,
        realTrackRadius
      );
      
      initialBlades.push({
        id: i,
        positionAngle,
        bladeAngle: finalResult.optimalBladeAngle,
        chordAngle: finalResult.optimalChordAngle,
        bladeShaftAngle: 30,
        tangentialForce: 0,
        normalForce: 0,
        bulgeDirection: finalResult.bulgeDirection,
        bulgeAmount: finalResult.bulgeAmount,
        x: 0,
        y: 0,
      });
    }
    bladesRef.current = initialBlades;
    
    bladesRef.current.forEach(blade => {
      const rad = (blade.positionAngle * Math.PI) / 180;
      blade.x = tr * Math.cos(rad);
      blade.y = tr * Math.sin(rad);
    });
    
    velocityRef.current = 0;
    timeRef.current = 0;
    
    // 初始化发电机系统
    generatorSystemRef.current = updateGeneratorSystemState(0);
    
    // 记录上一次使用的轨道半径，用于检测尺寸变化
    let lastTr = 0;
    
    // 动画函数
    const animate = (timestamp: number) => {
      const deltaTime = timeRef.current ? (timestamp - timeRef.current) / 1000 : 0.016;
      timeRef.current = timestamp;
      
      const canvas = canvasRef.current;
      if (!canvas) {
        animationFrameRef.current = requestAnimationFrame(animate);
        return;
      }
      
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        animationFrameRef.current = requestAnimationFrame(animate);
        return;
      }
      
      const { windSpeed: ws, animationSpeed: as, bladeCount: bc, realTrackRadius } = paramsRef.current;
      const { width: w, height: h } = dimensionsRef.current;
      const tr = displayTrackRadiusRef.current; // 动态获取显示用的轨道半径
      
      // 检测尺寸变化，重新计算所有叶片位置
      if (lastTr !== 0 && tr !== lastTr) {
        bladesRef.current.forEach(blade => {
          const rad = (blade.positionAngle * Math.PI) / 180;
          blade.x = tr * Math.cos(rad);
          blade.y = tr * Math.sin(rad);
        });
      }
      lastTr = tr;
      
      const blades = bladesRef.current;
      const currentVelocity = velocityRef.current;
      
      let totalTangentialForce = 0;
      let totalTorque = 0;
      
      if (blades.length !== bc) {
        const currentOffset = blades.length > 0 ? blades[0].positionAngle : 0;
        
        blades.length = 0;
        for (let i = 0; i < bc; i++) {
          const positionAngle = (currentOffset + (360 / bc) * i) % 360;
          
          let prevBladeAngle: number | null = null;
          let prevChordAngle: number | null = null;
          let prevBulgeDirection: number | null = null;
          
          for (let step = 0; step < 24; step++) {
            const posAngle = positionAngle + (step * 15);
            const result = optimizeBladeWithContinuity(
              posAngle,
              prevBladeAngle,
              prevChordAngle,
              prevBulgeDirection,
              ws,
              currentVelocity,
              BLADE_AREA,
              realTrackRadius
            );
            prevBladeAngle = result.optimalBladeAngle;
            prevChordAngle = result.optimalChordAngle;
            prevBulgeDirection = result.bulgeDirection;
          }
          
          const result = optimizeBladeWithContinuity(
            positionAngle,
            prevBladeAngle,
            prevChordAngle,
            prevBulgeDirection,
            ws,
            currentVelocity,
            BLADE_AREA,
            realTrackRadius
          );
          
          blades.push({
            id: i,
            positionAngle,
            bladeAngle: result.optimalBladeAngle,
            chordAngle: result.optimalChordAngle,
            bladeShaftAngle: 30,
            tangentialForce: 0,
            normalForce: 0,
            bulgeDirection: result.bulgeDirection,
            bulgeAmount: result.bulgeAmount,
            x: 0,
            y: 0,
          });
        }
      }
      
      blades.forEach((blade) => {
        const result = optimizeBladeWithContinuity(
          blade.positionAngle,
          blade.bladeAngle,
          blade.chordAngle,
          blade.bulgeDirection,
          ws,
          currentVelocity,
          BLADE_AREA,
          realTrackRadius
        );
        
        blade.bladeAngle = result.optimalBladeAngle;
        blade.chordAngle = result.optimalChordAngle;
        blade.bulgeDirection = result.bulgeDirection;
        blade.bulgeAmount = result.bulgeAmount;
        blade.tangentialForce = result.tangentialForce;
        blade.normalForce = result.normalForceMagnitude;
        
        totalTangentialForce += blade.tangentialForce;
        totalTorque += result.torque;
        
        const rad = (blade.positionAngle * Math.PI) / 180;
        blade.x = tr * Math.cos(rad);
        blade.y = tr * Math.sin(rad);
      });
      
      // 计算物理
      const totalMass = bc * BLADE_MASS;
      const frictionForce = FRICTION_COEFF * totalMass * GRAVITY;
      
      const power = totalTangentialForce * currentVelocity;
      const activeGenCount = updateGeneratorState(power);
      const generatorLoadForce = activeGenCount * GENERATOR_LOAD;
      const totalResistance = frictionForce + generatorLoadForce;
      
      const netForce = totalTangentialForce - totalResistance;
      const acceleration = netForce / totalMass;
      
      let newVelocity = currentVelocity + acceleration * deltaTime * as;
      if (newVelocity < 0) newVelocity = 0;
      const maxVelocity = ws * 0.8;
      if (newVelocity > maxVelocity) newVelocity = maxVelocity;
      velocityRef.current = newVelocity;
      
      const trackCircumference = 2 * Math.PI * realTrackRadius;
      const angularSpeed = (newVelocity / trackCircumference) * 360;
      
      blades.forEach(blade => {
        blade.positionAngle = (blade.positionAngle + angularSpeed * deltaTime * as) % 360;
      });
      
      // 更新发电机齿轮（只旋转工作中的）
      const gearSpeed = angularSpeed * 4 * as;
      if (generatorSystemRef.current) {
        generatorSystemRef.current.generators.forEach(gen => {
          if (gen.isActive) {
            generatorAnglesRef.current[gen.id] = (generatorAnglesRef.current[gen.id] + gearSpeed * deltaTime) % 360;
          }
        });
      }
      
      // 更新显示状态
      setBladeVelocity(newVelocity);
      setTotalTorque(totalTorque);
      setPowerOutput(power);
      setActiveGeneratorCount(activeGenCount);
      
      // 绘制
      const centerX = w / 2;
      const centerY = h / 2;
      
      ctx.fillStyle = '#f3f4f6';
      ctx.fillRect(0, 0, w, h);
      
      drawTrack(ctx, centerX, centerY);
      drawGenerators(ctx, centerX, centerY);
      
      blades.forEach(blade => {
        drawSailBlade(ctx, centerX + blade.x, centerY + blade.y, blade.positionAngle, blade.bladeAngle, 15, blade.id, blade.tangentialForce, blade.bulgeDirection, blade.bulgeAmount);
      });
      
      drawWindIndicator(ctx, centerX, centerY, ws);
      drawLegend(ctx, 15, h - 25);
      
      const titleFontSize = Math.max(12, tr * 0.08);
      ctx.fillStyle = '#1f2937';
      ctx.font = `bold ${titleFontSize}px sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillText('轨道式风力发电机 - 俯视图', 15, 22);
      
      animationFrameRef.current = requestAnimationFrame(animate);
    };
    
    animationFrameRef.current = requestAnimationFrame(animate);
    
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, []);

  return (
    <div ref={containerRef} className="w-full h-full flex items-center justify-center">
      <canvas
        ref={canvasRef}
        width={dimensions.width}
        height={dimensions.height}
        className="rounded-lg"
        style={{ background: '#f3f4f6' }}
      />
    </div>
  );
}
