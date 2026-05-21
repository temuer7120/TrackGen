'use client';

import { useState, useCallback } from 'react';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Wind,
  Zap,
  Activity,
  Play,
  Pause,
  RotateCcw,
  Move3d,
  Maximize2,
  Settings,
  Info,
  Compass,
  Eye,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import OrbitalWindTurbine3D, { BladeInfo, GearInfo } from '@/components/wind-power/orbital-wind-turbine-3d';
import OrbitalWindTurbineVisualizer from '@/components/wind-power/orbital-wind-turbine-visualizer';

// 齿轮固定参数
const GEAR_PARAMS: GearInfo = {
  radius: 1.2,
  thickness: 0.4,
  teethCount: 12,
  axisDirection: '垂直方向（Y轴）',
  rotationSpeed: 0,
};

export default function TestViewerPage() {
  const [isRunning, setIsRunning] = useState(true);
  const [windSpeed, setWindSpeed] = useState(10);
  const [bladeCount, setBladeCount] = useState(20);
  const [animationSpeed, setAnimationSpeed] = useState(1);
  const [gearRotation, setGearRotation] = useState(0);
  const [bladeInfo, setBladeInfo] = useState<BladeInfo | null>(null);
  const [windDirection, setWindDirection] = useState(180);
  const [topView3D, setTopView3D] = useState(false);

  const handleGearRotationChange = useCallback((rotation: number) => {
    setGearRotation(rotation);
  }, []);

  const handleWindDirectionChange = useCallback((direction: number) => {
    setWindDirection(direction);
  }, []);

  const handleBladeInfoChange = useCallback((info: BladeInfo) => {
    setBladeInfo(info);
  }, []);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* 页面标题 */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              轨道式风力发电机 2D & 3D 可视化
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              2D俯视图与3D立体图同步展示，公用控制参数
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="flex items-center gap-1">
              <Move3d className="h-4 w-4" />
              鼠标拖拽旋转视角
            </Badge>
          </div>
        </div>

        {/* 共用控制面板 */}
        <Card>
          <CardHeader className="bg-gradient-to-r from-indigo-800 to-purple-800 py-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg text-white flex items-center gap-2">
                <Settings className="h-5 w-5" />
                共用控制参数
              </CardTitle>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant={isRunning ? "destructive" : "default"}
                  onClick={() => setIsRunning(!isRunning)}
                  className="h-8"
                >
                  {isRunning ? (
                    <>
                      <Pause className="h-4 w-4 mr-1" />
                      暂停
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4 mr-1" />
                      运行
                    </>
                  )}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setWindSpeed(10);
                    setBladeCount(10);
                    setAnimationSpeed(1);
                  }}
                  className="h-8 bg-white/10 border-white/20 text-white hover:bg-white/20"
                >
                  <RotateCcw className="h-4 w-4 mr-1" />
                  重置
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* 风速控制 */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2">
                    <Wind className="h-4 w-4 text-blue-500" />
                    风速
                  </label>
                  <span className="text-sm font-bold text-blue-600 dark:text-blue-400">
                    {windSpeed} m/s
                  </span>
                </div>
                <Slider
                  value={[windSpeed]}
                  onValueChange={(value) => setWindSpeed(value[0])}
                  min={0}
                  max={20}
                  step={1}
                  className="w-full"
                />
                <div className="flex justify-between text-xs text-gray-400">
                  <span>0</span>
                  <span>10</span>
                  <span>20</span>
                </div>
              </div>

              {/* 叶片数量 */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2">
                    <Activity className="h-4 w-4 text-green-500" />
                    叶片数量
                  </label>
                  <span className="text-sm font-bold text-green-600 dark:text-green-400">
                    {bladeCount} 片
                  </span>
                </div>
                <Slider
                  value={[bladeCount]}
                  onValueChange={(value) => setBladeCount(value[0])}
                  min={4}
                  max={20}
                  step={2}
                  className="w-full"
                />
                <div className="flex justify-between text-xs text-gray-400">
                  <span>4</span>
                  <span>12</span>
                  <span>20</span>
                </div>
              </div>

              {/* 动画速度 */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2">
                    <Zap className="h-4 w-4 text-purple-500" />
                    动画速度
                  </label>
                  <span className="text-sm font-bold text-purple-600 dark:text-purple-400">
                    {animationSpeed.toFixed(1)}x
                  </span>
                </div>
                <Slider
                  value={[animationSpeed]}
                  onValueChange={(value) => setAnimationSpeed(value[0])}
                  min={0}
                  max={3}
                  step={0.1}
                  className="w-full"
                />
                <div className="flex justify-between text-xs text-gray-400">
                  <span>0</span>
                  <span>1.5</span>
                  <span>3</span>
                </div>
              </div>
            </div>

            {/* 风向指示 */}
            <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2">
                  <Compass className="h-4 w-4 text-amber-500" />
                  风向
                </label>
                <span className="text-sm font-bold text-amber-600 dark:text-amber-400">
                  {windDirection.toFixed(0)}° (从东吹向西)
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 2D & 3D 可视化 */}
        <Card className="overflow-hidden">
          <CardHeader className="bg-gradient-to-r from-slate-800 to-slate-900 py-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg text-white flex items-center gap-2">
                <Eye className="h-5 w-5" />
                可视化视图
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <Tabs defaultValue="3d" className="w-full">
              <TabsList className="w-full justify-start bg-slate-100 dark:bg-slate-800 rounded-none border-b border-slate-200 dark:border-slate-700 px-4">
                <TabsTrigger value="2d" className="data-[state=active]:bg-blue-500 data-[state=active]:text-white">
                  <Eye className="h-4 w-4 mr-2" />
                  2D 俯视图
                </TabsTrigger>
                <TabsTrigger value="3d" className="data-[state=active]:bg-purple-500 data-[state=active]:text-white">
                  <Move3d className="h-4 w-4 mr-2" />
                  3D 立体图
                </TabsTrigger>
                <TabsTrigger value="both" className="data-[state=active]:bg-indigo-500 data-[state=active]:text-white">
                  <Maximize2 className="h-4 w-4 mr-2" />
                  并排显示
                </TabsTrigger>
                <div className="flex-1" />
                <Button
                  size="sm"
                  variant={topView3D ? "default" : "outline"}
                  onClick={() => setTopView3D(!topView3D)}
                  className={`h-8 ${topView3D ? 'bg-green-500 hover:bg-green-600 text-white' : ''}`}
                >
                  {topView3D ? (
                    <>
                      <ChevronUp className="h-4 w-4 mr-1" />
                      俯视图
                    </>
                  ) : (
                    <>
                      <ChevronDown className="h-4 w-4 mr-1" />
                      切换俯视
                    </>
                  )}
                </Button>
              </TabsList>

              {/* 2D 俯视图 */}
              <TabsContent value="2d" className="m-0">
                <div className="bg-gradient-to-br from-slate-100 to-slate-200 min-h-[700px] dark:from-slate-900 dark:to-slate-800">
                  <OrbitalWindTurbineVisualizer
                    trackRadius={200}
                    bladeCount={bladeCount}
                    windSpeed={windSpeed}
                    animationSpeed={isRunning ? animationSpeed : 0}
                  />
                </div>
              </TabsContent>

              {/* 3D 立体图 */}
              <TabsContent value="3d" forceMount className="m-0">
                <div className="bg-gradient-to-br from-sky-100 to-sky-200 h-[700px] dark:from-slate-900 dark:to-slate-800">
                  <OrbitalWindTurbine3D
                    trackRadius={50}
                    bladeCount={bladeCount}
                    windSpeed={windSpeed}
                    onWindSpeedChange={(speed) => setWindSpeed(speed)}
                    animationSpeed={isRunning ? animationSpeed : 0}
                    onGearRotationChange={handleGearRotationChange}
                    onBladeInfoChange={handleBladeInfoChange}
                    onWindDirectionChange={handleWindDirectionChange}
                    topView={topView3D}
                  />
                </div>
              </TabsContent>

              {/* 并排显示 */}
              <TabsContent value="both" forceMount className="m-0">
                <div className="flex flex-col lg:flex-row">
                  {/* 2D 视图 */}
                  <div className="w-full lg:w-1/2 border-r border-slate-200 dark:border-slate-700">
                    <div className="bg-gradient-to-br from-slate-100 to-slate-200 min-h-[600px] lg:min-h-[700px] dark:from-slate-900 dark:to-slate-800">
                      <OrbitalWindTurbineVisualizer
                        trackRadius={200}
                        bladeCount={bladeCount}
                        windSpeed={windSpeed}
                        animationSpeed={isRunning ? animationSpeed : 0}
                      />
                    </div>
                  </div>
                  {/* 3D 视图 */}
                  <div className="w-full lg:w-1/2">
                    <div className="bg-gradient-to-br from-sky-100 to-sky-200 h-[700px] dark:from-slate-900 dark:to-slate-800">
                      <OrbitalWindTurbine3D
                        trackRadius={50}
                        bladeCount={bladeCount}
                        windSpeed={windSpeed}
                        onWindSpeedChange={(speed) => setWindSpeed(speed)}
                        animationSpeed={isRunning ? animationSpeed : 0}
                        onGearRotationChange={handleGearRotationChange}
                        onBladeInfoChange={handleBladeInfoChange}
                        onWindDirectionChange={handleWindDirectionChange}
                        topView={topView3D}
                      />
                    </div>
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* 信息面板 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 齿轮参数 */}
          <Card>
            <CardHeader className="py-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Settings className="h-4 w-4" />
                齿轮参数
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="bg-slate-100 dark:bg-slate-700 rounded-lg p-4 space-y-2">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-gray-500 dark:text-gray-400">齿轮半径：</span>
                    <span className="font-medium text-gray-700 dark:text-gray-200 ml-2">{GEAR_PARAMS.radius} m</span>
                  </div>
                  <div>
                    <span className="text-gray-500 dark:text-gray-400">齿轮厚度：</span>
                    <span className="font-medium text-gray-700 dark:text-gray-200 ml-2">{GEAR_PARAMS.thickness} m</span>
                  </div>
                  <div>
                    <span className="text-gray-500 dark:text-gray-400">齿轮齿数：</span>
                    <span className="font-medium text-gray-700 dark:text-gray-200 ml-2">{GEAR_PARAMS.teethCount} 个</span>
                  </div>
                  <div>
                    <span className="text-gray-500 dark:text-gray-400">当前转角：</span>
                    <span className="font-medium text-blue-600 dark:text-blue-400 ml-2">{gearRotation.toFixed(1)}°</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 叶片参数 */}
          <Card>
            <CardHeader className="py-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Info className="h-4 w-4" />
                叶片参数（3D视图）
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="bg-slate-100 dark:bg-slate-700 rounded-lg p-4">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-gray-500 dark:text-gray-400">叶片高度：</span>
                    <span className="font-medium text-gray-700 dark:text-gray-200 ml-2">{bladeInfo?.bladeHeight || 45} m</span>
                  </div>
                  <div>
                    <span className="text-gray-500 dark:text-gray-400">叶片宽度：</span>
                    <span className="font-medium text-gray-700 dark:text-gray-200 ml-2">{bladeInfo?.bladeWidth || 7.5} m</span>
                  </div>
                  <div>
                    <span className="text-gray-500 dark:text-gray-400">叶轴角：</span>
                    <span className="font-medium text-blue-600 dark:text-blue-400 ml-2">{bladeInfo?.bladeAxisAngle?.toFixed(1) || 0}°</span>
                  </div>
                  <div>
                    <span className="text-gray-500 dark:text-gray-400">叶平面旋转：</span>
                    <span className="font-medium text-green-600 dark:text-green-400 ml-2">{bladeInfo?.rotationAngle?.toFixed(1) || 0}°</span>
                  </div>
                </div>
                <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-600">
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {bladeInfo?.motionDescription || '旋转轴固定与Y轴平行，叶平面绕旋转轴旋转，叶轴角在平面内±45°摆动。'}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
