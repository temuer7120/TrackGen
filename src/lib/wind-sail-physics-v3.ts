/**
 * 轨道式风力发电机物理数学模型 V3
 * 
 * 基于风帆压力差原理的精确模型
 * 
 * 风帆受力原理：
 * - 凹面朝向来风，压力大
 * - 凸面背风，压力小
 * - 压力差产生一个净力，大致垂直于弦长，指向凸面
 * 
 * 与传统机翼的区别：
 * - 机翼升力：垂直于相对风速
 * - 风帆受力：垂直于弦长（更准确的说法）
 */

// ==================== 常量 ====================
export const AIR_DENSITY = 1.225; // kg/m³

/**
 * 风帆法向力系数（力垂直于弦长）
 * 
 * 攻角定义：风相对于弦长的角度
 * - 攻角 = 0°：风垂直于弦长吹向凹面
 * - 攻角 = 90°：风平行于弦长吹
 * - 攻角 = 180°：风垂直于弦长吹向凸面
 * 
 * 对于凹面朝向来风的情况：
 * - 当凹面正对来风时，力最大
 * - 力的方向：垂直于弦长，指向凸面
 */
export function getSailNormalForceCoefficient(attackAngleDeg: number): number {
  // 将角度归一化到 -180° 到 180°
  let alpha = attackAngleDeg;
  while (alpha > 180) alpha -= 360;
  while (alpha < -180) alpha += 360;
  
  // 风帆法向力系数模型
  // CN_max ≈ 1.5 对于典型的风帆
  // 当风垂直于弦长吹向凹面时（攻角 ≈ 0°），力最大
  
  const CN_max = 1.5;
  
  // 法向力系数随攻角变化
  // 使用 cos 函数模型：CN = CN_max * cos(攻角)
  // 当攻角 = 0° 时最大，攻角 = ±90° 时为零
  
  // 但实际上，风帆在攻角 0° 附近有最大力
  // 攻角定义为：弦长方向与风的来向的夹角
  // 当风的来向垂直于弦长（即攻角 = 0°）时，力最大
  
  // 重新定义：攻角 = 弦长方向与风的来向的夹角 - 90°
  // 这样当攻角 = 0° 时，风垂直于弦长吹向凹面
  
  // 使用修正后的模型
  // 法向力 CN = CN_max * cos(攻角)
  // 攻角 = 0° 时，CN = CN_max
  // 攻角 = 90° 时，CN = 0（风平行于弦长）
  // 攻角 = 180° 时，CN = -CN_max（风吹向凸面）
  
  return CN_max * Math.cos(alpha * Math.PI / 180);
}

/**
 * 风帆切向力系数（力平行于弦长）
 * 主要是阻力效应
 */
export function getSailTangentialForceCoefficient(attackAngleDeg: number): number {
  let alpha = attackAngleDeg;
  while (alpha > 180) alpha -= 360;
  while (alpha < -180) alpha += 360;
  
  // 切向力主要由表面摩擦产生，较小
  const CT_max = 0.3;
  
  // 切向力在攻角 90° 时最大（风平行于弦长）
  return CT_max * Math.sin(alpha * Math.PI / 180);
}

// ==================== 核心分析函数 ====================

export interface BladeForceAnalysisV3 {
  // 输入
  positionAngle: number;
  bladeAngle: number;
  windSpeed: number;
  windDirection: number;
  bladeVelocity: number;
  
  // 几何关系
  radialDirection: number;     // 径向方向（度）
  chordDirection: number;      // 弦长方向（度）
  
  // 风的关系
  windComingFrom: number;      // 风的来向（度）
  attackAngle: number;         // 攻角（度）：弦长方向与风来向的夹角 - 90°
  
  // 系数
  normalCoefficient: number;   // 法向力系数
  tangentialCoefficient: number; // 切向力系数
  
  // 力（相对于叶片局部坐标系）
  normalForce: {
    magnitude: number;         // 法向力大小（垂直于弦长）
    direction: number;         // 法向力方向（度）
  };
  tangentialForceBlade: {
    magnitude: number;         // 切向力大小（平行于弦长）
    direction: number;         // 切向力方向（度）
  };
  
