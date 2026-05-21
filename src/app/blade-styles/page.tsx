'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, Check } from 'lucide-react';
import Link from 'next/link';
import { DashboardLayout } from '@/components/layout/dashboard-layout';

// 叶片样式数据
const BLADE_STYLES = [
  {
    id: 1,
    name: '样式一：对称叶尖',
    description: '上下对称，叶尖圆润',
    symmetry: '关于中心对称',
    axisPosition: '中心位置',
    features: ['两端宽度相等', '叶尖圆润', '中间最宽'],
  },
  {
    id: 2,
    name: '样式二：鱼形',
    description: '像鱼一样的流线型',
    symmetry: '关于中心对称',
    axisPosition: '中心位置',
    features: ['流线型设计', '减小风阻', '中间最宽'],
  },
  {
    id: 3,
    name: '样式三：蝴蝶形',
    description: '像蝴蝶翅膀一样展开',
    symmetry: '关于中心对称',
    axisPosition: '中心位置',
    features: ['翅膀状展开', '两头尖中间宽', '优雅曲线'],
  },
  {
    id: 4,
    name: '样式四：纺锤形',
    description: '传统纺锤形状',
    symmetry: '关于中心对称',
    axisPosition: '中心位置',
    features: ['经典设计', '中间最粗', '两端渐细'],
  },
  {
    id: 5,
    name: '样式五：眼镜蛇形',
    description: '像眼镜蛇头部展开',
    symmetry: '关于中心对称',
    axisPosition: '中心偏下',
    features: ['前端展开宽', '后端渐细', '动态感强'],
  },
];

