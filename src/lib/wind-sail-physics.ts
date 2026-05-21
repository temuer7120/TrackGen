/**
 * 轨道式风力发电机物理数学模型
 * 
 * 基于风帆空气动力学原理
 */

// ==================== 基础常量 ====================
export const AIR_DENSITY = 1.225; // kg/m³ 标准大气压下空气密度

// ==================== 风帆升力系数模型 ====================
/**
 * 风帆升力系数随攻角变化
 * 基于风帆空气动力学实验数据
 * 
 * 攻角定义：弦长方向与相对风向的夹角
 * - 正攻角：风从凹面吹向叶片
 * - 负攻角：风从凸面吹向叶片
 */
export function getSailLiftCoefficient(attackAngleDeg: number): number {
  // 攻角范围 -90° 到 +90°
  const cl_max = 1.4; // 最大升力系数
  const stall_angle = 25; // 失速角度
  
  const absAngle = Math.abs(attackAngleDeg);
  
  if (absAngle <= stall_angle) {
    // 线性区域：升力系数随攻角线性增加
    return cl_max * (attackAngleDeg / stall_angle);
  } else if (absAngle <= 45) {
    // 失速区域：升力系数下降
    const factor = 1 - ((absAngle - stall_angle) / (45 - stall_angle)) * 0.3;
    return cl_max * factor * Math.sign(attackAngleDeg);
  } else {
    // 深失速区域：类似平板阻力
    return Math.sin(attackAngleDeg * Math.PI / 180) * 1.2;
  }
}

/**
 * 风帆阻力系数随攻角变化
 */
export function getSailDragCoefficient(attackAngleDeg: number): number {
  const cd0 = 0.05; // 零攻角阻力系数
  const absAngle = Math.abs(attackAngleDeg);
  
  // 阻力随攻角增加
  return cd0 + (1.2 - cd0) * Math.pow(Math.sin(absAngle * Math.PI / 180), 2);
}

// ==================== 叶片受力分析 ====================
export interface BladePosition {
  positionAngle: number;  // 叶片在轨道上的位置角度 (0-360°)
  bladeAngle: number;     // 叶面角（相对于径向）(度)
}

export interface WindCondition {
  speed: number;          // 风速 (m/s)
  direction: number;      // 风向 (0-360°，0=东风，风从东向西吹)
}

export interface ForceAnalysis {
  // 原始参数
  positionAngle: number;
  bladeAngle: number;
  windSpeed: number;
  windDirection: number;
  
  // 计算结果
  chordDirection: number;       // 弦长方向 (度)
  attackAngle: number;          // 攻角 (度)
  liftCoefficient: number;      // 升力系数
  dragCoefficient: number;      // 阻力系数
  
  // 力的分解
  lift: {
    magnitude: number;          // 升力大小 (N)
    direction: number;          // 升力方向 (度)
  };
  drag: {
    magnitude: number;          // 阻力大小 (N)
    direction: number;          // 阻力方向 (度)
  };
  totalForce: {
    magnitude: number;          // 合力大小 (N)
    direction: number;          // 合力方向 (度)
    x: number;
    y: number;
  };
  
  // 轨道运动相关
  tangentialForce: number;      // 切向力 (N)，正值=逆时针方向
  radialForce: number;          // 径向力 (N)，正值=离心方向
  torque: number;               // 扭矩 (N·m)
  
  // 运动判断
  contributesToMotion: 'positive' | 'negative' | 'neutral';
}

/**
 * 计算单个叶片的受力分析
 * 
 * 关键定义：
 * 1. 弦长方向 = 骨架边方向（从支点指向叶片末端）
 * 2. 叶面角 = 叶面相对于径向的偏转角度
 * 3. 攻角 = 相对风向与弦长方向的夹角
 * 4. 升力方向 = 垂直于弦长，指向凸面
 */
