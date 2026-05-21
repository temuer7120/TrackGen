import { NextRequest, NextResponse } from 'next/server';
import { getSiteById, updateSite, deleteSite } from '@/lib/wind-power-store';

// 获取单个站点
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const site = getSiteById(id);
    
    if (!site) {
      return NextResponse.json(
        { success: false, error: '站点不存在' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: site });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: '获取站点失败' },
      { status: 500 }
    );
  }
}

// 更新站点
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    
    const updatedSite = updateSite(id, body);

    if (!updatedSite) {
      return NextResponse.json(
        { success: false, error: '站点不存在' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: updatedSite });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: '更新站点失败' },
      { status: 500 }
    );
  }
}

// 删除站点
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const deleted = deleteSite(id);

    if (!deleted) {
      return NextResponse.json(
        { success: false, error: '站点不存在' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, message: '删除成功' });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: '删除站点失败' },
      { status: 500 }
    );
  }
}
