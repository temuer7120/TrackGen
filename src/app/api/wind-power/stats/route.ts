import { NextResponse } from 'next/server';
import { getWindPowerStats } from '@/lib/wind-power-store';

// 获取风机系统统计数据
export async function GET() {
  try {
    const stats = getWindPowerStats();
    return NextResponse.json(stats);
  } catch (error) {
    return NextResponse.json(
      { error: '获取统计数据失败' },
      { status: 500 }
    );
  }
}
