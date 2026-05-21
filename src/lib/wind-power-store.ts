// 轨道式风力发电机 AI 控制系统 - 数据存储层

import type { Site, User, SystemParam, RealtimeStatus } from '@/types/wind-power';

// ============ 站点数据 ============
const initialSites: Site[] = [
  {
    id: '1',
    siteId: 'WF001',
    siteName: '华北风电场 #1',
    hostIp: '192.168.1.101',
    hostPort: 8888,
    status: 'online',
    lastUpdate: new Date().toISOString(),
    createdAt: new Date(Date.now() - 86400000 * 30).toISOString(),
  },
  {
    id: '2',
    siteId: 'WF002',
    siteName: '华东风电场 #2',
    hostIp: '192.168.1.102',
    hostPort: 8888,
    status: 'online',
    lastUpdate: new Date().toISOString(),
    createdAt: new Date(Date.now() - 86400000 * 25).toISOString(),
  },
  {
    id: '3',
    siteId: 'WF003',
    siteName: '西北风电场 #3',
    hostIp: '192.168.1.103',
    hostPort: 8888,
    status: 'offline',
    lastUpdate: new Date(Date.now() - 3600000).toISOString(),
    createdAt: new Date(Date.now() - 86400000 * 20).toISOString(),
  },
  {
    id: '4',
    siteId: 'WF004',
    siteName: '华南风电场 #4',
    hostIp: '192.168.1.104',
    hostPort: 8888,
    status: 'online',
    lastUpdate: new Date().toISOString(),
    createdAt: new Date(Date.now() - 86400000 * 15).toISOString(),
  },
  {
    id: '5',
    siteId: 'WF005',
    siteName: '东北风电场 #5',
    hostIp: '192.168.1.105',
    hostPort: 8888,
    status: 'checking',
    lastUpdate: new Date().toISOString(),
    createdAt: new Date(Date.now() - 86400000 * 10).toISOString(),
  },
];

let sitesStore: Site[] = [...initialSites];

