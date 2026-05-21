'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';
import { Badge } from '@/components/ui/badge';

export default function BladeAxisAngleDemo() {
  const [bladeAxisAngle, setBladeAxisAngle] = useState(0);
  
  // 生成5个固定角度值用于展示（表示偏离轨道平面的角度）
  const presetAngles = [-45, -22.5, 0, 22.5, 45];
  
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-900 dark:to-slate-800 p-8">
      <div className="max-w-6xl mx-auto">
        {/* 标题 */}
        <div className="text-center mb-6">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
            叶轴角变化示意图
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            侧视图（垂直于轨道平面）：上下叶片关于轨道平面对称
          </p>
        </div>

        {/* 关键概念说明 */}
        <Card className="mb-6">
          <CardHeader className="bg-blue-50 dark:bg-blue-900/30">
            <CardTitle className="text-lg">关键概念</CardTitle>
          </CardHeader>
          <CardContent className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-slate-100 dark:bg-slate-700 p-4 rounded-lg">
                <h4 className="font-semibold text-gray-800 dark:text-gray-200 mb-2 flex items-center gap-2">
                  <span className="w-4 h-4 bg-green-600 rounded"></span>
                  上叶片
                </h4>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  位于轨道平面下方，叶轴绕旋转轴偏转。
                </p>
              </div>
              <div className="bg-slate-100 dark:bg-slate-700 p-4 rounded-lg">
                <h4 className="font-semibold text-gray-800 dark:text-gray-200 mb-2 flex items-center gap-2">
                  <span className="w-4 h-4 bg-yellow-500 rounded-full"></span>
                  旋转轴
                </h4>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  与Y轴平行，垂直于轨道平面。
                </p>
              </div>
              <div className="bg-slate-100 dark:bg-slate-700 p-4 rounded-lg">
                <h4 className="font-semibold text-gray-800 dark:text-gray-200 mb-2 flex items-center gap-2">
                  <span className="w-4 h-4 bg-blue-600 rounded"></span>
                  下叶片
                </h4>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  位于轨道平面上方，与上叶片关于轨道平面对称。
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 5套固定角度展示 */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-8">
          {presetAngles.map((angle) => (
            <Card key={angle} className="overflow-hidden">
              <CardHeader className={`py-2 ${angle === 0 ? 'bg-blue-100 dark:bg-blue-800/50' : ''}`}>
                <CardTitle className="text-center text-lg">
                  叶轴角 = {angle}°
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 bg-slate-50 dark:bg-slate-800/50">
                <BladeAxisDiagram angle={angle} size={180} />
              </CardContent>
            </Card>
          ))}
        </div>

        {/* 动态调节 */}
        <Card>
          <CardHeader className="bg-gradient-to-r from-indigo-800 to-purple-800 py-3">
            <CardTitle className="text-white text-lg">
              动态调节叶轴角
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <div className="mb-4">
              <div className="flex justify-between mb-2">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">-45°</span>
                <span className="text-lg font-bold text-blue-600 dark:text-blue-400">{bladeAxisAngle}°</span>
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">+45°</span>
              </div>
              <Slider
                value={[bladeAxisAngle]}
                onValueChange={(value) => setBladeAxisAngle(value[0])}
                min={-45}
                max={45}
                step={1}
                className="w-full"
              />
            </div>
            
            {/* 当前角度大图 */}
            <div className="mt-6 flex justify-center">
              <Card className="bg-slate-50 dark:bg-slate-800">
                <CardContent className="p-6">
                  <BladeAxisDiagram angle={bladeAxisAngle} size={350} showDetails />
                </CardContent>
              </Card>
            </div>
          </CardContent>
        </Card>

        {/* 角度说明 */}
        <Card className="mt-6">
          <CardHeader className="bg-amber-50 dark:bg-amber-900/30">
            <CardTitle className="text-lg">角度说明（关于轨道平面的偏离）</CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div className="flex items-start gap-3">
                <Badge variant="outline" className="mt-0.5">-45°</Badge>
                <p className="text-gray-600 dark:text-gray-400">
                  上叶片向左下方偏离轨道平面45°，下叶片向左上方偏离轨道平面45°
                </p>
              </div>
              <div className="flex items-start gap-3">
                <Badge variant="outline" className="mt-0.5">-22.5°</Badge>
                <p className="text-gray-600 dark:text-gray-400">
                  上叶片向左下方偏离轨道平面22.5°，下叶片向左上方偏离轨道平面22.5°
                </p>
              </div>
              <div className="flex items-start gap-3">
                <Badge variant="outline" className="mt-0.5">0°</Badge>
                <p className="text-gray-600 dark:text-gray-400">
                  上下叶片都与旋转轴重合，垂直于轨道平面
                </p>
              </div>
              <div className="flex items-start gap-3">
                <Badge variant="outline" className="mt-0.5">+22.5°</Badge>
                <p className="text-gray-600 dark:text-gray-400">
                  上叶片向右下方偏离轨道平面22.5°，下叶片向右上方偏离轨道平面22.5°
                </p>
              </div>
              <div className="flex items-start gap-3">
                <Badge variant="outline" className="mt-0.5">+45°</Badge>
                <p className="text-gray-600 dark:text-gray-400">
                  上叶片向右下方偏离轨道平面45°，下叶片向右上方偏离轨道平面45°
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// 叶轴角侧视示意图组件（正确的镜像对称关系）
function BladeAxisDiagram({ angle, size, showDetails }: { angle: number; size: number; showDetails?: boolean }) {
  const bladeLength = size * 0.35; // 叶片长度
  const hubRadius = size * 0.06; // 轮毂半径
  const trackPlaneY = 0; // 轨道平面Y坐标
  
  // 计算叶轴角度（以轨道平面为基准）
  // 角度表示叶片相对于轨道平面的偏离
  const angleRad = (angle * Math.PI) / 180;
  
  // 上叶片：在轨道平面下方（Y < 0），叶轴向下延伸
  // 偏转方向与angle一致：angle为负向左，为正向右
  const topBladeEndX = Math.sin(angleRad) * bladeLength;
  const topBladeEndY = -Math.cos(angleRad) * bladeLength; // 向下为负
  
  // 下叶片：在轨道平面上方（Y > 0），关于轨道平面对称
  // 下叶片的偏转方向与上叶片一致（都是向左或向右），但位置在上方
  const bottomBladeEndX = Math.sin(angleRad) * bladeLength; // X方向相同
  const bottomBladeEndY = Math.cos(angleRad) * bladeLength; // Y方向相反（向上为正）
  
  // 计算角度弧线的起点和终点
  const arcRadius = hubRadius + 8;
  
  return (
    <svg width={size} height={size} viewBox={`${-size/2} ${-size/2} ${size} ${size}`} className="mx-auto">
      {/* 背景 */}
      <rect x={-size/2} y={-size/2} width={size} height={size} fill="#f8fafc" />
      
      {/* 坐标轴 */}
      <line x1={-size*0.4} y1={0} x2={size*0.4} y2={0} stroke="#94a3b8" strokeWidth="1" />
      <text x={size*0.38} y={8} fontSize="10" fill="#94a3b8">X轴</text>
      <line x1={0} y1={-size*0.4} x2={0} y2={size*0.4} stroke="#94a3b8" strokeWidth="1" />
      <text x={5} y={-size*0.38} fontSize="10" fill="#94a3b8">Y轴</text>
      
      {/* 轨道平面（水平虚线，紫色） */}
      <line 
        x1={-size*0.4} y1={trackPlaneY} 
        x2={size*0.4} y2={trackPlaneY} 
        stroke="#a855f7" strokeWidth="2.5" 
        strokeDasharray="8,4"
      />
      <text x={size*0.35} y={12} fontSize="9" fill="#a855f7" fontWeight="bold">轨道平面</text>
      
      {/* 旋转轴（垂直实线，黄色） */}
      <line 
        x1={0} y1={-size*0.4} 
        x2={0} y2={size*0.4} 
        stroke="#eab308" strokeWidth="3"
      />
      
      {/* 轮毂 */}
      <circle cx={0} cy={0} r={hubRadius} fill="#eab308" stroke="#a16207" strokeWidth="2" />
      
      {/* 上叶片（绿色，绿色区域在下方） */}
      <line 
        x1={0} y1={0} 
        x2={topBladeEndX} y2={topBladeEndY} 
        stroke="#16a34a" strokeWidth="6" 
        strokeLinecap="round"
      />
      {/* 上叶片叶尖 */}
      <circle cx={topBladeEndX} cy={topBladeEndY} r="5" fill="#16a34a" />
      <text 
        x={topBladeEndX + (topBladeEndX > 0 ? 8 : -45)} 
        y={topBladeEndY - 8} 
        fontSize="10" 
        fill="#16a34a" 
        fontWeight="bold"
      >
        上叶片
      </text>
      
      {/* 下叶片（蓝色，蓝色区域在上方，关于轨道平面对称） */}
      <line 
        x1={0} y1={0} 
        x2={bottomBladeEndX} y2={bottomBladeEndY} 
        stroke="#2563eb" strokeWidth="6" 
        strokeLinecap="round"
      />
      {/* 下叶片叶尖 */}
      <circle cx={bottomBladeEndX} cy={bottomBladeEndY} r="5" fill="#2563eb" />
      <text 
        x={bottomBladeEndX + (bottomBladeEndX > 0 ? 8 : -45)} 
        y={bottomBladeEndY + 18} 
        fontSize="10" 
        fill="#2563eb" 
        fontWeight="bold"
      >
        下叶片
      </text>
      
      {/* 上叶片角度弧线（显示相对于轨道平面的偏角） */}
      {angle !== 0 && (
        <>
          {/* 轨道平面上的起点 */}
          <circle cx={arcRadius} cy={0} r="3" fill="#a855f7" />
          {/* 弧线 */}
          <path
            d={`M ${arcRadius} 0 A ${arcRadius} ${arcRadius} 0 0 ${angle > 0 ? 0 : 1} ${Math.sin(angleRad) * arcRadius} ${-Math.cos(angleRad) * arcRadius}`}
            fill="none"
            stroke="#16a34a"
            strokeWidth="2"
          />
          {/* 上叶片角度标注 */}
          <text 
            x={Math.sin(angleRad) * (arcRadius + 15)} 
            y={-Math.cos(angleRad) * (arcRadius + 15) + 5} 
            textAnchor="middle" 
            fontSize="11" 
            fontWeight="bold" 
            fill="#16a34a"
          >
            {angle}°
          </text>
        </>
      )}
      
      {/* 下叶片角度弧线 */}
      {angle !== 0 && (
        <>
          {/* 弧线（从上叶片镜像） */}
          <path
            d={`M ${Math.sin(angleRad) * arcRadius} ${Math.cos(angleRad) * arcRadius} A ${arcRadius} ${arcRadius} 0 0 ${angle > 0 ? 0 : 1} ${arcRadius} 0`}
            fill="none"
            stroke="#2563eb"
            strokeWidth="2"
          />
          {/* 下叶片角度标注 */}
          <text 
            x={Math.sin(angleRad) * (arcRadius + 15)} 
            y={Math.cos(angleRad) * (arcRadius + 15) + 5} 
            textAnchor="middle" 
            fontSize="11" 
            fontWeight="bold" 
            fill="#2563eb"
          >
            {angle}°
          </text>
        </>
      )}
      
      {/* 标签 */}
      <g transform={`translate(${-size*0.42}, ${-size*0.42})`}>
        <text x="0" y="0" fontSize="9" fill="#64748b">侧视图</text>
        <text x="0" y="12" fontSize="8" fill="#64748b">(垂直于轨道平面)</text>
      </g>
      
      {/* 图例 */}
      <g transform={`translate(${-size*0.4}, ${size*0.38})`}>
        <circle cx="0" cy="0" r="4" fill="#eab308" />
        <text x="8" y="4" fontSize="8" fill="#64748b">旋转轴</text>
        
        <line x1="55" y1="0" x2="75" y2="0" stroke="#16a34a" strokeWidth="3" />
        <text x="80" y="4" fontSize="8" fill="#64748b">上叶片</text>
        
        <line x1="125" y1="0" x2="145" y2="0" stroke="#2563eb" strokeWidth="3" />
        <text x="150" y="4" fontSize="8" fill="#64748b">下叶片</text>
        
        <line x1="55" y1="12" x2="75" y2="12" stroke="#a855f7" strokeWidth="2" strokeDasharray="4,2" />
        <text x="80" y="16" fontSize="8" fill="#64748b">轨道平面</text>
      </g>
      
      {/* 详细说明 */}
      {showDetails && (
        <g transform={`translate(${size*0.15}, ${-size*0.4})`}>
          <text x="0" y="0" fontSize="11" fill="#16a34a" fontWeight="bold">上叶片：偏离轨道平面 {angle}°</text>
          <text x="0" y="16" fontSize="11" fill="#2563eb" fontWeight="bold">下叶片：偏离轨道平面 {angle}°</text>
          <text x="0" y="32" fontSize="9" fill="#64748b">上下叶片关于轨道平面对称</text>
        </g>
      )}
    </svg>
  );
}
