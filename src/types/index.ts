// 数据类型定义
export interface DataItem {
  id: string;
  name: string;
  status: 'active' | 'inactive' | 'pending';
  value: number;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardStats {
  totalItems: number;
  activeItems: number;
  pendingItems: number;
  totalValue: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}
