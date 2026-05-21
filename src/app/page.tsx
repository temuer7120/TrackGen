'use client';

import React, { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import {
  TrendingUp,
  TrendingDown,
  Wind,
  Zap,
  Thermometer,
  Activity,
  CircleDot,
  Play,
  Pause,
  RotateCcw,
  Move3d,
  Eye,
} from 'lucide-react';
import OrbitalWindTurbineVisualizer from '@/components/wind-power/orbital-wind-turbine-visualizer';
import OrbitalWindTurbine3D, { BladeInfo } from '@/components/wind-power/orbital-wind-turbine-3d';

interface StatCard {
  title: string;
  value: string | number;
  unit?: string;
  change?: number;
  icon: React.ElementType;
  color: string;
}

export default function DashboardPage() {
  const [currentTime, setCurrentTime] = useState<Date | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);
  const [stats, setStats] = useState({
    totalSites: 0,
    onlineSites: 0,
    offlineSites: 0,
    totalPower: 0,
    avgWindSpeed: 0,
    avgTemperature: 0,
  });
  
  // 可视化控制状态
  const [isRunning, setIsRunning] = useState(true);
  const [windSpeed, setWindSpeed] = useState(10);
  const [bladeCount, setBladeCount] = useState(20);
  const [animationSpeed, setAnimationSpeed] = useState(1);
  const [viewMode, setViewMode] = useState<'2d' | '3d'>('2d'); // 视图模式
  const [topView, setTopView] = useState(false); // 是否俯视

  // 实时更新时间
  useEffect(() => {
    setIsHydrated(true);
    setCurrentTime(new Date());
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // 获取统计数据
  useEffect(() => {
    const fetchStats = async () => {
      try {
        const response = await fetch('/api/wind-power/stats');
        if (response.ok) {
          const data = await response.json();
          setStats(data);
        }
      } catch (error) {
        console.error('Failed to fetch stats:', error);
      }
    };

    fetchStats();
    const interval = setInterval(fetchStats, 5000);
    return () => clearInterval(interval);
  }, []);

  const statCards: StatCard[] = [
    {
      title: '总站点数',
      value: stats.totalSites,
      icon: Wind,
      color: 'text-blue-600 bg-blue-100',
    },
    {
      title: '在线站点',
      value: stats.onlineSites,
      icon: CircleDot,
      color: 'text-green-600 bg-green-100',
    },
    {
      title: '离线站点',
      value: stats.offlineSites,
      icon: Activity,
      color: 'text-red-600 bg-red-100',
    },
    {
      title: '总功率',
      value: stats.totalPower,
      unit: 'kW',
      change: 8,
      icon: Zap,
      color: 'text-yellow-600 bg-yellow-100',
    },
    {
      title: '平均风速',
      value: stats.avgWindSpeed,
      unit: 'm/s',
      change: 5,
      icon: Wind,
      color: 'text-purple-600 bg-purple-100',
    },
    {
      title: '平均温度',
      value: stats.avgTemperature,
      unit: '°C',
      change: -2,
      icon: Thermometer,
      color: 'text-orange-600 bg-orange-100',
    },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* 页面标题 */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              系统概览
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              轨道式风力发电机 AI 控制系统 - 实时数据监控
            </p>
          </div>
          <Badge 
            variant="outline" 
            className="text-sm"
            suppressHydrationWarning
          >
            {isHydrated && currentTime ? currentTime.toLocaleString('zh-CN') : '加载中...'}
          </Badge>
        </div>

        {/* 轨道风机可视化 */}
        <Card className="overflow-hidden">
          <CardHeader className="bg-gradient-to-r from-slate-800 to-slate-900 py-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg text-white flex items-center gap-2">
                <Wind className="h-5 w-5" />
                轨道式风力发电机实时运转可视化
              </CardTitle>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant={viewMode === '2d' ? "default" : "outline"}
                  onClick={() => setViewMode('2d')}
                  className={`h-8 ${viewMode === '2d' ? 'bg-blue-500 hover:bg-blue-600' : 'bg-white/10 border-white/20 text-white hover:bg-white/20'}`}
                >
                  <Eye className="h-4 w-4 mr-1" />
                  2D
                </Button>
                <Button
                  size="sm"
                  variant={viewMode === '3d' ? "default" : "outline"}
                  onClick={() => setViewMode('3d')}
                  className={`h-8 ${viewMode === '3d' ? 'bg-purple-500 hover:bg-purple-600' : 'bg-white/10 border-white/20 text-white hover:bg-white/20'}`}
                >
                  <Move3d className="h-4 w-4 mr-1" />
                  3D
                </Button>
                {viewMode === '3d' && (
                  <Button
                    size="sm"
                    variant={topView ? "default" : "outline"}
                    onClick={() => setTopView(!topView)}
                    className={`h-8 ${topView ? 'bg-green-500 hover:bg-green-600' : 'bg-white/10 border-white/20 text-white hover:bg-white/20'}`}
                  >
                    {topView ? '取消俯视' : '俯视'}
                  </Button>
                )}
                <div className="w-px h-6 bg-white/30" />
                <Button
                  size="sm"
                  variant={isRunning ? "destructive" : "default"}
                  onClick={() => setIsRunning(!isRunning)}
                  className="h-8"
                >
                  {isRunning ? (
                    <>
                      <Pause className="h-4 w-4 mr-1" />
                      暂停
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4 mr-1" />
                      运行
                    </>
                  )}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setWindSpeed(10);
                    setBladeCount(20);
                    setAnimationSpeed(1);
                  }}
                  className="h-8 bg-white/10 border-white/20 text-white hover:bg-white/20"
                >
                  <RotateCcw className="h-4 w-4 mr-1" />
                  重置
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="flex flex-col lg:flex-row">
              {/* 可视化区域 - 充满整个卡片 */}
              <div className="flex-1 bg-gradient-to-br from-gray-100 to-gray-200 min-h-[550px] lg:min-h-[650px] xl:min-h-[700px] dark:from-slate-900 dark:to-slate-800">
                {viewMode === '2d' ? (
                  <OrbitalWindTurbineVisualizer
                    trackRadius={160}
                    bladeCount={bladeCount}
                    windSpeed={windSpeed}
                    onWindSpeedChange={(speed) => setWindSpeed(speed)}
                    animationSpeed={isRunning ? animationSpeed : 0}
                  />
                ) : (
                  <OrbitalWindTurbine3D
                    trackRadius={50}
                    bladeCount={bladeCount}
                    windSpeed={windSpeed}
                    onWindSpeedChange={(speed) => setWindSpeed(speed)}
                    animationSpeed={isRunning ? animationSpeed : 0}
                    topView={topView}
                  />
                )}
              </div>
              
              {/* 控制面板 */}
              <div className="w-full lg:w-80 p-6 bg-slate-50 dark:bg-slate-800 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-700">
                <h3 className="font-semibold text-gray-900 dark:text-white mb-4">
                  参数控制
                </h3>
                
                <div className="space-y-6">
                  {/* 风速控制 */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                        风速
                      </label>
                      <span className="text-sm font-bold text-blue-600 dark:text-blue-400">
                        {windSpeed} m/s
                      </span>
                    </div>
                    <Slider
                      value={[windSpeed]}
                      onValueChange={(value) => setWindSpeed(value[0])}
                      min={0}
                      max={20}
                      step={1}
                      className="w-full"
                    />
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      叶片运动速度 = 风速 / 3 = {(windSpeed / 3).toFixed(1)} m/s
                    </p>
                  </div>

                  {/* 发电机状态 */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                        发电机状态
                      </label>
                      <span className="text-sm font-bold text-green-600 dark:text-green-400">
                        {windSpeed < 1 ? 0 : windSpeed >= 4 ? 6 : Math.ceil((windSpeed - 1) / 0.5)} / 6 台
                      </span>
                    </div>
                    <div className="flex gap-1">
                      {[1, 2, 3, 4, 5, 6].map((i) => {
                        const threshold = i === 1 ? 1 : (i - 1) * 0.5 + 1;
                        const isActive = windSpeed >= threshold;
                        return (
                          <div
                            key={i}
                            className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                              isActive
                                ? 'bg-green-500 text-white'
                                : 'bg-gray-200 dark:bg-gray-600 text-gray-400'
                            }`}
                          >
                            {i}
                          </div>
                        );
                      })}
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      风速 ≥ 4 m/s 时全部启动
                    </p>
                  </div>

                  {/* 叶片数量 */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                        叶片数量
                      </label>
                      <span className="text-sm font-bold text-green-600 dark:text-green-400">
                        {bladeCount} 片
                      </span>
                    </div>
                    <Slider
                      value={[bladeCount]}
                      onValueChange={(value) => setBladeCount(value[0])}
                      min={3}
                      max={41}
                      step={1}
                      className="w-full"
                    />
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      叶片间角度 = 360° / {bladeCount} = {(360 / bladeCount).toFixed(1)}°
                    </p>
                  </div>

                  {/* 动画速度 */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                        动画速度
                      </label>
                      <span className="text-sm font-bold text-orange-600 dark:text-orange-400">
                        {animationSpeed}x
                      </span>
                    </div>
                    <Slider
                      value={[animationSpeed]}
                      onValueChange={(value) => setAnimationSpeed(value[0])}
                      min={0.1}
                      max={5}
                      step={0.1}
                      className="w-full"
                    />
                  </div>

                  {/* 说明 */}
                  <div className="pt-4 border-t border-slate-200 dark:border-slate-600">
                    <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-2">
                      V3物理模型
                    </h4>
                    <div className="text-xs text-gray-500 dark:text-gray-400 space-y-1">
                      <p>• 力垂直于弦长，指向凸面</p>
                      <p>• 法向力系数 CN = 1.5 × cos(攻角)</p>
                      <p>• 最优叶面角自动调整</p>
                      <p>• 功率 = 切向力 × 速度</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 统计卡片 */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {statCards.map((stat) => (
            <Card key={stat.title}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
                      {stat.title}
                    </p>
                    <div className="flex items-baseline gap-1 mt-1">
                      <p className="text-2xl font-bold text-gray-900 dark:text-white">
                        {stat.value}
                      </p>
                      {stat.unit && (
                        <p className="text-xs text-gray-500">{stat.unit}</p>
                      )}
                    </div>
                    {stat.change !== undefined && (
                      <div className="mt-1 flex items-center text-xs">
                        {stat.change > 0 ? (
                          <>
                            <TrendingUp className="h-3 w-3 text-green-500 mr-1" />
                            <span className="text-green-500">+{stat.change}%</span>
                          </>
                        ) : (
                          <>
                            <TrendingDown className="h-3 w-3 text-red-500 mr-1" />
                            <span className="text-red-500">{stat.change}%</span>
                          </>
                        )}
                        <span className="text-gray-400 ml-1">较昨日</span>
                      </div>
                    )}
                  </div>
                  <div className={`p-2 rounded-full ${stat.color}`}>
                    <stat.icon className="h-5 w-5" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* 快速操作 */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* 系统状态 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Activity className="h-5 w-5 text-blue-500" />
                系统状态
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between py-2 border-b dark:border-gray-700">
                  <span className="text-sm text-gray-600 dark:text-gray-300">系统运行状态</span>
                  <Badge className="bg-green-500">正常运行</Badge>
                </div>
                <div className="flex items-center justify-between py-2 border-b dark:border-gray-700">
                  <span className="text-sm text-gray-600 dark:text-gray-300">数据同步状态</span>
                  <Badge className="bg-green-500">实时同步</Badge>
                </div>
                <div className="flex items-center justify-between py-2 border-b dark:border-gray-700">
                  <span className="text-sm text-gray-600 dark:text-gray-300">AI 控制引擎</span>
                  <Badge className="bg-blue-500">已启用</Badge>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-sm text-gray-600 dark:text-gray-300">告警状态</span>
                  <Badge variant="outline">无告警</Badge>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 最近事件 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">最近事件</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {[
                  { time: '刚刚', event: '站点 WF002 数据更新', type: 'success' },
                  { time: '1分钟前', event: '站点 WF004 状态变为在线', type: 'info' },
                  { time: '5分钟前', event: '站点 WF003 连接超时', type: 'warning' },
                  { time: '10分钟前', event: '系统参数已更新', type: 'info' },
                  { time: '30分钟前', event: '新用户 viewer1 已创建', type: 'success' },
                ].map((item, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between py-2 border-b last:border-0 dark:border-gray-700"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`h-2 w-2 rounded-full ${
                          item.type === 'success'
                            ? 'bg-green-500'
                            : item.type === 'warning'
                            ? 'bg-yellow-500'
                            : 'bg-blue-500'
                        }`}
                      />
                      <span className="text-sm text-gray-700 dark:text-gray-300">
                        {item.event}
                      </span>
                    </div>
                    <span className="text-xs text-gray-400">{item.time}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