export function analyzeBladeForce(
  position: BladePosition,
  wind: WindCondition,
  bladeLength: number,  // 叶片长度 (m)
  trackRadius: number   // 轨道半径 (m)
): ForceAnalysis {
  const { positionAngle, bladeAngle } = position;
  const { speed: windSpeed, direction: windDirection } = wind;
  
  // ==================== 1. 计算弦长方向 ====================
  // 径向方向：从圆心指向叶片支点
  const radialDirection = positionAngle;
  
  // 弦长方向：径向方向 + 叶面角
  // 叶面角正值：弦长相对于径向顺时针偏转（俯视图中）
  // 弦长方向 = 径向方向 + 叶面角
  const chordDirection = (radialDirection + bladeAngle + 360) % 360;
  
  // ==================== 2. 计算攻角 ====================
  // 相对风向：风从哪个方向吹来
  const windComingFrom = (windDirection + 180) % 360;
  
  // 攻角 = 弦长方向 - 风的来向
  // 攻角为正：风从凹面（弦长垂线指向的方向）吹向叶片
  let attackAngle = (chordDirection - windComingFrom + 360) % 360;
  if (attackAngle > 180) attackAngle -= 360;
  
  // 由于凹面朝向来风方向，当攻角为正时，风正好吹向凹面
  // 这是最佳的受力状态
  
  // ==================== 3. 计算升力和阻力系数 ====================
  const liftCoefficient = getSailLiftCoefficient(attackAngle);
  const dragCoefficient = getSailDragCoefficient(attackAngle);
  
  // ==================== 4. 计算力的大小 ====================
  // 风压力 P = ½ρv²
  const dynamicPressure = 0.5 * AIR_DENSITY * windSpeed * windSpeed;
  
  // 叶片有效面积（投影面积，考虑攻角）
  const bladeArea = bladeLength * 0.1; // 假设叶片宽度约0.1m
  const effectiveArea = bladeArea * Math.abs(Math.sin(attackAngle * Math.PI / 180));
  
  // 升力 L = P × S × C_L
  const liftMagnitude = Math.abs(dynamicPressure * bladeArea * liftCoefficient);
  
  // 阻力 D = P × S × C_D
  const dragMagnitude = dynamicPressure * effectiveArea * dragCoefficient;
  
  // ==================== 5. 确定力的方向 ====================
  // 升力方向：垂直于弦长，指向凸面
  // 凸面在弦长方向的右侧（顺时针旋转90°）
  const liftDirection = (chordDirection + 90 + 360) % 360;
  
  // 阻力方向：与风向相同
  const dragDirection = windDirection;
  
  // ==================== 6. 合力计算 ====================
  const liftX = liftMagnitude * Math.cos(liftDirection * Math.PI / 180);
  const liftY = liftMagnitude * Math.sin(liftDirection * Math.PI / 180);
  const dragX = dragMagnitude * Math.cos(dragDirection * Math.PI / 180);
  const dragY = dragMagnitude * Math.sin(dragDirection * Math.PI / 180);
  
  const forceX = liftX + dragX;
  const forceY = liftY + dragY;
  const forceMagnitude = Math.sqrt(forceX * forceX + forceY * forceY);
  const forceDirection = Math.atan2(forceY, forceX) * 180 / Math.PI;
  
  // ==================== 7. 切向力和径向力分解 ====================
  // 切向方向：轨道的切线方向（逆时针为正）
  const tangentDirection = (positionAngle + 90) % 360;
  
  // 切向力：合力在切向的投影
  const tangentialForce = 
    forceX * Math.cos(tangentDirection * Math.PI / 180) +
    forceY * Math.sin(tangentDirection * Math.PI / 180);
  
  // 径向力：合力在径向的投影
  const radialForce =
    forceX * Math.cos(radialDirection * Math.PI / 180) +
    forceY * Math.sin(radialDirection * Math.PI / 180);
  
  // ==================== 8. 扭矩计算 ====================
  const torque = tangentialForce * trackRadius;
  
  // ==================== 9. 运动贡献判断 ====================
  let contributesToMotion: 'positive' | 'negative' | 'neutral';
  if (tangentialForce > 0.5) {
    contributesToMotion = 'positive';
  } else if (tangentialForce < -0.5) {
    contributesToMotion = 'negative';
  } else {
    contributesToMotion = 'neutral';
  }
  
  return {
    positionAngle,
    bladeAngle,
    windSpeed,
    windDirection,
    chordDirection,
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
    contributesToMotion,
  };
}