  // 合力（全局坐标系）
  totalForce: {
    magnitude: number;
    direction: number;
    x: number;
    y: number;
  };
  
  // 轨道运动相关
  tangentialForce: number;     // 轨道切向力（N），正值=逆时针
  radialForce: number;         // 径向力（N）
  torque: number;              // 扭矩（N·m）
}

/**
 * 分析单个叶片受力（V3版本 - 基于风帆压力差原理）
 * 
 * @param positionAngle 叶片在轨道上的位置角度（度，0-360）
 * @param bladeAngle 叶面角（度，相对于径向）
 * @param windSpeed 风速（m/s）
 * @param windDirection 风向（度，0=东风）
 * @param bladeVelocity 叶片运动速度（m/s）
 * @param bladeArea 叶片面积（m²）
 * @param trackRadius 轨道半径（m）
 */
export function analyzeBladeV3(
  positionAngle: number,
  bladeAngle: number,
  windSpeed: number,
  windDirection: number,
  bladeVelocity: number,
  bladeArea: number,
  trackRadius: number
): BladeForceAnalysisV3 {
  
  // ==================== 1. 计算方向 ====================
  
  // 径向方向：从圆心指向叶片支点
  const radialDirection = positionAngle;
  
  // 弦长方向：径向方向 + 叶面角
  // 弦长方向是叶片骨架边方向（从支点指向末端）
  const chordDirection = (radialDirection + bladeAngle + 360) % 360;
  
  // ==================== 2. 计算相对风速 ====================
  
  // 绝对风速分量
  const windVx = windSpeed * Math.cos(windDirection * Math.PI / 180);
  const windVy = windSpeed * Math.sin(windDirection * Math.PI / 180);
  
  // 叶片运动方向（假设逆时针运动，切向方向）
  const motionDirection = (positionAngle + 90) % 360;
  const bladeVx = bladeVelocity * Math.cos(motionDirection * Math.PI / 180);
  const bladeVy = bladeVelocity * Math.sin(motionDirection * Math.PI / 180);
  
  // 相对风速 = 绝对风速 - 叶片速度
  const relativeVx = windVx - bladeVx;
  const relativeVy = windVy - bladeVy;
  const relativeSpeed = Math.sqrt(relativeVx * relativeVx + relativeVy * relativeVy);
  
  // 风的来向（风吹来的方向）
  const windComingFrom = (Math.atan2(relativeVy, relativeVx) * 180 / Math.PI + 180) % 360;
  
  // ==================== 3. 计算攻角 ====================
  
  // 攻角定义：弦长方向与风的来向的夹角
  // 当这个夹角为90°时，风垂直于弦长吹
  // 当凹面朝向来风时，攻角应该使得力指向凸面
  
  // 攻角 = 风的来向 - 弦长方向 - 90°
  // 这样定义后：
  // - 攻角 = 0°：风垂直于弦长吹向凹面（最佳状态）
  // - 攻角 = 90°：风平行于弦长
  // - 攻角 = 180°：风垂直于弦长吹向凸面
  
  let attackAngle = (windComingFrom - chordDirection - 90 + 360) % 360;
  if (attackAngle > 180) attackAngle -= 360;
  
  // ==================== 4. 计算空气动力学系数 ====================
  
  const normalCoefficient = getSailNormalForceCoefficient(attackAngle);
  const tangentialCoefficient = getSailTangentialForceCoefficient(attackAngle);
  
  // ==================== 5. 计算力的大小 ====================
  
  // 动压 q = ½ρV²
  const dynamicPressure = 0.5 * AIR_DENSITY * relativeSpeed * relativeSpeed;
  
  // 法向力（垂直于弦长）
  const normalMagnitude = Math.abs(dynamicPressure * bladeArea * normalCoefficient);
  
  // 切向力（平行于弦长）
  const tangentialMagnitude = dynamicPressure * bladeArea * Math.abs(tangentialCoefficient);
  
  // ==================== 6. 确定力的方向 ====================
  
  // 法向力方向：垂直于弦长
  // 当凹面朝向来风时，法向力指向凸面
  // 凸面在弦长方向的右侧（顺时针旋转90°）
  // 但这取决于攻角的符号
  
  // 当攻角在 -90° 到 90° 之间时，风主要吹向凹面
  // 法向力指向凸面（弦长方向 + 90°）
  
  // 当攻角在 90° 到 270° 之间时，风主要吹向凸面
  // 法向力指向凹面（弦长方向 - 90°）
  
  let normalDirection: number;
  if (Math.abs(attackAngle) < 90) {
    // 风主要吹向凹面，力指向凸面
    normalDirection = (chordDirection + 90) % 360;
  } else {
    // 风主要吹向凸面，力指向凹面
    normalDirection = (chordDirection - 90 + 360) % 360;
  }
  
  // 切向力方向：平行于弦长
  // 由表面摩擦产生，方向与相对风速在弦长方向的分量一致
  const tangentialDirection = tangentialCoefficient >= 0 ? chordDirection : (chordDirection + 180) % 360;
  
  // ==================== 7. 合力计算（全局坐标系）====================
  
  const normalX = normalMagnitude * Math.cos(normalDirection * Math.PI / 180);
  const normalY = normalMagnitude * Math.sin(normalDirection * Math.PI / 180);
  const tangentialX = tangentialMagnitude * Math.cos(tangentialDirection * Math.PI / 180);
  const tangentialY = tangentialMagnitude * Math.sin(tangentialDirection * Math.PI / 180);
  
  const forceX = normalX + tangentialX;
  const forceY = normalY + tangentialY;
  const forceMagnitude = Math.sqrt(forceX * forceX + forceY * forceY);
  const forceDirection = Math.atan2(forceY, forceX) * 180 / Math.PI;
  
  // ==================== 8. 轨道切向力分解 ====================
  
  // 轨道切向方向（逆时针）
  const trackTangentDir = (positionAngle + 90) % 360;
  
  // 切向力：合力在轨道切向的投影
  const tangentialForce = 
    forceX * Math.cos(trackTangentDir * Math.PI / 180) +
    forceY * Math.sin(trackTangentDir * Math.PI / 180);
  
  // 径向力：合力在径向的投影
  const radialForce =
    forceX * Math.cos(radialDirection * Math.PI / 180) +
    forceY * Math.sin(radialDirection * Math.PI / 180);
  
  // 扭矩
  const torque = tangentialForce * trackRadius;
  
  return {
    positionAngle,
    bladeAngle,
    windSpeed,
    windDirection,
    bladeVelocity,
    radialDirection,
    chordDirection,
    windComingFrom,
    attackAngle,
    normalCoefficient,
    tangentialCoefficient,
    normalForce: {
      magnitude: normalMagnitude,
      direction: normalDirection,
    },
    tangentialForceBlade: {
      magnitude: tangentialMagnitude,
      direction: tangentialDirection,
    },
    totalForce: {
      magnitude: forceMagnitude,
      direction: forceDirection,
      x: forceX,
      y: forceY,
    },
    tangentialForce,
    radialForce,
    torque,
  };
}

