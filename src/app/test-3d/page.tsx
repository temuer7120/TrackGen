'use client';

import { useState, useCallback } from 'react';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import {
  Wind,
  Zap,
  Activity,
  CircleDot,
  Play,
  Pause,
  RotateCcw,
  Maximize2,
  Move3d,
  Settings,
  Info,
  Compass,
} from 'lucide-react';
import OrbitalWindTurbine3D, { BladeInfo, GearInfo } from '@/components/wind-power/orbital-wind-turbine-3d';

// 齿轮固定参数
const GEAR_PARAMS: GearInfo = {
  radius: 1.2,
  thickness: 0.4,
  teethCount: 12,
  axisDirection: '垂直方向（Y轴）',
  rotationSpeed: 0,
};

export default function Test3DPage() {
  const [isRunning, setIsRunning] = useState(true);
  const [windSpeed, setWindSpeed] = useState(10);
  const [bladeCount, setBladeCount] = useState(20);
  const [animationSpeed, setAnimationSpeed] = useState(1);
  const [gearRotation, setGearRotation] = useState(0);
  const [bladeInfo, setBladeInfo] = useState<BladeInfo | null>(null);
  const [windDirection, setWindDirection] = useState(180);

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
              轨道式风力发电机 3D 可视化
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              基于 Three.js 的真实3D渲染 - 四元数驱动旋转
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="flex items-center gap-1">
              <Move3d className="h-4 w-4" />
              鼠标拖拽旋转视角
            </Badge>
          </div>
        </div>

        {/* 3D 可视化区域 */}
        <Card className="overflow-hidden">
          <CardHeader className="bg-gradient-to-r from-slate-800 to-slate-900 py-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg text-white flex items-center gap-2">
                <Wind className="h-5 w-5" />
                3D 轨道式风力发电机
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
                    setBladeCount(20);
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
          <CardContent className="p-0">
            <div className="flex flex-col lg:flex-row">
              {/* 3D 可视化区域 */}
              <div className="flex-1 bg-gradient-to-br from-sky-100 to-sky-200 min-h-[1100px] lg:min-h-[1300px] xl:min-h-[1400px]">
                <OrbitalWindTurbine3D
                  trackRadius={50}
                  bladeCount={bladeCount}
                  windSpeed={windSpeed}
                  onWindSpeedChange={(speed) => setWindSpeed(speed)}
                  animationSpeed={isRunning ? animationSpeed : 0}
                  onGearRotationChange={handleGearRotationChange}
                  onBladeInfoChange={handleBladeInfoChange}
                  onWindDirectionChange={handleWindDirectionChange}
                />
              </div>
              
              {/* 控制面板 */}
              <div className="w-full lg:w-96 p-6 bg-slate-50 dark:bg-slate-800 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-700 overflow-y-auto max-h-[800px]">
                <h3 className="font-semibold text-gray-900 dark:text-white mb-4">
                  3D 参数控制
                </h3>
                
                <div className="space-y-6">
                  {/* 风速控制 */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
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
                      max={30}
                      step={1}
                      className="w-full"
                    />
                  </div>

                  {/* 风向指示 */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2">
                        <Compass className="h-4 w-4" />
                        风向
                      </label>
                      <span className="text-sm font-bold text-amber-600 dark:text-amber-400">
                        {windDirection.toFixed(0)}°
                      </span>
                    </div>
                    <div className="flex items-center justify-center">
                      <div className="relative w-16 h-16 bg-slate-100 dark:bg-slate-700 rounded-full flex items-center justify-center">
                        <div 
                          className="w-12 h-1 bg-red-500 rounded-full origin-center"
                          style={{ 
                            transform: `rotate(${windDirection}deg)`,
                            transition: 'transform 0.3s ease'
                          }}
                        />
                        <div className="absolute w-2 h-2 bg-slate-400 rounded-full" />
                        <span className="absolute -bottom-1 text-xs text-slate-500">N</span>
                        <span className="absolute -top-1 text-xs text-slate-500">S</span>
                        <span className="absolute -left-1 text-xs text-slate-500">W</span>
                        <span className="absolute -right-1 text-xs text-slate-500">E</span>
                      </div>
                    </div>
                    <p className="text-xs text-center text-slate-500 dark:text-slate-400">
                      {windDirection >= 157.5 && windDirection < 202.5 ? '西风 (从东吹向西)' : '风向'}
                    </p>
                  </div>

                  {/* 叶片数量 */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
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
                  </div>

                  {/* 动画速度 */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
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
                  </div>

                  {/* 分隔线 */}
                  <div className="border-t border-slate-200 dark:border-slate-700" />

                  {/* 齿轮参数 */}
                  <div className="space-y-3">
                    <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2">
                      <Settings className="h-4 w-4" />
                      齿轮参数
                    </h4>
                    <div className="bg-slate-100 dark:bg-slate-700 rounded-lg p-3 space-y-2 text-xs">
                      <div className="flex justify-between">
                        <span className="text-gray-500 dark:text-gray-400">齿轮半径：</span>
                        <span className="font-medium text-gray-700 dark:text-gray-200">{GEAR_PARAMS.radius} m</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500 dark:text-gray-400">齿轮厚度：</span>
                        <span className="font-medium text-gray-700 dark:text-gray-200">{GEAR_PARAMS.thickness} m</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500 dark:text-gray-400">齿轮齿数：</span>
                        <span className="font-medium text-gray-700 dark:text-gray-200">{GEAR_PARAMS.teethCount} 个</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500 dark:text-gray-400">轴线方向：</span>
                        <span className="font-medium text-gray-700 dark:text-gray-200">{GEAR_PARAMS.axisDirection}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500 dark:text-gray-400">当前转角：</span>
                        <span className="font-medium text-blue-600 dark:text-blue-400">{gearRotation.toFixed(1)}°</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500 dark:text-gray-400">与发电机：</span>
                        <span className="font-medium text-gray-700 dark:text-gray-200">同轴</span>
                      </div>
                    </div>
                  </div>

                  {/* 分隔线 */}
                  <div className="border-t border-slate-200 dark:border-slate-700" />

                  {/* 叶片参数 */}
                  <div className="space-y-3">
                    <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2">
                      <Info className="h-4 w-4" />
                      叶片参数
                    </h4>
                    <div className="bg-slate-100 dark:bg-slate-700 rounded-lg p-3 space-y-2 text-xs">
                      <div className="flex justify-between">
                        <span className="text-gray-500 dark:text-gray-400">叶片高度：</span>
                        <span className="font-medium text-gray-700 dark:text-gray-200">{bladeInfo?.bladeHeight || 45} m</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500 dark:text-gray-400">叶片宽度：</span>
                        <span className="font-medium text-gray-700 dark:text-gray-200">{bladeInfo?.bladeWidth || 7.5} m</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500 dark:text-gray-400">叶片厚度：</span>
                        <span className="font-medium text-gray-700 dark:text-gray-200">{bladeInfo?.bladeThickness || 0.2} m</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500 dark:text-gray-400">叶片外形：</span>
                        <span className="font-medium text-gray-700 dark:text-gray-200">样式一：对称叶尖</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500 dark:text-gray-400">外形特征：</span>
                        <span className="font-medium text-gray-700 dark:text-gray-200">叶尖圆润、两端等宽</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500 dark:text-gray-400">鼓起效果：</span>
                        <span className="font-medium text-gray-700 dark:text-gray-200">中间鼓起最大</span>
                      </div>
                    </div>
                  </div>

                  {/* 分隔线 */}
                  <div className="border-t border-slate-200 dark:border-slate-700" />

                  {/* 叶片对结构 */}
                  <div className="space-y-3">
                    <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      叶片对结构（正确的旋转模型）
                    </h4>
                    <div className="bg-slate-100 dark:bg-slate-700 rounded-lg p-3 text-xs space-y-2">
                      <div className="flex justify-between">
                        <span className="text-gray-500 dark:text-gray-400">组成：</span>
                        <span className="font-medium text-gray-700 dark:text-gray-200">上下两片叶片，共叶平面</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500 dark:text-gray-400">旋转轴：</span>
                        <span className="font-medium text-gray-700 dark:text-gray-200">与Y轴平行</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500 dark:text-gray-400">叶轴角：</span>
                        <span className="font-medium text-blue-600 dark:text-blue-400">{bladeInfo?.bladeAxisAngle?.toFixed(1) || 0}°</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500 dark:text-gray-400">叶平面旋转：</span>
                        <span className="font-medium text-green-600 dark:text-green-400">{bladeInfo?.rotationAngle?.toFixed(1) || 0}°</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500 dark:text-gray-400">叶轴角范围：</span>
                        <span className="font-medium text-gray-700 dark:text-gray-200">±45°</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500 dark:text-gray-400">叶平面旋转：</span>
                        <span className="font-medium text-gray-700 dark:text-gray-200">±45°</span>
                      </div>
                    </div>
                  </div>

                  {/* 分隔线 */}
                  <div className="border-t border-slate-200 dark:border-slate-700" />

                  {/* 运动与旋转 */}
                  <div className="space-y-3">
                    <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      运动与旋转（正确的旋转模型）
                    </h4>
                    <div className="bg-slate-100 dark:bg-slate-700 rounded-lg p-3 text-xs space-y-2">
                      <div className="flex justify-between">
                        <span className="text-gray-500 dark:text-gray-400">运动类型：</span>
                        <span className="font-medium text-gray-700 dark:text-gray-200">绕轨道圆周运动</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500 dark:text-gray-400">旋转轴：</span>
                        <span className="font-medium text-purple-600 dark:text-purple-400">与Y轴平行</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500 dark:text-gray-400">叶平面运动：</span>
                        <span className="font-medium text-gray-700 dark:text-gray-200">绕旋转轴旋转</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500 dark:text-gray-400">叶轴角运动：</span>
                        <span className="font-medium text-gray-700 dark:text-gray-200">在叶平面内绕轴摆动</span>
                      </div>
                      <div className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-600">
                        <span className="text-gray-500 dark:text-gray-400 block mb-1">详细描述：</span>
                        <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
                          {bladeInfo?.motionDescription || '旋转轴固定与Y轴平行，叶平面绕旋转轴旋转决定朝向，叶轴角在叶平面内±45°摆动，两种运动相互独立。'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* 分隔线 */}
                  <div className="border-t border-slate-200 dark:border-slate-700" />

                  {/* 3D 视角控制说明 */}
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      视角控制
                    </h4>
                    <ul className="text-xs text-gray-500 dark:text-gray-400 space-y-1">
                      <li>鼠标左键拖拽：旋转视角</li>
                      <li>鼠标滚轮：缩放</li>
                      <li>鼠标右键拖拽：平移</li>
                    </ul>
                  </div>

                  {/* 分隔线 */}
                  <div className="border-t border-slate-200 dark:border-slate-700" />

                  {/* 3D 特性说明 */}
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      3D 特性
                    </h4>
                    <ul className="text-xs text-gray-500 dark:text-gray-400 space-y-1">
                      <li>✓ 真实3D WebGL渲染</li>
                      <li>✓ 光照和阴影效果</li>
                      <li>✓ 云朵漂浮动画</li>
                      <li>✓ 坐标系指示器</li>
                      <li>✓ 四元数驱动旋转</li>
                      <li>✓ 可交互视角控制</li>
                      <li>✓ 发电机与齿轮同轴</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