/**
 * 优化叶面角 - 找到使切向力最大的角度
 */
export function optimizeBladeAngle(
  positionAngle: number,
  wind: WindCondition,
  bladeLength: number,
  trackRadius: number,
  angleRange: { min: number; max: number } = { min: -90, max: 90 }
): { optimalAngle: number; maxTangentialForce: number; analysis: ForceAnalysis } {
  let optimalAngle = 0;
  let maxTangentialForce = -Infinity;
  let bestAnalysis: ForceAnalysis | null = null;
  
  // 每1度搜索一次
  for (let angle = angleRange.min; angle <= angleRange.max; angle += 1) {
    const analysis = analyzeBladeForce(
      { positionAngle, bladeAngle: angle },
      wind,
      bladeLength,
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
export function analyzeOrbitalTurbine(
  bladeCount: number,
  wind: WindCondition,
  bladeLength: number,
  trackRadius: number,
  useOptimalAngles: boolean = true
): {
  blades: ForceAnalysis[];
  totalTorque: number;
  positiveTorqueCount: number;
  negativeTorqueCount: number;
  neutralCount: number;
  movementDirection: 'clockwise' | 'counterclockwise' | 'stationary';
  optimalAngles: number[];
} {
  const blades: ForceAnalysis[] = [];
  const optimalAngles: number[] = [];
  const angleStep = 360 / bladeCount;
  
  let totalTorque = 0;
  let positiveTorqueCount = 0;
  let negativeTorqueCount = 0;
  let neutralCount = 0;
  
  for (let i = 0; i < bladeCount; i++) {
    const positionAngle = i * angleStep;
    
    let bladeAngle: number;
    
    if (useOptimalAngles) {
      const optimized = optimizeBladeAngle(
        positionAngle,
        wind,
        bladeLength,
        trackRadius
      );
      bladeAngle = optimized.optimalAngle;
      optimalAngles.push(bladeAngle);
    } else {
      // 使用简单的位置相关角度（原始算法）
      bladeAngle = calculateSimpleBladeAngle(positionAngle, wind.direction);
      optimalAngles.push(bladeAngle);
    }
    
    const analysis = analyzeBladeForce(
      { positionAngle, bladeAngle },
      wind,
      bladeLength,
      trackRadius
    );
    
    blades.push(analysis);
    totalTorque += analysis.torque;
    
    if (analysis.contributesToMotion === 'positive') {
      positiveTorqueCount++;
    } else if (analysis.contributesToMotion === 'negative') {
      negativeTorqueCount++;
    } else {
      neutralCount++;
    }
  }
  
  let movementDirection: 'clockwise' | 'counterclockwise' | 'stationary';
  if (totalTorque > 1) {
    movementDirection = 'counterclockwise';
  } else if (totalTorque < -1) {
    movementDirection = 'clockwise';
  } else {
    movementDirection = 'stationary';
  }
  
  return {
    blades,
    totalTorque,
    positiveTorqueCount,
    negativeTorqueCount,
    neutralCount,
    movementDirection,
    optimalAngles,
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

// ==================== 辅助函数 ====================

/**
 * 角度归一化到 0-360 范围
 */
export function normalizeAngle(angle: number): number {
  return ((angle % 360) + 360) % 360;
}

/**
 * 角度归一化到 -180 到 180 范围
 */
export function normalizeAngle180(angle: number): number {
  let normalized = ((angle % 360) + 360) % 360;
  if (normalized > 180) normalized -= 360;
  return normalized;
}