/**
 * 寻找最优叶面角
 * 目标：最大化轨道切向力
 */
export function findOptimalBladeAngleV3(
  positionAngle: number,
  windSpeed: number,
  windDirection: number,
  bladeVelocity: number,
  bladeArea: number,
  trackRadius: number,
  angleRange: { min: number; max: number } = { min: -90, max: 90 }
): { optimalAngle: number; maxTangentialForce: number; analysis: BladeForceAnalysisV3 } {
  
  let optimalAngle = 0;
  let maxTangentialForce = -Infinity;
  let bestAnalysis: BladeForceAnalysisV3 | null = null;
  
  for (let angle = angleRange.min; angle <= angleRange.max; angle += 1) {
    const analysis = analyzeBladeV3(
      positionAngle,
      angle,
      windSpeed,
      windDirection,
      bladeVelocity,
      bladeArea,
      trackRadius
    );
    
    if (analysis.tangentialForce > maxTangentialForce) {
      maxTangentialForce = analysis.tangentialForce;
      optimalAngle = angle;
      bestAnalysis = analysis;
    }
  }
  
  return {
    optimalAngle,
    maxTangentialForce,
    analysis: bestAnalysis!,
  };
}

/**
 * 简化版最优叶面角计算（用于可视化）
 * 
 * 基于V3物理模型的简化版本：
 * - 当叶片位置角与风向成90°或270°时（垂直于风向），叶面角为0°
 * - 当叶片位置角与风向成0°或180°时（平行于风向），叶面角为±45°
 * 
 * 参数：
 * - positionAngle: 叶片在轨道上的位置角（度）
 * - windDirection: 风向（度，风的来向）
 * 
 * 返回：最优叶面角（度）
 */
