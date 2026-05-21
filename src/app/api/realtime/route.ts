import { NextRequest, NextResponse } from 'next/server';
import { getRealtimeStatus, simulateRealtimeUpdate } from '@/lib/wind-power-store';

// 获取实时状态数据
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '100');
    
    const status = getRealtimeStatus(limit);
    return NextResponse.json({ success: true, data: status });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: '获取实时数据失败' },
      { status: 500 }
    );
  }
}

// 模拟数据更新
export async function POST() {
  try {
    simulateRealtimeUpdate();
    return NextResponse.json({ success: true, message: '数据已更新' });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: '更新数据失败' },
      { status: 500 }
    );
  }
}