export default function BladeStylesPage() {
  const [selectedStyle, setSelectedStyle] = useState<number | null>(null);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* 页面标题 */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              叶片样式选择
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              请查看以下五种叶片样式，选择最符合您需求的一种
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
                <h3 className="font-medium text-blue-900 dark:text-blue-200">查看说明</h3>
                <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
                  每种样式包含：<strong>正面形状</strong>（俯视图）、<strong>鼓出形状</strong>（侧视图，显示鼓起效果）、
                  <strong>轴线位置</strong>（红色虚线）和<strong>对称点</strong>（绿色圆点）。
                  请仔细查看后选择最准确的一种。
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 五种叶片样式 */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {BLADE_STYLES.map((style) => (
            <Card 
              key={style.id} 
              className={`overflow-hidden transition-all cursor-pointer hover:shadow-lg ${
                selectedStyle === style.id 
                  ? 'ring-4 ring-blue-500 shadow-lg' 
                  : ''
              }`}
              onClick={() => setSelectedStyle(style.id)}
            >
              <CardHeader className={`py-3 ${selectedStyle === style.id ? 'bg-blue-600' : 'bg-slate-100 dark:bg-slate-800'}`}>
                <div className="flex items-center justify-between">
                  <CardTitle className={`text-lg ${selectedStyle === style.id ? 'text-white' : ''}`}>
                    {style.name}
                  </CardTitle>
                  {selectedStyle === style.id && (
                    <div className="bg-white rounded-full p-1">
                      <Check className="h-4 w-4 text-blue-600" />
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent className="p-4">
                {/* SVG 叶片图形 */}
                <div className="bg-slate-50 dark:bg-slate-900 rounded-lg p-4 mb-4">
                  <svg viewBox="0 0 300 400" className="w-full h-auto">
                    {/* 背景网格 */}
                    <defs>
                      <pattern id={`grid-${style.id}`} width="20" height="20" patternUnits="userSpaceOnUse">
                        <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#e5e7eb" strokeWidth="0.5"/>
                      </pattern>
                      {/* 鼓起渐变 */}
                      <linearGradient id={`bulge-${style.id}`} x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#22c55e" stopOpacity="0.3"/>
                        <stop offset="50%" stopColor="#16a34a" stopOpacity="0.8"/>
                        <stop offset="100%" stopColor="#22c55e" stopOpacity="0.3"/>
                      </linearGradient>
                    </defs>
                    <rect width="300" height="400" fill={`url(#grid-${style.id})`} />
                    
                    {/* 标题 */}
                    <text x="150" y="20" textAnchor="middle" className="text-xs fill-slate-500">俯视图 - 正面形状</text>
                    
                    {/* 轴线（红色虚线） */}
                    <line x1="150" y1="30" x2="150" y2="370" stroke="#ef4444" strokeWidth="2" strokeDasharray="8,4"/>
                    <text x="160" y="50" className="text-xs fill-red-500 font-medium">轴线</text>
                    
                    {/* 对称点（绿色圆点）- 根据样式调整位置 */}
                    <circle 
                      cx={style.id === 5 ? "150" : "150"} 
                      cy={style.id === 5 ? "280" : "200"} 
                      r="6" 
                      fill="#22c55e" 
                      stroke="#fff" 
                      strokeWidth="2"
                    />
                    <text 
                      x={style.id === 5 ? "165" : "165"} 
                      y={style.id === 5 ? "285" : "205"} 
                      className="text-xs fill-green-600 font-medium"
                    >
                      对称点
                    </text>
                    
                    {/* 叶片形状 - 根据样式绘制不同的形状 */}
                    {style.id === 1 && (
                      // 样式一：对称叶尖 - 圆润对称
                      <path
                        d="M 150 200 
                           Q 180 180, 190 150 
                           Q 195 120, 180 80 
                           Q 170 60, 150 50 
                           Q 130 60, 120 80 
                           Q 105 120, 110 150 
                           Q 120 180, 150 200 Z"
                        fill="url(#bulge-1)"
                        stroke="#16a34a"
                        strokeWidth="2"
                      />
                    )}
                    
                    {style.id === 2 && (
                      // 样式二：鱼形 - 流线型
                      <path
                        d="M 150 200 
                           Q 175 185, 185 160 
                           Q 195 130, 190 100 
                           Q 185 70, 170 55 
                           Q 155 45, 150 45 
                           Q 145 45, 130 55 
                           Q 115 70, 110 100 
                           Q 105 130, 115 160 
                           Q 125 185, 150 200 Z"
                        fill="url(#bulge-2)"
                        stroke="#16a34a"
                        strokeWidth="2"
                      />
                    )}
                    
                    {style.id === 3 && (
                      // 样式三：蝴蝶形 - 翅膀状
                      <path
                        d="M 150 200 
                           C 160 190, 175 175, 190 160 
                           C 200 150, 205 130, 195 110 
                           C 185 90, 165 80, 150 90 
                           C 135 80, 115 90, 105 110 
                           C 95 130, 100 150, 110 160 
                           C 125 175, 140 190, 150 200 
                           M 150 200
                           C 160 210, 175 225, 190 240
                           C 200 250, 205 270, 195 290
                           C 185 310, 165 320, 150 310
                           C 135 320, 115 310, 105 290
                           C 95 270, 100 250, 110 240
                           C 125 225, 140 210, 150 200"
                        fill="url(#bulge-3)"
                        stroke="#16a34a"
                        strokeWidth="2"
                      />
                    )}
                    
                    {style.id === 4 && (
                      // 样式四：纺锤形 - 经典设计
                      <path
                        d="M 150 200 
                           Q 170 190, 180 170 
                           Q 188 150, 185 130 
                           Q 182 110, 175 90 
                           Q 165 65, 150 55 
                           Q 135 65, 125 90 
                           Q 118 110, 115 130 
                           Q 112 150, 120 170 
                           Q 130 190, 150 200 Z"
                        fill="url(#bulge-4)"
                        stroke="#16a34a"
                        strokeWidth="2"
                      />
                    )}
                    
                    {style.id === 5 && (
                      // 样式五：眼镜蛇形 - 前端展开
                      <path
                        d="M 150 280 
                           Q 180 260, 195 230 
                           Q 210 200, 205 170 
                           Q 200 140, 185 120 
                           Q 170 100, 155 90 
                           Q 150 88, 150 88 
                           Q 150 88, 145 90 
                           Q 130 100, 115 120 
                           Q 100 140, 95 170 
                           Q 90 200, 105 230 
                           Q 120 260, 150 280 Z"
                        fill="url(#bulge-5)"
                        stroke="#16a34a"
                        strokeWidth="2"
                      />
                    )}
                  </svg>
                </div>

                {/* 鼓出形状 */}
                <div className="bg-slate-50 dark:bg-slate-900 rounded-lg p-4 mb-4">
                  <svg viewBox="0 0 300 200" className="w-full h-auto">
                    {/* 背景 */}
                    <rect width="300" height="200" fill="#f8fafc" className="dark:fill-slate-800"/>
                    
                    {/* 标题 */}
                    <text x="150" y="15" textAnchor="middle" className="text-xs fill-slate-500">侧视图 - 鼓出形状</text>
                    
                    {/* 厚度指示 */}
                    <text x="150" y="190" textAnchor="middle" className="text-xs fill-slate-400">鼓起方向 →</text>
                    
                    {/* 根据样式绘制鼓出形状 */}
                    {style.id === 1 && (
                      // 样式一鼓出：中间鼓起最大
                      <path
                        d="M 50 100 
                           Q 80 95, 100 85 
                           Q 120 75, 150 70 
                           Q 180 75, 200 85 
                           Q 220 95, 250 100"
                        fill="none"
                        stroke="#16a34a"
                        strokeWidth="3"
                      />
                    )}
                    
                    {style.id === 2 && (
                      // 样式二鼓出：流线型鼓起
                      <path
                        d="M 50 100 
                           Q 90 92, 120 82 
                           Q 140 75, 150 72 
                           Q 160 75, 180 82 
                           Q 210 92, 250 100"
                        fill="none"
                        stroke="#16a34a"
                        strokeWidth="3"
                      />
                    )}
                    
                    {style.id === 3 && (
                      // 样式三鼓出：上下对称鼓起
                      <path
                        d="M 50 100 
                           Q 100 100, 120 85 
                           Q 140 70, 150 65 
                           Q 160 70, 180 85 
                           Q 200 100, 250 100"
                        fill="none"
                        stroke="#16a34a"
                        strokeWidth="3"
                      />
                    )}
                    
                    {style.id === 4 && (
                      // 样式四鼓出：均匀鼓起
                      <path
                        d="M 50 100 
                           Q 100 100, 130 88 
                           Q 145 80, 150 78 
                           Q 155 80, 170 88 
                           Q 200 100, 250 100"
                        fill="none"
                        stroke="#16a34a"
                        strokeWidth="3"
                      />
                    )}
                    
                    {style.id === 5 && (
                      // 样式五鼓出：前端鼓起
                      <path
                        d="M 50 100 
                           Q 100 100, 140 92 
                           Q 170 80, 200 68 
                           Q 230 72, 250 85"
                        fill="none"
                        stroke="#16a34a"
                        strokeWidth="3"
                      />
                    )}
                    
                    {/* 鼓起效果示意 */}
                    <ellipse cx="150" cy="100" rx="80" ry="15" fill="#22c55e" fillOpacity="0.1"/>
                  </svg>
                </div>

                {/* 特征列表 */}
                <div className="space-y-2">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    {style.description}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {style.features.map((feature, index) => (
                      <Badge key={index} variant="outline" className="text-xs">
                        {feature}
                      </Badge>
                    ))}
                  </div>
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400">
                    <p><strong>对称方式：</strong>{style.symmetry}</p>
                    <p><strong>轴线位置：</strong>{style.axisPosition}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* 选择提示 */}
        <Card className="bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <div className="bg-amber-100 dark:bg-amber-800 rounded-full p-2">
                <svg className="h-5 w-5 text-amber-600 dark:text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <div>
                <h3 className="font-medium text-amber-900 dark:text-amber-200">如何选择？</h3>
                <p className="text-sm text-amber-700 dark:text-amber-300 mt-1">
                  请点击您认为最准确的叶片样式卡片。选中后点击下方"确认选择"按钮告诉我您的选择序号（如：样式一、样式二等）。
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 已选样式 */}
        {selectedStyle && (
          <Card className="bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-green-700 dark:text-green-300">您已选择：</p>
                  <p className="text-lg font-bold text-green-900 dark:text-green-200">
                    {BLADE_STYLES.find(s => s.id === selectedStyle)?.name}
                  </p>
                </div>
                <Button 
                  className="bg-green-600 hover:bg-green-700"
                  onClick={() => {
                    const selected = BLADE_STYLES.find(s => s.id === selectedStyle);
                    alert(`您选择了：${selected?.name}\n\n请告诉我您的选择序号和任何需要调整的地方，我会按您的要求建模。`);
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
