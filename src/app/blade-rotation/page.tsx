'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, Check } from 'lucide-react';
import Link from 'next/link';
import { DashboardLayout } from '@/components/layout/dashboard-layout';

// 叶片旋转分析数据
const ROTATION_ANALYSIS = [
  {
    id: 1,
    name: '方案一：绕叶尖连线旋转',
    description: '叶片绕连接两个叶尖的连线（旋转轴）旋转，叶轴角变化',
    axisType: '叶尖连线（垂直轴）',
    motion: '绕垂直轴左右摆动',
    features: [
      '旋转轴固定不变（叶尖连线）',
      '叶片整体绕轴旋转',
      '叶轴角从+30°到-30°',
      '俯视图像旋转的桨叶'
    ],
  },
  {
    id: 2,
    name: '方案二：绕水平轴旋转',
    description: '叶片绕水平轴旋转（与叶尖连线垂直）',
    axisType: '水平轴（垂直于叶尖连线）',
    motion: '叶片上下倾斜',
    features: [
      '旋转轴在水平面内',
      '叶片向前后倾斜',
      '类似帆船转向',
      '侧视图显示倾斜变化'
    ],
  },
  {
    id: 3,
    name: '方案三：叶尖固定，整体倾斜',
    description: '叶尖位置固定，叶片整体向一侧倾斜',
    axisType: '叶尖处固定点',
    motion: '整体倾斜变形',
    features: [
      '叶尖为固定参考点',
      '叶片形状发生弯曲',
      '中间鼓起方向改变',
      '对称性保持'
    ],
  },
  {
    id: 4,
    name: '方案四：俯仰角+偏航角组合',
    description: '叶片同时有俯仰角（绕自身轴）和偏航角（绕垂直轴）',
    axisType: '双轴联动',
    motion: '复杂空间旋转',
    features: [
      '两个旋转自由度',
      '空间运动轨迹',
      '类似飞机姿态控制',
      '需要四元数表示'
    ],
  },
  {
    id: 5,
    name: '方案五：弦线方向改变',
    description: '叶片弦线方向（攻角）随叶轴角变化而改变',
    axisType: '弦线为参考',
    motion: '弦线扫过角度变化',
    features: [
      '弦线方向随时间变化',
      '攻角连续改变',
      '风力产生的力矩变化',
      '物理意义明确'
    ],
  },
];

