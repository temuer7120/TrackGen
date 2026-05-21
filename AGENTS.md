# 项目上下文

## 项目简介

**轨道式风力发电机 AI 控制系统** - 基于 Next.js 的 Web 管理平台，用于多风机站点的实时监控与管理。

**核心特性**：
- 轨道风机实时运转可视化
- 基于V4物理模型的运动仿真
- 风速与发电机联动控制

### 版本技术栈

- **Framework**: Next.js 16 (App Router)
- **Core**: React 19
- **Language**: TypeScript 5
- **UI 组件**: shadcn/ui (基于 Radix UI)
- **Styling**: Tailwind CSS 4
- **物理模型**: V4 风帆空气动力学模型

## 目录结构

```
├── public/                 # 静态资源
├── scripts/                # 构建与启动脚本
├── src/
│   ├── app/                # 页面路由与布局
│   │   ├── page.tsx        # 系统概览首页（含风机可视化）
│   │   ├── physics-analysis/ # 物理模型分析页面
│   │   ├── sites/          # 站点管理
│   │   ├── monitor/        # 实时监控
│   │   ├── reports/        # 数据报表
│   │   ├── users/          # 用户管理
│   │   ├── params/         # 系统参数设置
│   │   └── api/            # API 接口
│   │       ├── sites/      # 站点 CRUD
│   │       ├── users/      # 用户 CRUD
│   │       ├── params/     # 参数管理
│   │       ├── realtime/   # 实时数据
│   │       └── wind-power/ # 风机统计
│   ├── components/
│   │   ├── ui/             # Shadcn UI 组件库
│   │   ├── layout/         # 布局组件
│   │   └── wind-power/     # 风机可视化组件
│   │       └── orbital-wind-turbine-visualizer.tsx # 轨道风机可视化
│   ├── hooks/              # 自定义 Hooks
│   ├── lib/
│   │   ├── utils.ts        # 通用工具函数
│   │   ├── wind-power-store.ts # 数据存储层
│   │   ├── wind-sail-physics-v4.ts # V4物理模型（当前使用）
│   │   ├── wind-sail-physics-v3.ts # V3物理模型（历史版本）
│   │   └── orbital-turbine-research.ts # 研究验证框架
│   └── types/
│       ├── index.ts        # 通用类型
│       └── wind-power.ts   # 风机系统类型
├── next.config.ts          # Next.js 配置
├── package.json            # 项目依赖管理
└── tsconfig.json           # TypeScript 配置
```

## 功能模块

### 1. 系统概览 (`/`)
- 实时统计数据展示
- 系统状态监控
- 最近事件列表

### 2. 站点管理 (`/sites`)
- 多风机站点 CRUD 操作
- 站点状态监控（在线/离线/检测中）
- 每 30 秒自动刷新（心跳检测）

### 3. 实时监控 (`/monitor`)
- 风速、功率、温度实时数据
- 站点状态卡片
- 实时活动流

### 4. 数据报表 (`/reports`)
- 运行数据表格展示
- CSV 导出功能
- 统计数据计算

### 5. 用户管理 (`/users`)
- 用户 CRUD 操作
- 角色权限（admin/operator/viewer）

### 6. 系统参数 (`/params`)
- 轨道风机参数配置
- 参数重置功能

## API 接口

| 接口 | 方法 | 说明 |
|------|------|------|
| `/api/wind-power/stats` | GET | 获取统计数据 |
| `/api/sites` | GET/POST | 站点列表/创建 |
| `/api/sites/[id]` | GET/PUT/DELETE | 单个站点操作 |
| `/api/users` | GET/POST | 用户列表/创建 |
| `/api/users/[id]` | PUT/DELETE | 用户更新/删除 |
| `/api/params` | GET/POST | 参数列表/重置 |
| `/api/params/[key]` | PUT | 更新参数 |
| `/api/realtime` | GET/POST | 实时数据 |

## 包管理规范

**仅允许使用 pnpm** 作为包管理器，**严禁使用 npm 或 yarn**。

## 开发规范

- **项目理解加速**：初始可以依赖项目下`package.json`文件理解项目类型
- **Hydration 错误预防**：严禁在 JSX 渲染逻辑中直接使用动态数据，必须使用 'use client' 并配合 useEffect + useState
- **UI 组件规范**：默认采用 shadcn/ui 组件、风格和规范

## 数据模型

### Site (站点)
- siteId: 站点标识
- siteName: 站点名称
- hostIp: 主机IP
- hostPort: 端口
- status: 状态 (online/offline/checking)

### User (用户)
- username: 用户名
- role: 角色 (admin/operator/viewer)

### SystemParam (系统参数)
- key: 参数键
- value: 参数值
- description: 描述

### RealtimeStatus (实时状态)
- siteId: 站点ID
- windSpeed: 风速
- power: 功率
- temperature: 温度
- status: 运行状态

## 物理模型 (V5.1)