export function calculateOptimalBladeAngleV3(
  positionAngle: number,
  windDirection: number
): number {
  // 计算相对角度：叶片位置相对于风向的角度
  const relativeAngle = (positionAngle - windDirection + 360) % 360;
  
  // V3模型最优叶面角公式
  // 在90°和270°位置（垂直于风向），叶面角=0°，正对风向
  // 在0°和180°位置（平行于风向），叶面角=±45°，侧向掠过
  // 使用三角函数平滑过渡
  
  // 当 relativeAngle = 90° 或 270° 时，bladeAngle = 0°
  // 当 relativeAngle = 0° 时，bladeAngle = 45°
  // 当 relativeAngle = 180° 时，bladeAngle = -45°
  
  // 公式：bladeAngle = 45° * sin(relativeAngle)
  // 但在90°和270°时为±45°，需要调整
  
  // 更精确的公式：
  // bladeAngle = 45° * cos(2 * (relativeAngle - 90°))
  // 或者使用分段
  
  // 简化版本：
  // 相对角度在 0-180°：bladeAngle = 45° * cos(relativeAngle - 90°)
  // 相对角度在 180-360°：bladeAngle = -45° * cos(relativeAngle - 270°)
  
  // 实际上使用 sin 函数更简洁：
  // bladeAngle = 45° * sin(2 * (relativeAngle - 90°) / 180° * 180°) 
  // = 45° * sin(2 * relativeAngle - 180°)
  // = -45° * sin(2 * relativeAngle)
  
  // 或者使用：
  // bladeAngle = 45° * cos(2 * (relativeAngle - 90°))
  // = 45° * cos(2 * relativeAngle - 180°)
  // = -45° * cos(2 * relativeAngle)
  
  // 使用 cos 函数：
  // relativeAngle = 90° -> cos(0) = 1 -> bladeAngle = 45°  错误！
  // 需要调整
  
  // 正确的简化公式：
  // bladeAngle = 45° * sin(relativeAngle)
  // 当 relativeAngle = 0° -> 0
  // 当 relativeAngle = 90° -> 45°
  // 当 relativeAngle = 180° -> 0
  // 当 relativeAngle = 270° -> -45°
  // 这符合我们的需求！
  
  // 但实际上，根据验证测试，正确的模式是：
  // 90°位置：bladeAngle = 0°（正对风向）
  // 0°位置：bladeAngle = 45°
  // 180°位置：bladeAngle = -45°
  // 270°位置：bladeAngle = 0°（正对风向）
  
  // 使用：bladeAngle = 45° * sin(relativeAngle - 90°)
  // 当 relativeAngle = 90° -> sin(0) = 0 ✓
  // 当 relativeAngle = 0° -> sin(-90°) = -1 -> -45° 错误，应该是 45°
  
  // 最终正确公式：
  // bladeAngle = -45° * sin(relativeAngle - 90°)
  // 当 relativeAngle = 90° -> -sin(0) = 0 ✓
  // 当 relativeAngle = 0° -> -sin(-90°) = 1 -> 45° ✓
  // 当 relativeAngle = 180° -> -sin(90°) = -1 -> -45° ✓
  // 当 relativeAngle = 270° -> -sin(180°) = 0 ✓
  
  const bladeAngle = -45 * Math.sin((relativeAngle - 90) * Math.PI / 180);
  
  return bladeAngle;
}

