import { NextRequest, NextResponse } from 'next/server';
import { getAllParams, resetParamsToDefault } from '@/lib/wind-power-store';

// 获取所有系统参数
export async function GET() {
  try {
    const params = getAllParams();
    return NextResponse.json({ success: true, data: params });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: '获取系统参数失败' },
      { status: 500 }
    );
  }
}

// 重置为默认值
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    if (body.action === 'reset') {
      resetParamsToDefault();
      return NextResponse.json({ success: true, message: '参数已重置为默认值' });
    }

    return NextResponse.json(
      { success: false, error: '未知操作' },
      { status: 400 }
    );
  } catch (error) {
    return NextResponse.json(
      { success: false, error: '操作失败' },
      { status: 500 }
    );
  }
}
