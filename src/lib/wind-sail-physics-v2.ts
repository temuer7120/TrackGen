/**
 * 轨道式风力发电机物理数学模型 V2
 * 
 * 基于风帆空气动力学原理的精确模型
 * 
 * 关键定义：
 * - 弦长：叶片骨架边（平的那边），从支点指向叶片末端
 * - 凹面：弦长的凸出侧，朝向来风方向
 * - 攻角：相对风向与弦长方向的夹角
 * - 升力：垂直于相对风速方向
 * - 阻力：平行于相对风速方向
 */

// ==================== 常量 ====================
export const AIR_DENSITY = 1.225; // kg/m³

/**
 * 风帆升力系数模型（基于风帆空气动力学）
 * 
 * 攻角定义：
 * - 正攻角：风从凹面吹向叶片
 * - 负攻角：风从凸面吹向叶片
 * 
 * 升力系数特性：
 * - 小攻角时线性增加
 * - 约15-20°达到最大值
 * - 之后失速，升力下降
 */
export function getSailLiftCoefficient(attackAngleDeg: number): number {
  // 将角度限制在 -90° 到 90° 范围
  const alpha = Math.max(-90, Math.min(90, attackAngleDeg));
  
  // 风帆升力系数模型
  // CL_max ≈ 1.4 对于良好设计的风帆
  // 失速角 ≈ 20°
  const CL_max = 1.4;
  const stallAngle = 20; // 度
  
  const absAlpha = Math.abs(alpha);
  const sign = Math.sign(alpha);
  
  if (absAlpha <= stallAngle) {
    // 线性区域：CL 随攻角线性增加
    // CL = CL_max * (α / α_stall)
    return sign * CL_max * (absAlpha / stallAngle);
  } else if (absAlpha <= 45) {
    // 失速区域：升力缓慢下降
    // 使用平滑过渡
    const dropFactor = 1 - 0.3 * Math.pow((absAlpha - stallAngle) / 25, 2);
    return sign * CL_max * dropFactor;
  } else {
    // 深失速区域：类似平板
    // CL ≈ 2 * sin(α) * cos(α) = sin(2α)
    return sign * 1.2 * Math.sin(absAlpha * Math.PI / 180);
  }
}

/**
 * 风帆阻力系数模型
 */
export function getSailDragCoefficient(attackAngleDeg: number): number {
  const alpha = Math.max(-90, Math.min(90, attackAngleDeg));
  const absAlpha = Math.abs(alpha);
  
  // 阻力系数模型
  // CD = CD0 + CD1 * sin²(α)
  // CD0 ≈ 0.02 (零攻角阻力)
  // CD1 ≈ 1.2 (压力阻力)
  const CD0 = 0.05;
  const CD1 = 1.2;
  
  return CD0 + CD1 * Math.pow(Math.sin(absAlpha * Math.PI / 180), 2);
}

// ==================== 核心分析函数 ====================

export interface BladeAnalysisResult {
  // 输入参数
  positionAngle: number;      // 叶片在轨道上的位置角度 (度, 0-360)
  bladeAngle: number;         // 叶面角 (度, 相对于径向)
  windSpeed: number;          // 绝对风速 (m/s)
  windDirection: number;      // 绝对风向 (度, 0=东风)
  bladeVelocity: number;      // 叶片沿轨道运动速度 (m/s)
  
  // 计算结果
  radialDirection: number;    // 径向方向 (度)
  chordDirection: number;     // 弦长方向 (度)
  relativeWindSpeed: number;  // 相对风速 (m/s)
  relativeWindDirection: number; // 相对风向 (度)
  attackAngle: number;        // 攻角 (度)
  
  // 空气动力学系数
  liftCoefficient: number;
  dragCoefficient: number;
  
  // 力
  lift: {
    magnitude: number;        // 升力大小 (N)
    direction: number;        // 升力方向 (度, 垂直于相对风速)
  };
  drag: {
    magnitude: number;        // 阻力大小 (N)
    direction: number;        // 阻力方向 (度, 平行于相对风速)
  };
  totalForce: {
    magnitude: number;
    direction: number;
    x: number;
    y: number;
  };
  
  // 轨道运动相关
  tangentialForce: number;    // 切向力 (N), 正值=推动逆时针运动
  radialForce: number;        // 径向力 (N)
  torque: number;             // 扭矩 (N·m)
}