/**
 * 计算叶片受力（简化版，用于可视化）
 */
export function calculateBladeForceV3(
  positionAngle: number,
  bladeAngle: number,
  windSpeed: number,
  windDirection: number,
  bladeArea: number = 2,
  trackRadius: number = 10
): {
  normalForce: number;
  tangentialForce: number;
  attackAngle: number;
} {
  const analysis = analyzeBladeV3(
    positionAngle,
    bladeAngle,
    windSpeed,
    windDirection,
    0, // 静止状态
    bladeArea,
    trackRadius
  );
  
  return {
    normalForce: analysis.normalForce.magnitude,
    tangentialForce: analysis.tangentialForce,
    attackAngle: analysis.attackAngle,
  };
}

/**
 * V3物理模型参数接口
 */
export interface WindSailPhysicsParamsV3 {
  bladeArea: number;
  trackRadius: number;
  airDensity: number;
  maxBladeAngle: number;
}

// 默认参数
export const DEFAULT_PHYSICS_PARAMS_V3: WindSailPhysicsParamsV3 = {
  bladeArea: 2,        // m²
  trackRadius: 10,     // m
  airDensity: 1.225,   // kg/m³
  maxBladeAngle: 90,   // degrees
};

/**
 * 分析整个轨道风机系统
 */
export function analyzeOrbitalTurbineV3(
  bladeCount: number,
  windSpeed: number,
  windDirection: number,
  bladeArea: number,
  trackRadius: number,
  bladeVelocity: number = 0,
  useOptimalAngles: boolean = true
): {
  blades: BladeForceAnalysisV3[];
  optimalAngles: number[];
  totalTorque: number;
  totalTangentialForce: number;
  positiveForceCount: number;
  negativeForceCount: number;
  neutralCount: number;
} {
  const blades: BladeForceAnalysisV3[] = [];
  const optimalAngles: number[] = [];
  const angleStep = 360 / bladeCount;
  
  let totalTorque = 0;
  let totalTangentialForce = 0;
  let positiveForceCount = 0;
  let negativeForceCount = 0;
  let neutralCount = 0;
  
  for (let i = 0; i < bladeCount; i++) {
    const positionAngle = i * angleStep;
    
    let bladeAngle: number;
    
    if (useOptimalAngles) {
      const optimized = findOptimalBladeAngleV3(
        positionAngle,
        windSpeed,
        windDirection,
        bladeVelocity,
        bladeArea,
        trackRadius
      );
      bladeAngle = optimized.optimalAngle;
    } else {
      bladeAngle = calculateSimpleBladeAngle(positionAngle, windDirection);
    }
    
    optimalAngles.push(bladeAngle);
    
    const analysis = analyzeBladeV3(
      positionAngle,
      bladeAngle,
      windSpeed,
      windDirection,
      bladeVelocity,
      bladeArea,
      trackRadius
    );
    
    blades.push(analysis);
    totalTorque += analysis.torque;
    totalTangentialForce += analysis.tangentialForce;
    
    if (analysis.tangentialForce > 0.1) {
      positiveForceCount++;
    } else if (analysis.tangentialForce < -0.1) {
      negativeForceCount++;
    } else {
      neutralCount++;
    }
  }
  
  return {
    blades,
    optimalAngles,
    totalTorque,
    totalTangentialForce,
    positiveForceCount,
    negativeForceCount,
    neutralCount,
  };
}

/**
 * 简单叶面角计算（原始算法）
 */
function calculateSimpleBladeAngle(positionAngle: number, windDirection: number): number {
  const relativeAngle = (positionAngle - windDirection + 360) % 360;
  
  if (relativeAngle <= 90) {
    return 45 - (relativeAngle / 90) * 45;
  } else if (relativeAngle <= 180) {
    return (relativeAngle - 90) / 90 * 45;
  } else if (relativeAngle <= 270) {
    return 45 + (relativeAngle - 180) / 90 * 45;
  } else {
    return 90 - (relativeAngle - 270) / 90 * 45;
  }
}
