import type { Metadata } from 'next';
import { Inspector } from 'react-dev-inspector';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'TrackGen | 轨道式风力发电机AI控制系统',
    template: '%s | TrackGen',
  },
  description:
    '轨道式风力发电机AI控制系统 - 基于V4物理模型的多风机站点实时监控与管理平台',
  keywords: [
    'TrackGen',
    '轨道式风力发电机',
    '风力发电',
    'AI控制',
    '实时监控',
    '风帆物理模型',
    '站点管理',
  ],
  authors: [{ name: 'TrackGen Team' }],
  generator: 'TrackGen',
  // icons: {
  //   icon: '',
  // },
  openGraph: {
    title: 'TrackGen | 轨道式风力发电机AI控制系统',
    description:
      '轨道式风力发电机AI控制系统 - 实时监控与管理平台',
    url: 'https://trackgen.top',
    siteName: 'TrackGen',
    locale: 'zh_CN',
    type: 'website',
    // images: [
    //   {
    //     url: '',
    //     width: 1200,
    //     height: 630,
    //     alt: '扣子编程 - 你的 AI 工程师',
    //   },
    // ],
  },
  twitter: {
    card: 'summary' as const,
    title: 'TrackGen | 轨道式风力发电机AI控制系统',
    description:
      '轨道式风力发电机AI控制系统 - 实时监控与管理平台',
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const isDev = process.env.COZE_PROJECT_ENV === 'DEV';

  return (
    <html lang="en">
      <body className={`antialiased`}>
        {isDev && <Inspector />}
        {children}
      </body>
    </html>
  );
}