/**
 * 分析单个叶片的受力情况
 * 
 * @param positionAngle 叶片在轨道上的位置角度 (度, 0-360)
 * @param bladeAngle 叶面角 (度, 相对于径向, 正值=弦长相对于径向顺时针偏转)
 * @param windSpeed 风速 (m/s)
 * @param windDirection 风向 (度, 0=东风, 风从东向西吹)
 * @param bladeVelocity 叶片运动速度 (m/s, 沿轨道切向)
 * @param bladeArea 叶片面积 (m²)
 * @param trackRadius 轨道半径 (m)
 */
export function analyzeBlade(
  positionAngle: number,
  bladeAngle: number,
  windSpeed: number,
  windDirection: number,
  bladeVelocity: number,
  bladeArea: number,
  trackRadius: number
): BladeAnalysisResult {
  
  // ==================== 1. 计算方向 ====================
  
  // 径向方向：从圆心指向叶片支点
  const radialDirection = positionAngle;
  
  // 弦长方向：径向方向 + 叶面角
  // 弦长方向 = 叶片骨架边方向（从支点指向叶片末端）
  // bladeAngle 正值：弦长相对于径向顺时针偏转（俯视）
  const chordDirection = (radialDirection + bladeAngle + 360) % 360;
  
  // ==================== 2. 计算相对风速 ====================
  
  // 绝对风速分量
  const windVx = windSpeed * Math.cos(windDirection * Math.PI / 180);
  const windVy = windSpeed * Math.sin(windDirection * Math.PI / 180);
  
  // 叶片运动方向（切向方向，假设逆时针运动）
  const tangentDirection = (positionAngle + 90) % 360;
  const bladeVx = bladeVelocity * Math.cos(tangentDirection * Math.PI / 180);
  const bladeVy = bladeVelocity * Math.sin(tangentDirection * Math.PI / 180);
  
  // 相对风速 = 绝对风速 - 叶片速度
  const relativeVx = windVx - bladeVx;
  const relativeVy = windVy - bladeVy;
  const relativeWindSpeed = Math.sqrt(relativeVx * relativeVx + relativeVy * relativeVy);
  const relativeWindDirection = Math.atan2(relativeVy, relativeVx) * 180 / Math.PI;
  
  // ==================== 3. 计算攻角 ====================
  
  // 攻角 = 弦长方向 - 相对风向 - 180°
  // 相对风向是风吹向的方向，弦长方向是叶片指向的方向
  // 攻角为正：风从凹面（弦长垂线指向的方向）吹向叶片
  const windComingFrom = (relativeWindDirection + 180) % 360;
  let attackAngle = (chordDirection - windComingFrom + 360) % 360;
  if (attackAngle > 180) attackAngle -= 360;
  
  // ==================== 4. 计算空气动力学系数 ====================
  
  const liftCoefficient = getSailLiftCoefficient(attackAngle);
  const dragCoefficient = getSailDragCoefficient(attackAngle);
  
  // ==================== 5. 计算力的大小 ====================
  
  // 动压 q = ½ρV²
  const dynamicPressure = 0.5 * AIR_DENSITY * relativeWindSpeed * relativeWindSpeed;
  
  // 升力 L = q × S × CL
  const liftMagnitude = Math.abs(dynamicPressure * bladeArea * liftCoefficient);
  
  // 阻力 D = q × S × CD
  const dragMagnitude = dynamicPressure * bladeArea * dragCoefficient;
  
  // ==================== 6. 确定力的方向 ====================
  
  // 升力方向：垂直于相对风速方向
  // 升力方向在相对风速的左侧（逆时针旋转90°）
  // 当攻角为正时，升力指向弦长的凸面方向
  // 升力方向 = 相对风向 + 90°（或 -90°，取决于攻角符号）
  
  // 对于正攻角，升力指向相对风速的左侧（+90°）
  // 对于负攻角，升力指向相对风速的右侧（-90°）
  const liftDirectionOffset = liftCoefficient >= 0 ? 90 : -90;
  const liftDirection = (relativeWindDirection + liftDirectionOffset + 360) % 360;
  
  // 阻力方向：与相对风速方向相同
  const dragDirection = relativeWindDirection;
  
  // ==================== 7. 合力计算 ====================
  
  const liftX = liftMagnitude * Math.cos(liftDirection * Math.PI / 180);
  const liftY = liftMagnitude * Math.sin(liftDirection * Math.PI / 180);
  const dragX = dragMagnitude * Math.cos(dragDirection * Math.PI / 180);
  const dragY = dragMagnitude * Math.sin(dragDirection * Math.PI / 180);
  
  const forceX = liftX + dragX;
  const forceY = liftY + dragY;
  const forceMagnitude = Math.sqrt(forceX * forceX + forceY * forceY);
  const forceDirection = Math.atan2(forceY, forceX) * 180 / Math.PI;
  
  // ==================== 8. 切向力分解 ====================
  
  // 切向力：合力在轨道切向的投影
  // 切向方向 = positionAngle + 90°（逆时针方向）
  const tangentDir = (positionAngle + 90) % 360;
  
  const tangentialForce = 
    forceX * Math.cos(tangentDir * Math.PI / 180) +
    forceY * Math.sin(tangentDir * Math.PI / 180);
  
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
    relativeWindSpeed,
    relativeWindDirection,
    attackAngle,
    liftCoefficient,
    dragCoefficient,
    lift: {
      magnitude: liftMagnitude,
      direction: liftDirection,
    },
    drag: {
      magnitude: dragMagnitude,
      direction: dragDirection,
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
 * 目标：最大化切向力（驱动运动的力）
 */
export function findOptimalBladeAngle(
  positionAngle: number,
  windSpeed: number,
  windDirection: number,
  bladeVelocity: number,
  bladeArea: number,
  trackRadius: number,
  angleRange: { min: number; max: number } = { min: -90, max: 90 }
): { optimalAngle: number; maxTangentialForce: number; analysis: BladeAnalysisResult } {
  
  let optimalAngle = 0;
  let maxTangentialForce = -Infinity;
  let bestAnalysis: BladeAnalysisResult | null = null;
  
  // 每1度搜索一次
  for (let angle = angleRange.min; angle <= angleRange.max; angle += 1) {
    const analysis = analyzeBlade(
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
 * 分析整个轨道风机系统
 */
export function analyzeOrbitalTurbineSystem(
  bladeCount: number,
  windSpeed: number,
  windDirection: number,
  bladeArea: number,
  trackRadius: number,
  estimatedBladeVelocity: number = 0,
  useOptimalAngles: boolean = true
): {
  blades: BladeAnalysisResult[];
  optimalAngles: number[];
  totalTorque: number;
  totalTangentialForce: number;
  positiveForceCount: number;
  negativeForceCount: number;
  neutralCount: number;
} {
  const blades: BladeAnalysisResult[] = [];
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
      const optimized = findOptimalBladeAngle(
        positionAngle,
        windSpeed,
        windDirection,
        estimatedBladeVelocity,
        bladeArea,
        trackRadius
      );
      bladeAngle = optimized.optimalAngle;
    } else {
      // 使用简单的位置相关角度
      bladeAngle = calculateSimpleBladeAngle(positionAngle, windDirection);
    }
    
    optimalAngles.push(bladeAngle);
    
    const analysis = analyzeBlade(
      positionAngle,
      bladeAngle,
      windSpeed,
      windDirection,
      estimatedBladeVelocity,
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
 * 简单叶面角计算（原始算法，用于对比）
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

/**
 * 计算叶片的稳态运动速度
 * 当驱动力等于阻力时达到稳态
 */
export function calculateSteadyStateVelocity(
  bladeCount: number,
  windSpeed: number,
  windDirection: number,
  bladeArea: number,
  trackRadius: number,
  dragCoefficient: number = 0.1,
  maxIterations: number = 100
): number {
  // 使用迭代法求解稳态速度
  let velocity = 0;
  const velocityStep = 0.5; // m/s
  
  for (let i = 0; i < maxIterations; i++) {
    const result = analyzeOrbitalTurbineSystem(
      bladeCount,
      windSpeed,
      windDirection,
      bladeArea,
      trackRadius,
      velocity,
      true
    );
    
    // 阻力（与速度成正比）
    const dragForce = dragCoefficient * velocity * velocity;
    
    // 净驱动力
    const netForce = result.totalTangentialForce - dragForce;
    
    if (Math.abs(netForce) < 0.1) {
      break; // 达到稳态
    }
    
    if (netForce > 0) {
      velocity += velocityStep;
    } else {
      velocity -= velocityStep;
    }
    
    velocity = Math.max(0, velocity);
  }
  
  return velocity;
}
