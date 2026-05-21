import { NextRequest, NextResponse } from 'next/server';
import { updateParam } from '@/lib/wind-power-store';

// 更新单个系统参数
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ key: string }> }
) {
  try {
    const { key } = await params;
    const body = await request.json();
    const { value } = body;

    if (value === undefined) {
      return NextResponse.json(
        { success: false, error: '参数值不能为空' },
        { status: 400 }
      );
    }

    const updatedParam = updateParam(key, value);

    if (!updatedParam) {
      return NextResponse.json(
        { success: false, error: '参数不存在' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: updatedParam });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: '更新参数失败' },
      { status: 500 }
    );
  }
}