export default function BladeRotationAnalysisPage() {
  const [selectedAnalysis, setSelectedAnalysis] = useState<number | null>(null);

  // 绘制SVG动画示意图
  const drawRotationDiagram = (id: number, angle: number) => {
    // angle: 0 = +30°, 1 = 0°, 2 = -30°
    const angleDeg = angle === 0 ? 30 : angle === 1 ? 0 : -30;
    const angleRad = (angleDeg * Math.PI) / 180;
    
    const width = 280;
    const height = 320;
    const centerX = width / 2;
    const centerY = height / 2 - 20;
    
    switch (id) {
      case 1: // 绕叶尖连线旋转
        return (
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
            {/* 背景 */}
            <rect width={width} height={height} fill="#f8fafc" className="dark:fill-slate-900"/>
            
            {/* 标题 */}
            <text x={centerX} y={20} textAnchor="middle" className="text-xs fill-slate-500 font-medium">
              方案一：绕叶尖连线旋转
            </text>
            
            {/* 地面参考线 */}
            <line x1={centerX - 80} y1={centerY + 60} x2={centerX + 80} y2={centerY + 60} 
                  stroke="#cbd5e1" strokeWidth="2" strokeDasharray="4,4"/>
            <text x={centerX + 85} y={centerY + 65} className="text-xs fill-slate-400">地面</text>
            
            {/* 旋转轴（叶尖连线）- 垂直于屏幕 */}
            <circle cx={centerX} cy={centerY} r="4" fill="#ef4444" stroke="#fff" strokeWidth="2"/>
            <line x1={centerX} y1={centerY - 70} x2={centerX} y2={centerY + 70} 
                  stroke="#ef4444" strokeWidth="3" strokeDasharray="6,3"/>
            <text x={centerX + 10} y={centerY - 75} className="text-xs fill-red-500 font-medium">旋转轴</text>
            
            {/* 叶片（上下对称）- 绕轴旋转 */}
            <g transform={`rotate(${angleDeg}, ${centerX}, ${centerY})`}>
              {/* 上叶片 */}
              <ellipse cx={centerX} cy={centerY - 45} rx="25" ry="40" 
                       fill="#22c55e" fillOpacity="0.7" stroke="#16a34a" strokeWidth="2"
                       transform={`rotate(-15, ${centerX}, ${centerY - 45})`}/>
              {/* 下叶片 */}
              <ellipse cx={centerX} cy={centerY + 45} rx="25" ry="40" 
                       fill="#22c55e" fillOpacity="0.7" stroke="#16a34a" strokeWidth="2"
                       transform={`rotate(15, ${centerX}, ${centerY + 45})`}/>
              {/* 鼓起效果 */}
              <ellipse cx={centerX + 15} cy={centerY} rx="10" ry="60" 
                       fill="#16a34a" fillOpacity="0.3"/>
            </g>
            
            {/* 叶轴角指示 */}
            <g transform={`translate(${centerX + 50}, ${centerY})`}>
              <text x="0" y="-50" className="text-xs fill-slate-600">叶轴角</text>
              <text x="0" y="-35" className="text-lg fill-red-500 font-bold">{angleDeg}°</text>
              <path d={`M 0 0 L ${30 * Math.cos(angleRad)} ${30 * Math.sin(angleRad)}`} 
                    stroke="#3b82f6" strokeWidth="2" fill="none"/>
              <line x1="0" y1="0" x2="30" y2="0" stroke="#94a3b8" strokeWidth="1"/>
            </g>
            
            {/* 箭头指示 */}
            <text x={centerX} y={height - 15} textAnchor="middle" className="text-xs fill-slate-500">
              ← 绕轴左右摆动 →
            </text>
          </svg>
        );
        
      case 2: // 绕水平轴旋转
        return (
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
            <rect width={width} height={height} fill="#f8fafc" className="dark:fill-slate-900"/>
            <text x={centerX} y={20} textAnchor="middle" className="text-xs fill-slate-500 font-medium">
              方案二：绕水平轴旋转
            </text>
            
            {/* 地面 */}
            <line x1={centerX - 80} y1={centerY + 60} x2={centerX + 80} y2={centerY + 60} 
                  stroke="#cbd5e1" strokeWidth="2"/>
            <text x={centerX + 85} y={centerY + 65} className="text-xs fill-slate-400">地面</text>
            
            {/* 旋转轴（水平） */}
            <circle cx={centerX} cy={centerY} r="4" fill="#ef4444"/>
            <line x1={centerX - 60} y1={centerY} x2={centerX + 60} y2={centerY} 
                  stroke="#ef4444" strokeWidth="3" strokeDasharray="6,3"/>
            <text x={centerX + 65} y={centerY - 5} className="text-xs fill-red-500 font-medium">水平轴</text>
            
            {/* 叶片（上下倾斜） */}
            <g>
              {/* 上叶片 - 随角度倾斜 */}
              <ellipse cx={centerX} cy={centerY - 30} rx="25" ry="35" 
                       fill="#22c55e" fillOpacity="0.7" stroke="#16a34a" strokeWidth="2"
                       transform={`rotate(${angleDeg}, ${centerX}, ${centerY})`}/>
              {/* 下叶片 - 镜像倾斜 */}
              <ellipse cx={centerX} cy={centerY + 30} rx="25" ry="35" 
                       fill="#22c55e" fillOpacity="0.7" stroke="#16a34a" strokeWidth="2"
                       transform={`rotate(${-angleDeg}, ${centerX}, ${centerY})`}/>
              {/* 鼓起效果 */}
              <ellipse cx={centerX} cy={centerY} rx="10" ry="50" fill="#16a34a" fillOpacity="0.3"/>
            </g>
            
            {/* 倾斜角指示 */}
            <g transform={`translate(${centerX + 50}, ${centerY})`}>
              <text x="0" y="-40" className="text-xs fill-slate-600">倾斜角</text>
              <text x="0" y="-25" className="text-lg fill-red-500 font-bold">{angleDeg}°</text>
            </g>
            
            <text x={centerX} y={height - 15} textAnchor="middle" className="text-xs fill-slate-500">
              ← 叶片上下倾斜 →
            </text>
          </svg>
        );
        
      case 3: // 叶尖固定，整体倾斜
        return (
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
            <rect width={width} height={height} fill="#f8fafc" className="dark:fill-slate-900"/>
            <text x={centerX} y={20} textAnchor="middle" className="text-xs fill-slate-500 font-medium">
              方案三：叶尖固定，整体倾斜
            </text>
            
            {/* 地面 */}
            <line x1={centerX - 80} y1={centerY + 60} x2={centerX + 80} y2={centerY + 60} 
                  stroke="#cbd5e1" strokeWidth="2"/>
            
            {/* 叶尖固定点 */}
            <circle cx={centerX} cy={centerY - 50} r="5" fill="#22c55e" stroke="#fff" strokeWidth="2"/>
            <text x={centerX + 10} y={centerY - 55} className="text-xs fill-green-600 font-medium">固定点</text>
            
            {/* 叶片（从固定点向下延伸，随角度弯曲） */}
            <g>
              {/* 使用路径模拟弯曲的叶片 */}
              <path d={`M ${centerX} ${centerY - 50} 
                       Q ${centerX + angleDeg * 1.5} ${centerY - 20} 
                         ${centerX + angleDeg * 0.8} ${centerY + 10} 
                         ${centerX} ${centerY + 50}`}
                    stroke="#16a34a" strokeWidth="8" fill="none" strokeLinecap="round"/>
              {/* 鼓起效果 */}
              <path d={`M ${centerX} ${centerY - 50} 
                       Q ${centerX + angleDeg * 1.5 + 15} ${centerY - 20} 
                         ${centerX + angleDeg * 0.8 + 15} ${centerY + 10} 
                         ${centerX + 15} ${centerY + 50}`}
                    stroke="#22c55e" strokeWidth="4" fill="none" strokeLinecap="round" strokeOpacity="0.5"/>
            </g>
            
            {/* 对称叶片 */}
            <g>
              <path d={`M ${centerX} ${centerY + 50} 
                       Q ${centerX + angleDeg * 1.5} ${centerY + 20} 
                         ${centerX + angleDeg * 0.8} ${centerY - 10} 
                         ${centerX} ${centerY - 50}`}
                    stroke="#16a34a" strokeWidth="8" fill="none" strokeLinecap="round"/>
            </g>
            
            {/* 倾斜角指示 */}
            <g transform={`translate(${centerX + 50}, ${centerY})`}>
              <text x="0" y="-30" className="text-xs fill-slate-600">倾斜角</text>
              <text x="0" y="-15" className="text-lg fill-red-500 font-bold">{angleDeg}°</text>
            </g>
            
            <text x={centerX} y={height - 15} textAnchor="middle" className="text-xs fill-slate-500">
              叶尖固定，叶身弯曲
            </text>
          </svg>
        );
        
      case 4: // 俯仰角+偏航角组合
        return (
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
            <rect width={width} height={height} fill="#f8fafc" className="dark:fill-slate-900"/>
            <text x={centerX} y={20} textAnchor="middle" className="text-xs fill-slate-500 font-medium">
              方案四：俯仰角+偏航角组合
            </text>
            
            {/* 地面 */}
            <line x1={centerX - 80} y1={centerY + 60} x2={centerX + 80} y2={centerY + 60} 
                  stroke="#cbd5e1" strokeWidth="2"/>
            
            {/* 旋转轴参考 */}
            <line x1={centerX} y1={centerY - 70} x2={centerX} y2={centerY + 70} 
                  stroke="#ef4444" strokeWidth="1" strokeDasharray="4,4" strokeOpacity="0.5"/>
            <line x1={centerX - 60} y1={centerY} x2={centerX + 60} y2={centerY} 
                  stroke="#3b82f6" strokeWidth="1" strokeDasharray="4,4" strokeOpacity="0.5"/>
            
            {/* 叶片（空间旋转） */}
            <g transform={`translate(${centerX + angleDeg * 1.5}, ${centerY})`}>
              {/* 上叶片 */}
              <ellipse cx={0} cy={-40} rx="20" ry="35" 
                       fill="#22c55e" fillOpacity="0.7" stroke="#16a34a" strokeWidth="2"
                       transform={`rotate(${angleDeg * 0.5})`}/>
              {/* 下叶片 */}
              <ellipse cx={0} cy={40} rx="20" ry="35" 
                       fill="#22c55e" fillOpacity="0.7" stroke="#16a34a" strokeWidth="2"
                       transform={`rotate(${-angleDeg * 0.5})`}/>
              {/* 鼓起效果 */}
              <ellipse cx={10} cy={0} rx="8" ry="55" fill="#16a34a" fillOpacity="0.3"/>
            </g>
            
            {/* 双轴指示 */}
            <text x={centerX - 70} y={centerY - 5} className="text-xs fill-red-500">垂直轴</text>
            <text x={centerX + 50} y={centerY + 15} className="text-xs fill-blue-500">水平轴</text>
            
            {/* 角度指示 */}
            <text x={centerX} y={height - 35} textAnchor="middle" className="text-xs fill-slate-600">
              俯仰角: {angleDeg * 0.5}° | 偏航角: {angleDeg}°
            </text>
            <text x={centerX} y={height - 15} textAnchor="middle" className="text-xs fill-slate-500">
              双轴联动，空间旋转
            </text>
          </svg>
        );
        
      case 5: // 弦线方向改变
        return (
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
            <rect width={width} height={height} fill="#f8fafc" className="dark:fill-slate-900"/>
            <text x={centerX} y={20} textAnchor="middle" className="text-xs fill-slate-500 font-medium">
              方案五：弦线方向改变
            </text>
            
            {/* 地面 */}
            <line x1={centerX - 80} y1={centerY + 60} x2={centerX + 80} y2={centerY + 60} 
                  stroke="#cbd5e1" strokeWidth="2"/>
            
            {/* 旋转轴（垂直） */}
            <line x1={centerX} y1={centerY - 70} x2={centerX} y2={centerY + 70} 
                  stroke="#ef4444" strokeWidth="2" strokeDasharray="4,4"/>
            <text x={centerX + 10} y={centerY - 75} className="text-xs fill-red-500">旋转轴</text>
            
            {/* 弦线方向指示 */}
            <g transform={`rotate(${angleDeg}, ${centerX}, ${centerY})`}>
              {/* 上叶片 */}
              <ellipse cx={centerX} cy={centerY - 40} rx="25" ry="38" 
                       fill="#22c55e" fillOpacity="0.7" stroke="#16a34a" strokeWidth="2"/>
              {/* 弦线 */}
              <line x1={centerX - 25} y1={centerY - 40} x2={centerX + 25} y2={centerY - 40} 
                    stroke="#fbbf24" strokeWidth="3"/>
              {/* 下叶片 */}
              <ellipse cx={centerX} cy={centerY + 40} rx="25" ry="38" 
                       fill="#22c55e" fillOpacity="0.7" stroke="#16a34a" strokeWidth="2"/>
              {/* 弦线 */}
              <line x1={centerX - 25} y1={centerY + 40} x2={centerX + 25} y2={centerY + 40} 
                    stroke="#fbbf24" strokeWidth="3"/>
              {/* 鼓起效果 */}
              <ellipse cx={centerX + 12} cy={centerY} rx="10" ry="55" fill="#16a34a" fillOpacity="0.3"/>
            </g>
            
            {/* 弦线角度指示 */}
            <g transform={`translate(${centerX + 55}, ${centerY})`}>
              <text x="0" y="-45" className="text-xs fill-slate-600">弦线角</text>
              <text x="0" y="-30" className="text-lg fill-amber-500 font-bold">{angleDeg}°</text>
              <line x1="0" y1="-20" x2="25" y2="-20" stroke="#94a3b8" strokeWidth="1"/>
              <path d={`M 0 -20 L ${20 * Math.cos(angleRad)} ${-20 + 20 * Math.sin(angleRad)}`} 
                    stroke="#fbbf24" strokeWidth="2" fill="none"/>
            </g>
            
            <text x={centerX} y={height - 15} textAnchor="middle" className="text-xs fill-slate-500">
              弦线方向随叶轴角变化
            </text>
          </svg>
        );
        
      default:
        return null;
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* 页面标题 */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              叶片旋转分析
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              分析叶轴角从 +30° 到 -30° 时，叶轴角与旋转轴之间的关系
            </p>
          </div>
          <Link href="/test-3d">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4 mr-2" />
              返回3D视图
            </Button>
          </Link>
        </div>

        {/* 说明卡片 */}
        <Card className="bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <div className="bg-blue-100 dark:bg-blue-800 rounded-full p-2">
                <svg className="h-5 w-5 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div>
                <h3 className="font-medium text-blue-900 dark:text-blue-200">分析说明</h3>
                <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
                  每种方案展示了三张图：<strong>+30°、0°、-30°</strong> 的叶片状态对比。
                  请仔细查看每种方案的动画示意，选择最能准确表达叶片旋转方式的一种。
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 五种方案 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
          {ROTATION_ANALYSIS.map((analysis) => (
            <Card 
              key={analysis.id} 
              className={`overflow-hidden transition-all ${
                selectedAnalysis === analysis.id 
                  ? 'ring-4 ring-blue-500 shadow-lg' 
                  : ''
              }`}
              onClick={() => setSelectedAnalysis(analysis.id)}
            >
              <CardHeader className={`py-3 ${selectedAnalysis === analysis.id ? 'bg-blue-600' : 'bg-slate-100 dark:bg-slate-800'}`}>
                <div className="flex items-center justify-between">
                  <CardTitle className={`text-lg ${selectedAnalysis === analysis.id ? 'text-white' : ''}`}>
                    {analysis.name}
                  </CardTitle>
                  {selectedAnalysis === analysis.id && (
                    <div className="bg-white rounded-full p-1">
                      <Check className="h-4 w-4 text-blue-600" />
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent className="p-4">
                {/* 动画示意图 */}
                <div className="bg-slate-50 dark:bg-slate-900 rounded-lg p-2 mb-4">
                  <div className="flex justify-between items-center gap-1">
                    {[-30, 0, 30].map((angle, idx) => (
                      <div key={angle} className="flex-1">
                        <div className="text-center mb-1">
                          <span className="text-xs text-slate-500">{angle}°</span>
                        </div>
                        {drawRotationDiagram(analysis.id, idx)}
                      </div>
                    ))}
                  </div>
                  {/* 动画箭头 */}
                  <div className="flex justify-center mt-2">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span>+30°</span>
                      <span>←</span>
                      <span className="font-bold text-blue-600">动画变化</span>
                      <span>→</span>
                      <span>-30°</span>
                    </div>
                  </div>
                </div>

                {/* 描述 */}
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">
                  {analysis.description}
                </p>

                {/* 特征 */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm">
                    <Badge variant="outline" className="text-xs">旋转轴</Badge>
                    <span className="text-slate-600 dark:text-slate-400">{analysis.axisType}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <Badge variant="outline" className="text-xs">运动方式</Badge>
                    <span className="text-slate-600 dark:text-slate-400">{analysis.motion}</span>
                  </div>
                  <ul className="text-xs text-slate-500 dark:text-slate-400 space-y-1 mt-2">
                    {analysis.features.map((feature, idx) => (
                      <li key={idx} className="flex items-start gap-1">
                        <span className="text-green-500">✓</span>
                        {feature}
                      </li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* 关键问题说明 */}
        <Card className="bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <div className="bg-amber-100 dark:bg-amber-800 rounded-full p-2">
                <svg className="h-5 w-5 text-amber-600 dark:text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div>
                <h3 className="font-medium text-amber-900 dark:text-amber-200">关键问题</h3>
                <p className="text-sm text-amber-700 dark:text-amber-300 mt-1">
                  叶片对的<strong>叶轴角</strong>从 +30° 变到 -30° 时，叶片是如何旋转的？
                  旋转轴是<strong>叶尖连线（垂直轴）</strong>还是<strong>其他轴</strong>？
                  请选择最符合您需求的一种方案。
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 已选方案 */}
        {selectedAnalysis && (
          <Card className="bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-green-700 dark:text-green-300">您已选择：</p>
                  <p className="text-lg font-bold text-green-900 dark:text-green-200">
                    {ROTATION_ANALYSIS.find(a => a.id === selectedAnalysis)?.name}
                  </p>
                </div>
                <Button 
                  className="bg-green-600 hover:bg-green-700"
                  onClick={() => {
                    const selected = ROTATION_ANALYSIS.find(a => a.id === selectedAnalysis);
                    alert(`您选择了：${selected?.name}\n\n请确认后告诉我，我将按此方案进行3D叶片旋转动画开发。`);
                  }}
                >
                  确认选择
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
