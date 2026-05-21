// 轨道式风力发电机 AI 控制系统 - 类型定义

// 站点类型
export interface Site {
  id: string;
  siteId: string;
  siteName: string;
  hostIp: string;
  hostPort: number;
  status: 'online' | 'offline' | 'checking';
  lastUpdate: string;
  createdAt: string;
}

// 用户类型
export interface User {
  id: string;
  username: string;
  role: 'admin' | 'operator' | 'viewer';
  createdAt: string;
  updatedAt: string;
}

// 系统参数类型
export interface SystemParam {
  key: string;
  value: string;
  description: string;
  updatedAt: string;
}

// 实时状态类型
export interface RealtimeStatus {
  id: string;
  siteId: string;
  timestamp: string;
  alpha0: number; // 方位角
  windSpeed: number; // 风速 m/s
  windDir: number; // 风向 °
  temperature: number; // 温度 °C
  power: number; // 功率 kW
  status: string; // 状态
}

// 统计数据类型
export interface WindPowerStats {
  totalSites: number;
  onlineSites: number;
  offlineSites: number;
  totalPower: number;
  avgWindSpeed: number;
  avgTemperature: number;
}

// API 响应类型
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}