// ============ 用户数据 ============
const initialUsers: User[] = [
  {
    id: '1',
    username: 'admin',
    role: 'admin',
    createdAt: new Date(Date.now() - 86400000 * 90).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: '2',
    username: 'operator1',
    role: 'operator',
    createdAt: new Date(Date.now() - 86400000 * 60).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: '3',
    username: 'viewer1',
    role: 'viewer',
    createdAt: new Date(Date.now() - 86400000 * 30).toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

let usersStore: User[] = [...initialUsers];

// ============ 系统参数数据 ============
const initialParams: SystemParam[] = [
  { key: 'rail_radius', value: '10.0', description: '轨道半径 (米)', updatedAt: new Date().toISOString() },
  { key: 'num_sliders', value: '10', description: '滑车数量', updatedAt: new Date().toISOString() },
  { key: 'blade_height', value: '4.0', description: '叶片高度 (米)', updatedAt: new Date().toISOString() },
  { key: 'blade_width', value: '1.5', description: '叶片宽度 (米)', updatedAt: new Date().toISOString() },
  { key: 'generator_power', value: '5.0', description: '发电机功率 (kW)', updatedAt: new Date().toISOString() },
  { key: 'wind_threshold_start', value: '3.0', description: '启动风速阈值 (m/s)', updatedAt: new Date().toISOString() },
  { key: 'wind_threshold_protect', value: '25.0', description: '保护风速阈值 (m/s)', updatedAt: new Date().toISOString() },
  { key: 'max_rotation_speed', value: '30', description: '最大转速 (rpm)', updatedAt: new Date().toISOString() },
  { key: 'data_upload_interval', value: '5', description: '数据上传间隔 (秒)', updatedAt: new Date().toISOString() },
  { key: 'heartbeat_interval', value: '30', description: '心跳检测间隔 (秒)', updatedAt: new Date().toISOString() },
];

let paramsStore: SystemParam[] = [...initialParams];

// ============ 实时状态数据 ============
const generateRealtimeStatus = (siteId: string): RealtimeStatus => ({
  id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
  siteId,
  timestamp: new Date().toISOString(),
  alpha0: Math.random() * 360,
  windSpeed: 3 + Math.random() * 15,
  windDir: Math.random() * 360,
  temperature: 15 + Math.random() * 20,
  power: 100 + Math.random() * 400,
  status: Math.random() > 0.1 ? 'RUNNING' : 'STANDBY',
});

let realtimeStatusStore: RealtimeStatus[] = initialSites.map(site => generateRealtimeStatus(site.siteId));

// ============ 辅助函数 ============
function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

// ============ 站点操作 ============
export function getAllSites(): Site[] {
  return sitesStore;
}

export function getSiteById(id: string): Site | undefined {
  return sitesStore.find(s => s.id === id);
}

export function createSite(data: Omit<Site, 'id' | 'status' | 'lastUpdate' | 'createdAt'>): Site {
  const now = new Date().toISOString();
  const newSite: Site = {
    ...data,
    id: generateId(),
    status: 'checking',
    lastUpdate: now,
    createdAt: now,
  };
  sitesStore.push(newSite);
  return newSite;
}

export function updateSite(id: string, data: Partial<Omit<Site, 'id' | 'createdAt'>>): Site | null {
  const index = sitesStore.findIndex(s => s.id === id);
  if (index === -1) return null;
  
  sitesStore[index] = {
    ...sitesStore[index],
    ...data,
    lastUpdate: new Date().toISOString(),
  };
  return sitesStore[index];
}

export function deleteSite(id: string): boolean {
  const index = sitesStore.findIndex(s => s.id === id);
  if (index === -1) return false;
  sitesStore.splice(index, 1);
  return true;
}

export function updateSiteStatus(siteId: string, status: 'online' | 'offline' | 'checking'): void {
  const site = sitesStore.find(s => s.siteId === siteId);
  if (site) {
    site.status = status;
    site.lastUpdate = new Date().toISOString();
  }
}

// ============ 用户操作 ============
export function getAllUsers(): User[] {
  return usersStore;
}

export function getUserByUsername(username: string): User | undefined {
  return usersStore.find(u => u.username === username);
}

export function createUser(data: { username: string; role: 'admin' | 'operator' | 'viewer' }): User | null {
  if (usersStore.find(u => u.username === data.username)) return null;
  
  const now = new Date().toISOString();
  const newUser: User = {
    id: generateId(),
    username: data.username,
    role: data.role,
    createdAt: now,
    updatedAt: now,
  };
  usersStore.push(newUser);
  return newUser;
}

export function updateUser(id: string, data: { role?: 'admin' | 'operator' | 'viewer' }): User | null {
  const index = usersStore.findIndex(u => u.id === id);
  if (index === -1) return null;
  
  usersStore[index] = {
    ...usersStore[index],
    ...data,
    updatedAt: new Date().toISOString(),
  };
  return usersStore[index];
}

export function deleteUser(id: string): boolean {
  const index = usersStore.findIndex(u => u.id === id);
  if (index === -1) return false;
  usersStore.splice(index, 1);
  return true;
}

// ============ 系统参数操作 ============
export function getAllParams(): SystemParam[] {
  return paramsStore;
}

export function getParamByKey(key: string): SystemParam | undefined {
  return paramsStore.find(p => p.key === key);
}

export function updateParam(key: string, value: string): SystemParam | null {
  const index = paramsStore.findIndex(p => p.key === key);
  if (index === -1) return null;
  
  paramsStore[index] = {
    ...paramsStore[index],
    value,
    updatedAt: new Date().toISOString(),
  };
  return paramsStore[index];
}

export function resetParamsToDefault(): void {
  paramsStore = [...initialParams];
}

// ============ 实时状态操作 ============
export function getRealtimeStatus(limit = 100): RealtimeStatus[] {
  return realtimeStatusStore.slice(0, limit);
}

export function getRealtimeStatusBySite(siteId: string, limit = 50): RealtimeStatus[] {
  return realtimeStatusStore.filter(s => s.siteId === siteId).slice(0, limit);
}

export function addRealtimeStatus(status: Omit<RealtimeStatus, 'id'>): RealtimeStatus {
  const newStatus: RealtimeStatus = {
    ...status,
    id: generateId(),
  };
  realtimeStatusStore.unshift(newStatus);
  // 限制存储数量
  if (realtimeStatusStore.length > 1000) {
    realtimeStatusStore = realtimeStatusStore.slice(0, 1000);
  }
  return newStatus;
}

// 模拟实时数据更新
export function simulateRealtimeUpdate(): void {
  sitesStore.forEach(site => {
    if (site.status === 'online') {
      const newStatus = generateRealtimeStatus(site.siteId);
      realtimeStatusStore.unshift(newStatus);
    }
  });
  if (realtimeStatusStore.length > 1000) {
    realtimeStatusStore = realtimeStatusStore.slice(0, 1000);
  }
}

// ============ 统计数据 ============
export function getWindPowerStats() {
  const totalSites = sitesStore.length;
  const onlineSites = sitesStore.filter(s => s.status === 'online').length;
  const offlineSites = sitesStore.filter(s => s.status === 'offline').length;
  
  const latestStatus = realtimeStatusStore.slice(0, sitesStore.length);
  const totalPower = latestStatus.reduce((sum, s) => sum + s.power, 0);
  const avgWindSpeed = latestStatus.length > 0 
    ? latestStatus.reduce((sum, s) => sum + s.windSpeed, 0) / latestStatus.length 
    : 0;
  const avgTemperature = latestStatus.length > 0 
    ? latestStatus.reduce((sum, s) => sum + s.temperature, 0) / latestStatus.length 
    : 0;

  return {
    totalSites,
    onlineSites,
    offlineSites,
    totalPower: Math.round(totalPower * 10) / 10,
    avgWindSpeed: Math.round(avgWindSpeed * 10) / 10,
    avgTemperature: Math.round(avgTemperature * 10) / 10,
    timestamp: new Date().toISOString(),
  };
}
