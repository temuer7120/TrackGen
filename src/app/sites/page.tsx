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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Plus, Edit, Trash2, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import type { Site } from '@/types/wind-power';

export default function SitesManagementPage() {
  const [sites, setSites] = useState<Site[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingSite, setEditingSite] = useState<Site | null>(null);
  const [formData, setFormData] = useState({
    siteId: '',
    siteName: '',
    hostIp: '',
    hostPort: 8888,
  });

  // 获取站点列表
  const fetchSites = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/sites');
      if (response.ok) {
        const result = await response.json();
        setSites(result.data || []);
      }
    } catch (error) {
      console.error('Failed to fetch sites:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSites();
    // 每30秒自动刷新（模拟心跳检测）
    const interval = setInterval(fetchSites, 30000);
    return () => clearInterval(interval);
  }, []);

  // 保存站点
  const handleSave = async () => {
    try {
      const url = editingSite ? `/api/sites/${editingSite.id}` : '/api/sites';
      const method = editingSite ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (response.ok) {
        fetchSites();
        setDialogOpen(false);
        setEditingSite(null);
        setFormData({ siteId: '', siteName: '', hostIp: '', hostPort: 8888 });
      }
    } catch (error) {
      console.error('Failed to save site:', error);
    }
  };

  // 删除站点
  const handleDelete = async (id: string) => {
    if (!confirm('确定要删除这个站点吗？')) return;

    try {
      const response = await fetch(`/api/sites/${id}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        fetchSites();
      }
    } catch (error) {
      console.error('Failed to delete site:', error);
    }
  };

  // 打开编辑对话框
  const handleEdit = (site: Site) => {
    setEditingSite(site);
    setFormData({
      siteId: site.siteId,
      siteName: site.siteName,
      hostIp: site.hostIp,
      hostPort: site.hostPort,
    });
    setDialogOpen(true);
  };

  // 打开新建对话框
  const handleCreate = () => {
    setEditingSite(null);
    setFormData({ siteId: '', siteName: '', hostIp: '', hostPort: 8888 });
    setDialogOpen(true);
  };

  // 获取状态徽章
  const getStatusBadge = (status: string) => {
    const config: Record<string, { variant: 'default' | 'secondary' | 'outline'; label: string; icon: React.ElementType }> = {
      online: { variant: 'default', label: '在线', icon: Wifi },
      offline: { variant: 'secondary', label: '离线', icon: WifiOff },
      checking: { variant: 'outline', label: '检测中', icon: RefreshCw },
    };
    const { variant, label, icon: Icon } = config[status] || config.checking;
    return (
      <Badge variant={variant} className="flex items-center gap-1">
        <Icon className="h-3 w-3" />
        {label}
      </Badge>
    );
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* 页面标题 */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              站点管理
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              多风机站点管理，支持增删改查和心跳检测
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={fetchSites}
              disabled={loading}
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              刷新
            </Button>
            <Button size="sm" onClick={handleCreate}>
              <Plus className="h-4 w-4 mr-2" />
              添加站点
            </Button>
          </div>
        </div>

        {/* 统计卡片 */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-gray-900 dark:text-white">
                {sites.length}
              </div>
              <p className="text-sm text-gray-500">总站点数</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-green-600">
                {sites.filter(s => s.status === 'online').length}
              </div>
              <p className="text-sm text-gray-500">在线站点</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-red-600">
                {sites.filter(s => s.status === 'offline').length}
              </div>
              <p className="text-sm text-gray-500">离线站点</p>
            </CardContent>
          </Card>
        </div>

        {/* 站点列表 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">站点列表</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-8 text-gray-500">加载中...</div>
            ) : sites.length === 0 ? (
              <div className="text-center py-8 text-gray-500">暂无站点</div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>站点ID</TableHead>
                    <TableHead>站点名称</TableHead>
                    <TableHead>主机IP</TableHead>
                    <TableHead>端口</TableHead>
                    <TableHead>状态</TableHead>
                    <TableHead>最后更新</TableHead>
                    <TableHead className="text-right">操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sites.map((site) => (
                    <TableRow key={site.id}>
                      <TableCell className="font-mono font-medium">
                        {site.siteId}
                      </TableCell>
                      <TableCell>{site.siteName}</TableCell>
                      <TableCell className="font-mono">{site.hostIp}</TableCell>
                      <TableCell>{site.hostPort}</TableCell>
                      <TableCell>{getStatusBadge(site.status)}</TableCell>
                      <TableCell>
                        {new Date(site.lastUpdate).toLocaleString('zh-CN')}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEdit(site)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(site.id)}
                        >
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 新增/编辑对话框 */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingSite ? '编辑站点' : '添加站点'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="siteId">站点ID</Label>
              <Input
                id="siteId"
                value={formData.siteId}
                onChange={(e) =>
                  setFormData({ ...formData, siteId: e.target.value })
                }
                placeholder="例如: WF001"
                disabled={!!editingSite}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="siteName">站点名称</Label>
              <Input
                id="siteName"
                value={formData.siteName}
                onChange={(e) =>
                  setFormData({ ...formData, siteName: e.target.value })
                }
                placeholder="例如: 华北风电场 #1"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="hostIp">主机IP</Label>
              <Input
                id="hostIp"
                value={formData.hostIp}
                onChange={(e) =>
                  setFormData({ ...formData, hostIp: e.target.value })
                }
                placeholder="例如: 192.168.1.100"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="hostPort">端口</Label>
              <Input
                id="hostPort"
                type="number"
                value={formData.hostPort}
                onChange={(e) =>
                  setFormData({ ...formData, hostPort: Number(e.target.value) })
                }
                placeholder="例如: 8888"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              取消
            </Button>
            <Button onClick={handleSave}>保存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
