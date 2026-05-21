'use client';

import React, { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import { RefreshCw, Save, RotateCcw, Settings } from 'lucide-react';
import type { SystemParam } from '@/types/wind-power';

export default function ParamsPage() {
  const [params, setParams] = useState<SystemParam[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [saving, setSaving] = useState(false);

  // 获取参数列表
  const fetchParams = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/params');
      if (response.ok) {
        const result = await response.json();
        setParams(result.data || []);
      }
    } catch (error) {
      console.error('Failed to fetch params:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchParams();
  }, []);

  // 开始编辑
  const handleEdit = (param: SystemParam) => {
    setEditingKey(param.key);
    setEditValue(param.value);
  };

  // 取消编辑
  const handleCancel = () => {
    setEditingKey(null);
    setEditValue('');
  };

  // 保存参数
  const handleSave = async (key: string) => {
    setSaving(true);
    try {
      const response = await fetch(`/api/params/${key}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value: editValue }),
      });

      if (response.ok) {
        fetchParams();
        setEditingKey(null);
        setEditValue('');
      }
    } catch (error) {
      console.error('Failed to save param:', error);
    } finally {
      setSaving(false);
    }
  };

  // 重置为默认值
  const handleReset = async () => {
    if (!confirm('确定要将所有参数恢复为默认值吗？')) return;

    try {
      const response = await fetch('/api/params', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset' }),
      });

      if (response.ok) {
        fetchParams();
        alert('参数已重置为默认值');
      }
    } catch (error) {
      console.error('Failed to reset params:', error);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* 页面标题 */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              系统参数设置
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              轨道风机系统参数配置（轨道半径、滑车数量、发电机功率等）
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={fetchParams}
              disabled={loading}
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              刷新
            </Button>
            <Button variant="outline" size="sm" onClick={handleReset}>
              <RotateCcw className="h-4 w-4 mr-2" />
              恢复默认
            </Button>
          </div>
        </div>

        {/* 参数列表 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Settings className="h-5 w-5" />
              参数配置
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-8 text-gray-500">加载中...</div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>参数键</TableHead>
                    <TableHead>当前值</TableHead>
                    <TableHead>描述</TableHead>
                    <TableHead>最后更新</TableHead>
                    <TableHead className="text-right">操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {params.map((param) => (
                    <TableRow key={param.key}>
                      <TableCell className="font-mono font-medium">
                        {param.key}
                      </TableCell>
                      <TableCell>
                        {editingKey === param.key ? (
                          <Input
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            className="w-32"
                          />
                        ) : (
                          <Badge variant="outline">{param.value}</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-gray-600 dark:text-gray-400">
                        {param.description}
                      </TableCell>
                      <TableCell>
                        {new Date(param.updatedAt).toLocaleString('zh-CN')}
                      </TableCell>
                      <TableCell className="text-right">
                        {editingKey === param.key ? (
                          <div className="flex justify-end gap-2">
                            <Button
                              size="sm"
                              onClick={() => handleSave(param.key)}
                              disabled={saving}
                            >
                              <Save className="h-4 w-4 mr-1" />
                              保存
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={handleCancel}
                            >
                              取消
                            </Button>
                          </div>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEdit(param)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* 说明 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">参数说明</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <p className="font-medium text-gray-900 dark:text-white">轨道半径</p>
                <p className="text-gray-600 dark:text-gray-400">风力发电机轨道的半径，单位：米</p>
              </div>
              <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <p className="font-medium text-gray-900 dark:text-white">滑车数量</p>
                <p className="text-gray-600 dark:text-gray-400">轨道上运行的滑车数量</p>
              </div>
              <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <p className="font-medium text-gray-900 dark:text-white">启动风速阈值</p>
                <p className="text-gray-600 dark:text-gray-400">风机启动的最小风速，单位：m/s</p>
              </div>
              <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <p className="font-medium text-gray-900 dark:text-white">保护风速阈值</p>
                <p className="text-gray-600 dark:text-gray-400">风机保护停机的最大风速，单位：m/s</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}

// 添加缺失的导入
import { Edit } from 'lucide-react';
