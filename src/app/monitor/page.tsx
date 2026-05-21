'use client';

import React, { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import {
  Activity,
  TrendingUp,
  TrendingDown,
  CircleDot,
  Zap,
  Wind,
  Thermometer,
  Compass,
} from 'lucide-react';
import type { Site, RealtimeStatus } from '@/types/wind-power';

interface MetricCard {
  label: string;
  value: number;
  unit: string;
  trend: 'up' | 'down' | 'stable';
  icon: React.ElementType;
  color: string;
}

export default function MonitorPage() {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [sites, setSites] = useState<Site[]>([]);
  const [latestStatus, setLatestStatus] = useState<RealtimeStatus[]>([]);

  // 实时更新时间
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // 获取数据
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [sitesRes, statusRes] = await Promise.all([
          fetch('/api/sites'),
          fetch('/api/realtime?limit=10'),
        ]);

        if (sitesRes.ok) {
          const sitesData = await sitesRes.json();
          setSites(sitesData.data || []);
        }

        if (statusRes.ok) {
          const statusData = await statusRes.json();
          setLatestStatus(statusData.data || []);
        }
      } catch (error) {
        console.error('Failed to fetch data:', error);
      }
    };

    fetchData();
    // 每3秒更新一次
    const interval = setInterval(fetchData, 3000);
    return () => clearInterval(interval);
  }, []);

  // 计算平均指标
  const getMetrics = (): MetricCard[] => {
    if (latestStatus.length === 0) {
      return [
        { label: '平均风速', value: 0, unit: 'm/s', trend: 'stable', icon: Wind, color: 'text-blue-500' },
        { label: '平均功率', value: 0, unit: 'kW', trend: 'stable', icon: Zap, color: 'text-yellow-500' },
        { label: '平均温度', value: 0, unit: '°C', trend: 'stable', icon: Thermometer, color: 'text-orange-500' },
        { label: '在线站点', value: sites.filter(s => s.status === 'online').length, unit: '个', trend: 'stable', icon: CircleDot, color: 'text-green-500' },
      ];
    }

    const avgWindSpeed = latestStatus.reduce((sum, s) => sum + s.windSpeed, 0) / latestStatus.length;
    const avgPower = latestStatus.reduce((sum, s) => sum + s.power, 0) / latestStatus.length;
    const avgTemp = latestStatus.reduce((sum, s) => sum + s.temperature, 0) / latestStatus.length;

    return [
      { 
        label: '平均风速', 
        value: Math.round(avgWindSpeed * 10) / 10, 
        unit: 'm/s', 
        trend: avgWindSpeed > 8 ? 'up' : avgWindSpeed < 5 ? 'down' : 'stable',
        icon: Wind,
        color: 'text-blue-500',
      },
      { 
        label: '平均功率', 
        value: Math.round(avgPower * 10) / 10, 
        unit: 'kW', 
        trend: avgPower > 300 ? 'up' : avgPower < 200 ? 'down' : 'stable',
        icon: Zap,
        color: 'text-yellow-500',
      },
      { 
        label: '平均温度', 
        value: Math.round(avgTemp * 10) / 10, 
        unit: '°C', 
        trend: avgTemp > 25 ? 'up' : avgTemp < 20 ? 'down' : 'stable',
        icon: Thermometer,
        color: 'text-orange-500',
      },
      { 
        label: '在线站点', 
        value: sites.filter(s => s.status === 'online').length, 
        unit: '个', 
        trend: 'stable',
        icon: CircleDot,
        color: 'text-green-500',
      },
    ];
  };

  const metrics = getMetrics();

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* 页面标题 */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              实时监控
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              轨道式风力发电机实时数据监控
            </p>
          </div>
          <div className="flex items-center gap-2">
            <CircleDot className="h-3 w-3 text-green-500 animate-pulse" />
            <Badge variant="outline" className="text-sm">
              实时更新中
            </Badge>
          </div>
        </div>

        {/* 实时指标 */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map((metric) => (
            <Card key={metric.label}>
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
                    {metric.label}
                  </p>
                  {metric.trend === 'up' && (
                    <TrendingUp className="h-4 w-4 text-green-500" />
                  )}
                  {metric.trend === 'down' && (
                    <TrendingDown className="h-4 w-4 text-red-500" />
                  )}
                  {metric.trend === 'stable' && (
                    <metric.icon className={`h-4 w-4 ${metric.color}`} />
                  )}
                </div>
                <div className="flex items-baseline gap-2">
                  <p className="text-3xl font-bold text-gray-900 dark:text-white">
                    {metric.value}
                  </p>
                  <p className="text-sm text-gray-500">{metric.unit}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* 站点状态 */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">站点实时状态</CardTitle>
              <Badge variant="outline" className="text-xs">
                {currentTime.toLocaleTimeString('zh-CN')}
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {sites.map((site) => {
                const status = latestStatus.find(s => s.siteId === site.siteId);
                return (
                  <div
                    key={site.id}
                    className={`p-4 rounded-lg border ${
                      site.status === 'online'
                        ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800'
                        : site.status === 'offline'
                        ? 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800'
                        : 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <div
                          className={`h-3 w-3 rounded-full ${
                            site.status === 'online'
                              ? 'bg-green-500 animate-pulse'
                              : site.status === 'offline'
                              ? 'bg-red-500'
                              : 'bg-gray-400'
                          }`}
                        />
                        <span className="font-medium text-gray-900 dark:text-white">
                          {site.siteName}
                        </span>
                      </div>
                      <Badge
                        variant={site.status === 'online' ? 'default' : 'secondary'}
                        className="text-xs"
                      >
                        {site.status === 'online' ? '在线' : site.status === 'offline' ? '离线' : '检测中'}
                      </Badge>
                    </div>
                    {status && (
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="flex items-center gap-1 text-gray-600 dark:text-gray-300">
                          <Wind className="h-3 w-3" />
                          <span>{status.windSpeed.toFixed(1)} m/s</span>
                        </div>
                        <div className="flex items-center gap-1 text-gray-600 dark:text-gray-300">
                          <Zap className="h-3 w-3" />
                          <span>{status.power.toFixed(1)} kW</span>
                        </div>
                        <div className="flex items-center gap-1 text-gray-600 dark:text-gray-300">
                          <Thermometer className="h-3 w-3" />
                          <span>{status.temperature.toFixed(1)} °C</span>
                        </div>
                        <div className="flex items-center gap-1 text-gray-600 dark:text-gray-300">
                          <Compass className="h-3 w-3" />
                          <span>{status.windDir.toFixed(0)}°</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* 实时活动流 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">实时活动流</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {latestStatus.slice(0, 8).map((status, i) => (
                <div
                  key={status.id}
                  className="flex items-start gap-3 py-2 border-b last:border-0 dark:border-gray-700"
                >
                  <div
                    className={`mt-0.5 h-2 w-2 rounded-full ${
                      status.status === 'RUNNING' ? 'bg-green-500' : 'bg-yellow-500'
                    }`}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-gray-900 dark:text-white">
                      站点 {status.siteId} - 功率: {status.power.toFixed(1)} kW, 风速: {status.windSpeed.toFixed(1)} m/s
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {new Date(status.timestamp).toLocaleTimeString('zh-CN')}
                    </p>
                  </div>
                  <Badge
                    variant={status.status === 'RUNNING' ? 'default' : 'outline'}
                    className="text-xs"
                  >
                    {status.status === 'RUNNING' ? '运行中' : '待机'}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
