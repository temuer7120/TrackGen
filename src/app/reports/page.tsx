'use client';

import React, { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { RefreshCw, Download, FileText, TrendingUp } from 'lucide-react';
import type { RealtimeStatus } from '@/types/wind-power';

export default function ReportsPage() {
  const [data, setData] = useState<RealtimeStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    avgPower: 0,
    avgWindSpeed: 0,
    maxPower: 0,
    minPower: 0,
  });

  // 获取数据
  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/realtime?limit=50');
      if (response.ok) {
        const result = await response.json();
        const statusData = result.data || [];
        setData(statusData);
        
        // 计算统计数据
        if (statusData.length > 0) {
          const powers = statusData.map((s: RealtimeStatus) => s.power);
          const windSpeeds = statusData.map((s: RealtimeStatus) => s.windSpeed);
          setStats({
            avgPower: Math.round((powers.reduce((a: number, b: number) => a + b, 0) / powers.length) * 10) / 10,
            avgWindSpeed: Math.round((windSpeeds.reduce((a: number, b: number) => a + b, 0) / windSpeeds.length) * 10) / 10,
            maxPower: Math.round(Math.max(...powers) * 10) / 10,
            minPower: Math.round(Math.min(...powers) * 10) / 10,
          });
        }
      }
    } catch (error) {
      console.error('Failed to fetch data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // 导出 CSV
  const handleExportCSV = () => {
    const headers = ['时间', '站点ID', '方位角(°)', '风速(m/s)', '风向(°)', '温度(°C)', '功率(kW)', '状态'];
    const rows = data.map(item => [
      item.timestamp,
      item.siteId,
      item.alpha0.toFixed(2),
      item.windSpeed.toFixed(2),
      item.windDir.toFixed(2),
      item.temperature.toFixed(2),
      item.power.toFixed(2),
      item.status,
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `风机运行报表_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  // 获取状态徽章
  const getStatusBadge = (status: string) => {
    const config: Record<string, { variant: 'default' | 'secondary' | 'outline'; label: string }> = {
      RUNNING: { variant: 'default', label: '运行中' },
      STANDBY: { variant: 'secondary', label: '待机' },
      MAINTENANCE: { variant: 'outline', label: '维护中' },
    };
    const { variant, label } = config[status] || { variant: 'outline', label: status };
    return <Badge variant={variant}>{label}</Badge>;
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* 页面标题 */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              数据报表
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              风机运行数据统计与导出
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={fetchData}
              disabled={loading}
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              刷新
            </Button>
            <Button size="sm" onClick={handleExportCSV}>
              <Download className="h-4 w-4 mr-2" />
              导出 CSV
            </Button>
          </div>
        </div>

        {/* 统计卡片 */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500">平均功率</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">
                    {stats.avgPower} <span className="text-sm">kW</span>
                  </p>
                </div>
                <TrendingUp className="h-8 w-8 text-blue-500" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500">平均风速</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">
                    {stats.avgWindSpeed} <span className="text-sm">m/s</span>
                  </p>
                </div>
                <TrendingUp className="h-8 w-8 text-green-500" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500">最大功率</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">
                    {stats.maxPower} <span className="text-sm">kW</span>
                  </p>
                </div>
                <TrendingUp className="h-8 w-8 text-purple-500" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500">最小功率</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">
                    {stats.minPower} <span className="text-sm">kW</span>
                  </p>
                </div>
                <TrendingUp className="h-8 w-8 text-orange-500" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 数据表格 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <FileText className="h-5 w-5" />
              运行数据记录
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-8 text-gray-500">加载中...</div>
            ) : data.length === 0 ? (
              <div className="text-center py-8 text-gray-500">暂无数据</div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>时间</TableHead>
                    <TableHead>站点ID</TableHead>
                    <TableHead>方位角(°)</TableHead>
                    <TableHead>风速(m/s)</TableHead>
                    <TableHead>风向(°)</TableHead>
                    <TableHead>温度(°C)</TableHead>
                    <TableHead>功率(kW)</TableHead>
                    <TableHead>状态</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.slice(0, 20).map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-mono text-xs">
                        {new Date(item.timestamp).toLocaleString('zh-CN')}
                      </TableCell>
                      <TableCell className="font-medium">{item.siteId}</TableCell>
                      <TableCell>{item.alpha0.toFixed(1)}</TableCell>
                      <TableCell>{item.windSpeed.toFixed(1)}</TableCell>
                      <TableCell>{item.windDir.toFixed(1)}</TableCell>
                      <TableCell>{item.temperature.toFixed(1)}</TableCell>
                      <TableCell className="font-medium">{item.power.toFixed(1)}</TableCell>
                      <TableCell>{getStatusBadge(item.status)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