### 模型概述
V5.1物理模型用于计算轨道式风力发电机叶片的运动参数，基于风帆空气动力学原理。

### 核心文件
| 文件 | 说明 |
|------|------|
| `src/lib/wind-sail-physics-v5.ts` | V5.1物理模型核心实现（当前使用） |
| `src/lib/generator-control.ts` | 发电机动态控制系统 |
| `src/lib/wind-sail-physics-v4.ts` | V4历史版本 |
| `src/lib/wind-sail-physics-v3.ts` | V3历史版本（已弃用） |
| `src/lib/orbital-turbine-research.ts` | 研究验证框架 |

## 发电机控制系统

### 系统配置
| 参数 | 值 | 说明 |
|------|-----|------|
| 支柱数量 | 7 | 均匀分布，间隔约9米，接近质数防共振 |
| 每支柱发电机 | 2台 | 对称安装 |
| 总发电机数 | 14台 | - |
| 单机额定功率 | 5kW | - |
| 总装机功率 | 70kW | - |
| 启动阈值功率 | 15kW | 单机额定功率 × 3 |

### 启动逻辑
1. **启动风速**：系统功率 > 15kW 时开始启动发电机
2. **逐步接入**：先接入1台，功率每增加5kW增加1台
3. **对称启动**：以圆心对称成对启动发电机
4. **反向关闭**：风速下降时反向依次关闭

### 支柱位置分布
| 支柱号 | 位置角 | 说明 |
|--------|--------|------|
| 0 | 0° | 东端 |
| 1 | 51.43° | 东南 |
| 2 | 102.86° | 南偏东 |
| 3 | 154.29° | 南偏西 |
| 4 | 205.71° | 西南 |
| 5 | 257.14° | 西北 |
| 6 | 308.57° | 北偏东 |

### 核心函数
- `calculateActiveGeneratorCount(systemPower)` - 计算应启动的发电机数量
- `updateGeneratorSystemState(currentPower)` - 更新发电机系统状态
- `getActiveGenerators(state)` - 获取当前工作的发电机列表

### 位置角定义（顺时针）
| 位置角 | 位置 | 坐标 | 航向 | 运动方向 |
|--------|------|------|------|----------|
| 0° | 东端 | x 最大，y = 0 | 90° | 向南 |
| 90° | 南端 | x = 0，y 最大 | 180° | 向西 |
| 180° | 西端 | x 最小，y = 0 | 270° | 向北 |
| 270° | 北端 | x = 0，y 最小 | 0° | 向东 |

### 关键公式
- **弦线方向 = 叶面角**（直接相等，不加位置角）
- **航向**：`航向 = (位置角 + 90°) mod 360°`
- **攻角**：`攻角 = |弦线方向 - 风向|`，归一化到 0-180°
- **扭矩**：使用向量叉积计算 `τ = r × F`
- **风向**：180°（从东边来，向西吹）

### 扭矩计算方法
```
1. 弦线中点位置：从支点沿弦线方向延伸 bladeLength/2
2. 法向力：F = ½ρV²S × sin(攻角)
3. 法向力方向：垂直于弦线，指向风向方向
4. 扭矩：τ = midX × Fy - midY × Fx（向量叉积）
```

### 顺风/顶风特性
| 位置角 | 位置 | 关系 | 扭矩特性 |
|--------|------|------|----------|
| 90° | 南端 | 顺风（航向与风向一致） | 较大 |
| 270° | 北端 | 顶风（航向与风向相反） | 接近0或负 |

### 核心函数
- `analyzeBlade()` - 分析叶片受力
- `calculateOptimalBladeAngle()` - 基于最佳攻角公式计算最优叶面角
- `optimizeBlade()` - 搜索最优叶面角
- `optimizeBladeWithContinuity()` - 带连续性约束的优化

### 可视化组件
`src/components/wind-power/orbital-wind-turbine-visualizer.tsx`

**关键功能**：
- 俯视图展示轨道风机
- 叶片为风帆式（一边平一边鼓）
- 支点在轨道上向外延伸
- 实时动画展示运转状态
- 风向指示和参数显示

**使用方法**：
```tsx
import { OrbitalWindTurbineVisualizer } from '@/components/wind-power/orbital-wind-turbine-visualizer'

// 基础使用
<OrbitalWindTurbineVisualizer 
  windSpeed={10}
  isRunning={true}
/>

// 带完整参数
<OrbitalWindTurbineVisualizer 
  windSpeed={15}
  isRunning={true}
  bladeCount={20}
  bladeLength={25}
  radius={50}
  rotationSpeed={0.5}
/>
```

### 物理分析页面
`/physics-analysis` - 用于验证物理模型参数计算正确性

**功能**：
- 实时显示每个叶片的参数
- 可视化角度、凸鼓方向、凸鼓程度
- 支持风速调节（0-30 m/s）
- 支持角度查看调节
