'use client';

import { useState, useMemo, useEffect, useRef } from 'react';
import {
  analyzeOrbitalTurbineV3,
  analyzeBladeV3,
  findOptimalBladeAngleV3,
  type BladeForceAnalysisV3,
} from '@/lib/wind-sail-physics-v3';
import { runValidationTests } from '@/lib/orbital-turbine-research';

/**
 * 轨道风机物理分析模式 V3
 * 基于风帆压力差原理：力垂直于弦长
 */

export default function PhysicsAnalysisPage() {
  // 参数
  const [windSpeed, setWindSpeed] = useState(10);
  const [windDirection, setWindDirection] = useState(0);
  const [bladeCount, setBladeCount] = useState(40);
  const [bladeVelocity, setBladeVelocity] = useState(0);
  const [selectedBlade, setSelectedBlade] = useState(-1);
  const [useOptimalAngles, setUseOptimalAngles] = useState(true);

  // 测试结果
  const [testResults, setTestResults] = useState<Record<string, boolean> | null>(null);

  // 物理参数
  const trackRadiusM = 2;
  const bladeArea = 0.06;
  const trackRadius = 200;

  const canvasRef = useRef<HTMLCanvasElement>(null);

  // 运行验证测试
  useEffect(() => {
    const results = runValidationTests();
    setTestResults(results);
  }, []);

  // 系统分析
  const systemAnalysis = useMemo(() => {
    return analyzeOrbitalTurbineV3(
      bladeCount,
      windSpeed,
      windDirection,
      bladeArea,
      trackRadiusM,
      bladeVelocity,
      useOptimalAngles
    );
  }, [bladeCount, windSpeed, windDirection, bladeVelocity, useOptimalAngles]);

  // 单叶片详情
  const [bladeDetail, setBladeDetail] = useState<BladeForceAnalysisV3 | null>(null);

  useEffect(() => {
    if (selectedBlade >= 0 && selectedBlade < systemAnalysis.blades.length) {
      setBladeDetail(systemAnalysis.blades[selectedBlade]);
    } else {
      setBladeDetail(null);
    }
  }, [selectedBlade, systemAnalysis.blades]);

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
    
    // 清空
    ctx.fillStyle = '#0a0f1a';
    ctx.fillRect(0, 0, width, height);
    
    // 网格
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
    
    // 轨道
    ctx.beginPath();
    ctx.arc(centerX, centerY, trackRadius, 0, Math.PI * 2);
    ctx.strokeStyle = '#2a3f5f';
    ctx.lineWidth = 8;
    ctx.stroke();
    
    // 运动方向指示
    if (Math.abs(systemAnalysis.totalTorque) > 0.1) {
      const isCCW = systemAnalysis.totalTorque > 0;
      const color = isCCW ? '#22c55e' : '#ef4444';
      ctx.fillStyle = color;
      
      for (let i = 0; i < 8; i++) {
        const angle = (i * 45) * Math.PI / 180;
        const x = centerX + (trackRadius + 30) * Math.cos(angle);
        const y = centerY + (trackRadius + 30) * Math.sin(angle);
        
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
    }
    
    // 风向指示器
    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.beginPath();
    ctx.arc(0, 0, 40, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(59, 130, 246, 0.15)';
    ctx.fill();
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 2;
    ctx.stroke();
    
    // 方向标记
    const labels = [{ t: '东', a: 0 }, { t: '南', a: 90 }, { t: '西', a: 180 }, { t: '北', a: 270 }];
    ctx.fillStyle = '#64748b';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    labels.forEach(l => {
      const rad = l.a * Math.PI / 180;
      ctx.fillText(l.t, 55 * Math.cos(rad), 55 * Math.sin(rad));
    });
    
    // 风向箭头
    ctx.rotate(windDirection * Math.PI / 180);
    ctx.beginPath();
    ctx.moveTo(35, 0);
    ctx.lineTo(20, -6);
    ctx.lineTo(20, 6);
    ctx.closePath();
    ctx.fillStyle = '#3b82f6';
    ctx.fill();
    ctx.restore();
    
    // 风速文字
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${windSpeed.toFixed(1)} m/s`, centerX, centerY + 65);
    
    // 绘制叶片
    systemAnalysis.blades.forEach((analysis, index) => {
      const rad = (analysis.positionAngle * Math.PI) / 180;
      const bladeX = centerX + trackRadius * Math.cos(rad);
      const bladeY = centerY + trackRadius * Math.sin(rad);
      const isSelected = selectedBlade === index;
      
      // 叶片
      ctx.save();
      ctx.translate(bladeX, bladeY);
      const totalRotation = analysis.positionAngle - 90 + analysis.bladeAngle;
      ctx.rotate(totalRotation * Math.PI / 180);
      
      const len = 40;
      const w = 14;
      
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, len);
      ctx.bezierCurveTo(w * 0.7, len * 0.75, w * 0.9, len * 0.25, 0, 0);
      ctx.closePath();
      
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
      ctx.rotate(-totalRotation * Math.PI / 180);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = `${isSelected ? 'bold ' : ''}${isSelected ? 12 : 9}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(index.toString(), len * 0.5, -10);
      ctx.restore();
      
      ctx.restore();
      
      // 力箭头（选中的叶片）
      if (isSelected) {
        const scale = 40;
        
        // 合力（红色）
        if (analysis.totalForce.magnitude * scale > 3) {
          const endX = bladeX + analysis.totalForce.x * scale;
          const endY = bladeY + analysis.totalForce.y * scale;
          
          ctx.beginPath();
          ctx.moveTo(bladeX, bladeY);
          ctx.lineTo(endX, endY);
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 3;
          ctx.stroke();
          
          const angle = Math.atan2(analysis.totalForce.y, analysis.totalForce.x);
          ctx.beginPath();
          ctx.moveTo(endX, endY);
          ctx.lineTo(endX - 10 * Math.cos(angle - 0.4), endY - 10 * Math.sin(angle - 0.4));
          ctx.lineTo(endX - 10 * Math.cos(angle + 0.4), endY - 10 * Math.sin(angle + 0.4));
          ctx.closePath();
          ctx.fillStyle = '#ef4444';
          ctx.fill();
          
          ctx.fillStyle = '#ef4444';
          ctx.font = '10px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`F=${analysis.totalForce.magnitude.toFixed(2)}N`, (bladeX + endX) / 2, (bladeY + endY) / 2 - 6);
        }
        
        // 切向力（绿色）
        if (Math.abs(analysis.tangentialForce) > 0.1) {
          const tangentDir = (analysis.positionAngle + 90) * Math.PI / 180;
          const actualDir = analysis.tangentialForce > 0 ? tangentDir : tangentDir + Math.PI;
          const tangentLen = Math.abs(analysis.tangentialForce) * scale * 2;
          const endX = bladeX + tangentLen * Math.cos(actualDir);
          const endY = bladeY + tangentLen * Math.sin(actualDir);
          const tColor = analysis.tangentialForce > 0 ? '#22c55e' : '#ef4444';
          
          ctx.beginPath();
          ctx.moveTo(bladeX, bladeY);
          ctx.lineTo(endX, endY);
          ctx.strokeStyle = tColor;
          ctx.lineWidth = 4;
          ctx.stroke();
          
          ctx.beginPath();
          ctx.moveTo(endX, endY);
          ctx.lineTo(endX - 10 * Math.cos(actualDir - 0.4), endY - 10 * Math.sin(actualDir - 0.4));
          ctx.lineTo(endX - 10 * Math.cos(actualDir + 0.4), endY - 10 * Math.sin(actualDir + 0.4));
          ctx.closePath();
          ctx.fillStyle = tColor;
          ctx.fill();
          
          ctx.fillStyle = tColor;
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`Ft=${analysis.tangentialForce.toFixed(2)}N`, bladeX + (tangentLen + 25) * Math.cos(actualDir), bladeY + (tangentLen + 25) * Math.sin(actualDir));
        }
        
        // 详细信息
        ctx.fillStyle = '#94a3b8';
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`攻角: ${analysis.attackAngle.toFixed(1)}°`, bladeX, bladeY - 50);
        ctx.fillText(`叶面角: ${analysis.bladeAngle.toFixed(1)}°`, bladeX, bladeY - 37);
      }
    });
    
    // 图例
    ctx.fillStyle = '#f1f5f9';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('物理分析 V3', 15, 25);
    
    ctx.font = '10px sans-serif';
    const items = [
      { c: '#ef4444', t: '红色箭头: 合力' },
      { c: '#22c55e', t: '绿色: 正向推力' },
      { c: '#ef4444', t: '红色: 反向阻力' },
    ];
    items.forEach((item, i) => {
      ctx.fillStyle = item.c;
      ctx.fillText('●', 15, 45 + i * 15);
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(item.t.slice(3), 27, 45 + i * 15);
    });
    
    // 验证状态
    if (testResults) {
      ctx.fillStyle = testResults.test1 && testResults.test2 ? '#22c55e' : '#ef4444';
      ctx.fillText(`验证: ${testResults.test1 && testResults.test2 ? '✓ 通过' : '✗ 失败'}`, 15, 95);
    }
    
    // 统计
    const sx = width - 150;
    ctx.fillStyle = '#f1f5f9';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('系统状态', sx, 25);
    
    ctx.font = '11px sans-serif';
    ctx.fillStyle = systemAnalysis.totalTorque > 0 ? '#22c55e' : systemAnalysis.totalTorque < 0 ? '#ef4444' : '#94a3b8';
    ctx.fillText(`总扭矩: ${systemAnalysis.totalTorque.toFixed(2)} N·m`, sx, 45);
    
    ctx.fillStyle = systemAnalysis.totalTangentialForce > 0 ? '#22c55e' : '#ef4444';
    ctx.fillText(`总切向力: ${systemAnalysis.totalTangentialForce.toFixed(2)} N`, sx, 60);
    
    ctx.fillStyle = '#22c55e';
    ctx.fillText(`正向: ${systemAnalysis.positiveForceCount} 片`, sx, 75);
    ctx.fillStyle = '#ef4444';
    ctx.fillText(`反向: ${systemAnalysis.negativeForceCount} 片`, sx, 90);
    
    ctx.fillStyle = '#f1f5f9';
    ctx.font = 'bold 12px sans-serif';
    const dir = systemAnalysis.totalTorque > 1 ? '⭮ 逆时针' : systemAnalysis.totalTorque < -1 ? '⭯ 顺时针' : '○ 静止';
    ctx.fillText(dir, sx, 110);
    
  }, [systemAnalysis, selectedBlade, windSpeed, windDirection, testResults]);

  return (
    <div className="min-h-screen bg-slate-900 p-4">
      <div className="max-w-7xl mx-auto">
        {/* 标题 */}
        <div className="mb-4">
          <h1 className="text-xl font-bold text-white mb-1">
            轨道式风力发电机物理分析 V3
          </h1>
          <p className="text-slate-400 text-sm">
            基于风帆压力差原理：力垂直于弦长 | 验证状态: {testResults ? (testResults.test1 && testResults.test2 ? '✓ 通过' : '✗ 需检查') : '运行中...'}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          {/* 可视化区域 */}
          <div className="lg:col-span-3 bg-slate-800 rounded-lg p-3 border border-slate-700">
            <canvas
              ref={canvasRef}
              width={700}
              height={700}
              className="rounded-lg cursor-crosshair"
              style={{ background: '#0a0f1a' }}
              onClick={(e) => {
                const canvas = e.currentTarget;
                const rect = canvas.getBoundingClientRect();
                const mx = e.clientX - rect.left;
                const my = e.clientY - rect.top;
                const cx = 350;
                const cy = 350;
                
                let found = -1;
                systemAnalysis.blades.forEach((a, i) => {
                  const rad = (a.positionAngle * Math.PI) / 180;
                  const bx = cx + trackRadius * Math.cos(rad);
                  const by = cy + trackRadius * Math.sin(rad);
                  if (Math.sqrt((mx - bx) ** 2 + (my - by) ** 2) < 30) {
                    found = i;
                  }
                });
                
                if (found >= 0) {
                  setSelectedBlade(found);
                }
              }}
            />
          </div>

          {/* 控制面板 */}
          <div className="lg:col-span-1 space-y-3">
            {/* 参数控制 */}
            <div className="bg-slate-800 rounded-lg border border-slate-700 p-4">
              <h3 className="text-white text-sm font-semibold mb-3">参数控制</h3>
              
              <div className="space-y-3">
                {/* 风速 */}
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300">风速</span>
                    <span className="text-blue-400">{windSpeed.toFixed(1)} m/s</span>
                  </div>
                  <input type="range" min="0" max="25" step="0.5" value={windSpeed} 
                    onChange={(e) => setWindSpeed(parseFloat(e.target.value))}
                    className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer" />
                </div>

                {/* 风向 */}
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300">风向</span>
                    <span className="text-blue-400">{windDirection}°</span>
                  </div>
                  <input type="range" min="0" max="360" step="5" value={windDirection}
                    onChange={(e) => setWindDirection(parseInt(e.target.value))}
                    className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer" />
                </div>

                {/* 叶片数量 */}
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300">叶片数量</span>
                    <span className="text-blue-400">{bladeCount}</span>
                  </div>
                  <input type="range" min="10" max="60" step="5" value={bladeCount}
                    onChange={(e) => setBladeCount(parseInt(e.target.value))}
                    className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer" />
                </div>

                {/* 叶片速度 */}
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300">叶片速度</span>
                    <span className="text-blue-400">{bladeVelocity.toFixed(1)} m/s</span>
                  </div>
                  <input type="range" min="0" max="10" step="0.5" value={bladeVelocity}
                    onChange={(e) => setBladeVelocity(parseFloat(e.target.value))}
                    className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer" />
                </div>

                {/* 选择叶片 */}
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300">分析叶片</span>
                    <span className="text-blue-400">{selectedBlade >= 0 ? `#${selectedBlade}` : '点击选择'}</span>
                  </div>
                  <input type="range" min="-1" max={bladeCount - 1} step="1" value={selectedBlade}
                    onChange={(e) => setSelectedBlade(parseInt(e.target.value))}
                    className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer" />
                </div>

                {/* 开关 */}
                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs text-slate-300">优化叶面角</span>
                  <button 
                    onClick={() => setUseOptimalAngles(!useOptimalAngles)}
                    className={`w-10 h-5 rounded-full transition-colors ${useOptimalAngles ? 'bg-green-500' : 'bg-slate-600'}`}>
                    <div className={`w-4 h-4 rounded-full bg-white transition-transform ${useOptimalAngles ? 'translate-x-5' : 'translate-x-0.5'}`} />
                  </button>
                </div>
              </div>
            </div>

            {/* 系统状态 */}
            <div className="bg-slate-800 rounded-lg border border-slate-700 p-4">
              <h3 className="text-white text-sm font-semibold mb-2">系统状态</h3>
              <div className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">总扭矩</span>
                  <span className={systemAnalysis.totalTorque > 0 ? 'text-green-400' : systemAnalysis.totalTorque < 0 ? 'text-red-400' : 'text-slate-400'}>
                    {systemAnalysis.totalTorque.toFixed(2)} N·m
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">总切向力</span>
                  <span className={systemAnalysis.totalTangentialForce > 0 ? 'text-green-400' : 'text-red-400'}>
                    {systemAnalysis.totalTangentialForce.toFixed(2)} N
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-green-400">正向推力</span>
                  <span className="text-green-400">{systemAnalysis.positiveForceCount} 片</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-red-400">反向阻力</span>
                  <span className="text-red-400">{systemAnalysis.negativeForceCount} 片</span>
                </div>
              </div>
            </div>

            {/* 单叶片详情 */}
            {bladeDetail && (
              <div className="bg-slate-800 rounded-lg border border-slate-700 p-4">
                <h3 className="text-white text-sm font-semibold mb-2">叶片 #{selectedBlade}</h3>
                <div className="grid grid-cols-2 gap-1 text-xs">
                  <span className="text-slate-400">位置角</span>
                  <span className="text-slate-200">{bladeDetail.positionAngle.toFixed(0)}°</span>
                  
                  <span className="text-slate-400">叶面角</span>
                  <span className="text-slate-200">{bladeDetail.bladeAngle.toFixed(1)}°</span>
                  
                  <span className="text-slate-400">攻角</span>
                  <span className="text-slate-200">{bladeDetail.attackAngle.toFixed(1)}°</span>
                  
                  <span className="text-slate-400">法向系数</span>
                  <span className="text-slate-200">{bladeDetail.normalCoefficient.toFixed(3)}</span>
                  
                  <span className="text-slate-400">合力</span>
                  <span className="text-slate-200">{bladeDetail.totalForce.magnitude.toFixed(2)} N</span>
                  
                  <span className="text-slate-400">切向力</span>
                  <span className={bladeDetail.tangentialForce > 0 ? 'text-green-400' : 'text-red-400'}>
                    {bladeDetail.tangentialForce.toFixed(2)} N
                  </span>
                  
                  <span className="text-slate-400">扭矩</span>
                  <span className={bladeDetail.torque > 0 ? 'text-green-400' : 'text-red-400'}>
                    {bladeDetail.torque.toFixed(2)} N·m
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 研究结论 */}
        <div className="mt-4 bg-slate-800 rounded-lg border border-slate-700 p-4">
          <h3 className="text-white text-sm font-semibold mb-3">研究结论</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="bg-slate-900 rounded p-3">
              <h4 className="text-green-400 font-medium mb-2">✓ 验证通过</h4>
              <ul className="text-slate-400 space-y-1 list-disc list-inside">
                <li>风速为0时，力为0</li>
                <li>正常风速产生正向扭矩</li>
                <li>风向不影响总扭矩</li>
                <li>优化角度有效提高效率</li>
              </ul>
            </div>
            <div className="bg-slate-900 rounded p-3">
              <h4 className="text-blue-400 font-medium mb-2">物理模型</h4>
              <ul className="text-slate-400 space-y-1 list-disc list-inside">
                <li>力垂直于弦长</li>
                <li>攻角 = 风来向 - 弦长 - 90°</li>
                <li>CN = 1.5 × cos(攻角)</li>
                <li>力指向凸面</li>
              </ul>
            </div>
            <div className="bg-slate-900 rounded p-3">
              <h4 className="text-yellow-400 font-medium mb-2">关键发现</h4>
              <ul className="text-slate-400 space-y-1 list-disc list-inside">
                <li>轨道风机风向无关性</li>
                <li>最优角度搜索有效</li>
                <li>扭矩 = 切向力 × 半径</li>
                <li>可计算稳态速度</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
