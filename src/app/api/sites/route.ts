import { NextRequest, NextResponse } from 'next/server';
import { getAllSites, createSite } from '@/lib/wind-power-store';

// 获取所有站点
export async function GET() {
  try {
    const sites = getAllSites();
    return NextResponse.json({ success: true, data: sites });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: '获取站点列表失败' },
      { status: 500 }
    );
  }
}

// 创建新站点
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { siteId, siteName, hostIp, hostPort } = body;

    if (!siteId || !siteName || !hostIp || !hostPort) {
      return NextResponse.json(
        { success: false, error: '参数不完整' },
        { status: 400 }
      );
    }

    const newSite = createSite({ siteId, siteName, hostIp, hostPort });
    return NextResponse.json({ success: true, data: newSite });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: '创建站点失败' },
      { status: 500 }
    );
  }
}
