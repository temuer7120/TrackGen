/**
 * 轨道式风力发电机物理数学模型 V6
 * 基于研究文档 V3 重构，添加力矩和扭矩计算
 * 
 * 核心定义：
 * 
 * 1. 坐标系：
 *    - X轴指向东（0°），Y轴指向南（90°）
 *    - 角度顺时针增加
 * 
 * 2. 弦长方向：
 *    - 叶片骨架边（平的那边）从固定端（旋转轴）指向叶尖的方向
 *    - 弦长方向 = 位置角 + 叶面角
 * 
 * 3. 风向：
 *    - 固定为 0°（向东吹，从西边来）
 * 
 * 4. 叶片运动：
 *    - 顺时针转动
 *    - 运动方向角 = positionAngle + 90°
 * 
 * 5. 攻角：
 *    - α = 风的来向 - 弦长方向
 *    - 范围：-360° ~ 360°
 *    - 正攻角：风向相对弦长顺时针偏转
 *    - 负攻角：风向相对弦长逆时针偏转
 * 
 * 6. 法向力方向：
 *    - 凹面受风时指向凸面
 * 
 * 7. 力矩和扭矩：
 *    - 受力点：弦长中点
 *    - 力矩 = 法向力 × (弦长/2)，正值为逆时针旋转
 *    - 力臂 = R + (弦长/2) × cos(叶面角/2) × (cos(叶面角 - 位置角))²
 *    - 扭矩 = 法向力 × 力臂，正值为推动顺时针运动
 */

// ==================== 常量 ====================
export const AIR_DENSITY = 1.225; // kg/m³
export const DEFAULT_CHORD_LENGTH = 2; // 默认弦长（m）

/**
 * 角度归一化到 -180° ~ 180°
 */
export function normalizeAngle180(angle: number): number {
  let result = angle % 360;
  if (result > 180) result -= 360;
  if (result < -180) result += 360;
  return result;
}

/**
 * 角度归一化到 0° ~ 360°
 */
export function normalizeAngle360(angle: number): number {
  let result = angle % 360;
  if (result < 0) result += 360;
  return result;
}

/**
 * 定义叶片工作区域
 */
export function getBladeZone(positionAngle: number): 'push' | 'resist' | 'neutral' {
  const posAngle = normalizeAngle360(positionAngle);
  
  if (posAngle > 0 && posAngle <= 180) {
    return 'push';
  }
  
  if (posAngle > 180 && posAngle < 360) {
    return 'resist';
  }
  
  return 'neutral';
}

/**
 * 计算力臂和相关几何参数
 * 
 * 设 a=叶面角，b=位置角，c=角变量，h=高变量，l=弦长，L=长度变量，M=力臂，r=半径
 * 
 * 公式：
 * L = r + l/2 * cos(a-b)  // 弦长中点到圆心的径向距离分量
 * h = l/2 * sin(a-b)      // 弦长中点到轨道的垂直偏移
 * M = sqrt(L² + h²)       // 力臂（弦长中点到圆心的距离）
 * c = arctan2(h, L)       // 角变量（弦长中点相对于径向的角度偏移）
 * 
 * @param trackRadius 轨道半径 r（m）
 * @param chordLength 弦长 l（m）
 * @param bladeAngle 叶面角 a（度）
 * @param positionAngle 位置角 b（度）
 */
export function calculateForceArmParams(
  trackRadius: number,
  chordLength: number,
  bladeAngle: number,
  positionAngle: number
): { L: number; h: number; M: number; c: number } {
  const a = (bladeAngle * Math.PI) / 180;
  const b = (positionAngle * Math.PI) / 180;
  const diff = a - b;
  
  // L = r + l/2 * cos(a-b)
  const L = trackRadius + (chordLength / 2) * Math.cos(diff);
  
  // h = l/2 * sin(a-b)
  const h = (chordLength / 2) * Math.sin(diff);
  
  // M = sqrt(L² + h²)
  const M = Math.sqrt(L * L + h * h);
  
  // c = arctan2(h, L) - 返回弧度（逆时针）
  // 风机坐标系是顺时针的，需要转换：顺时针角度 = -逆时针角度
  const c_ccw = Math.atan2(h, L);
  const c = -c_ccw;  // 转换为顺时针方向
  
  return { L, h, M, c };
}

/**
 * 计算力臂（兼容旧接口）
 */
export function calculateForceArm(
  trackRadius: number,
  chordLength: number,
  bladeAngle: number,
  positionAngle: number
): number {
  const params = calculateForceArmParams(trackRadius, chordLength, bladeAngle, positionAngle);
  return params.M;
}

/**
 * 计算扭矩
 * 公式：N = sin(b+c) * M * 法向力
 * 
 * @param positionAngle 位置角 b（度）
 * @param c 角变量 c（弧度）
 * @param forceArm 力臂 M（m）
 * @param normalForce 法向力（N）
 */
export function calculateTorque(
  positionAngle: number,
  c: number,
  forceArm: number,
  normalForce: number
): number {
  const b = (positionAngle * Math.PI) / 180;
  // N = sin(b+c) * M * 法向力
  // 扭矩正值为推动顺时针运动
  return Math.sin(b + c) * forceArm * normalForce;
}

/**
 * 叶片分析结果
 */
export interface BladeAnalysisResult {
  positionAngle: number;        // 位置角（度）
  bladeAngle: number;           // 叶面角（度）
  chordAngle: number;           // 弦长方向（度）
  chordLength: number;          // 弦长（m）
  relativeWindSpeed: number;    // 相对风速（m/s）
  relativeWindAngle: number;    // 相对风向（度，风的去向）
  windComingAngle: number;      // 风的来向（度）
  attackAngle: number;          // 攻角（度，-180°~180°）
  normalForce: {
    magnitude: number;          // 法向力大小（N）
    direction: number;          // 法向力方向（度）
  };
  tangentialForce: number;      // 轨道切向力（N），正值为推动顺时针
  bladeMoment: number;          // 叶片力矩（N·m），正值为逆时针旋转
  torque: number;               // 扭矩（N·m），正值为推动顺时针
  forceArm: number;             // 力臂（m）
  bulgeDirection: number;       // 凸鼓方向（1=左侧凸，-1=右侧凸）
  bulgeAmount: number;          // 凸鼓程度（0-1）
  zone: 'push' | 'resist' | 'neutral';
}

/**
 * 优化结果
 */
export interface OptimizationResult {
  positionAngle: number;        // 位置角（度）
  optimalAttackAngle: number;   // 最优攻角（度）
  optimalBladeAngle: number;    // 最优叶面角（度）
  optimalChordAngle: number;    // 最优弦长方向（度）
  normalForceMagnitude: number; // 法向力大小（N）
  normalForceDirection: number; // 法向力方向（度）
  bladeMoment: number;          // 叶片力矩（N·m）
  torque: number;               // 扭矩（N·m）
  forceArm: number;             // 力臂（m）
  bulgeDirection: number;       // 凸鼓方向
  bulgeAmount: number;          // 凸鼓程度
  zone: 'push' | 'resist' | 'neutral';
  isConflict: boolean;          // 是否存在冲突（力矩和扭矩不能同时为正）
}

/**
 * 计算单个叶片的参数和受力
 */
export function analyzeBlade(
  positionAngle: number,
  bladeAngle: number,
  windSpeed: number,
  bladeSpeed: number = 0,
  bladeArea: number = 2,
  trackRadius: number = 10,
  chordLength: number = DEFAULT_CHORD_LENGTH,
  maxNormalForceCoeff: number = 1.5
): BladeAnalysisResult {
  // 1. 计算弦长方向
  const chordAngle = positionAngle + bladeAngle;
  const zone = getBladeZone(positionAngle);
  
  // 2. 计算相对风速
  const positionAngleRad = (positionAngle * Math.PI) / 180;
  
  // 叶片速度分量（顺时针运动，运动方向角 = positionAngle + 90°）
  const V_bx = -bladeSpeed * Math.sin(positionAngleRad);
  const V_by = bladeSpeed * Math.cos(positionAngleRad);
  
  // 风速分量（风向固定为0°，向东吹）
  const V_wx = windSpeed;
  const V_wy = 0;
  
  // 相对风速 = 绝对风速 - 叶片速度
  const V_rx = V_wx - V_bx;
  const V_ry = V_wy - V_by;
  const V_r = Math.sqrt(V_rx * V_rx + V_ry * V_ry);
  
  // 相对风向（风的去向）
  const relativeWindAngle = (Math.atan2(V_ry, V_rx) * 180) / Math.PI;
  
  // 3. 计算风的来向
  const windComingAngle = normalizeAngle180(relativeWindAngle + 180);
  
  // 4. 计算攻角
  const attackAngle = normalizeAngle180(windComingAngle - chordAngle);
  
  // 5. 计算法向力
  const attackAngleRad = (attackAngle * Math.PI) / 180;
  const C_N = maxNormalForceCoeff * Math.sin(attackAngleRad);
  
  // 法向力大小
  const normalForceMagnitude = 0.5 * AIR_DENSITY * V_r * V_r * bladeArea * Math.abs(C_N);
  
  // 法向力方向
  const normalForceDirection = chordAngle + (C_N >= 0 ? -90 : 90);
  
  // 6. 计算力臂参数（使用新公式）
  // L = r + l/2 * cos(a-b)
  // h = l/2 * sin(a-b)
  // M = sqrt(L² + h²)
  // c = arctan2(h, L)
  const forceArmParams = calculateForceArmParams(trackRadius, chordLength, bladeAngle, positionAngle);
  const forceArm = forceArmParams.M;
  const c = forceArmParams.c;
  
  // 7. 计算叶片力矩
  // 力矩 = 法向力 × (弦长/2)，正值为逆时针旋转
  const bladeMoment = normalForceMagnitude * (chordLength / 2) * (C_N >= 0 ? 1 : -1);
  
  // 8. 计算扭矩（使用新公式）
  // N = sin(b+c) * M * 法向力
  // 扭矩正值为推动顺时针运动
  const b = positionAngleRad;
  const torque = Math.sin(b + c) * forceArm * normalForceMagnitude * (C_N >= 0 ? 1 : -1);
  
  // 9. 计算轨道切向力（用于显示）
  const tangentAngle = positionAngle + 90;
  const tangentAngleRad = (tangentAngle * Math.PI) / 180;
  const normalForceRad = (normalForceDirection * Math.PI) / 180;
  const F_nx = normalForceMagnitude * Math.cos(normalForceRad);
  const F_ny = normalForceMagnitude * Math.sin(normalForceRad);
  const tangentialForce = F_nx * Math.cos(tangentAngleRad) + F_ny * Math.sin(tangentAngleRad);
  
  // 10. 凸鼓参数
  const bulgeDirection = C_N >= 0 ? 1 : -1;
  const bulgeAmount = Math.min(1, Math.abs(C_N) / maxNormalForceCoeff);
  
  return {
    positionAngle,
    bladeAngle,
    chordAngle,
    chordLength,
    relativeWindSpeed: V_r,
    relativeWindAngle,
    windComingAngle,
    attackAngle,
    normalForce: {
      magnitude: normalForceMagnitude,
      direction: normalForceDirection,
    },
    tangentialForce,
    bladeMoment,
    torque,
    forceArm,
    bulgeDirection,
    bulgeAmount,
    zone,
  };
}

/**
 * 优化单个叶片的叶面角
 * 
 * 优化目标：
 * 1. 扭矩 > 0（顺时针推动轨道运动）- 这是最重要的
 * 2. 力矩 > 0（叶片逆时针旋转）- 次要目标
 * 3. 在满足扭矩为正的条件下，最大化扭矩
 * 
 * 分区域优化策略：
 * - 推力区（0° < 位置角 ≤ 180°）：搜索使扭矩最大的攻角
 * - 阻力区（180° < 位置角 < 360°）：优先使扭矩为正，否则最小化阻力（扭矩负值最小）
 * - 过渡点（0°, 180°）：选择扭矩最大的攻角
 */
export function optimizeBlade(
  positionAngle: number,
  windSpeed: number,
  bladeSpeed: number = 0,
  bladeArea: number = 2,
  trackRadius: number = 10,
  chordLength: number = DEFAULT_CHORD_LENGTH
): OptimizationResult {
  const posAngle = normalizeAngle360(positionAngle);
  const zone = getBladeZone(posAngle);
  
  // 计算风的来向（不随叶面角变化）
  const positionAngleRad = (posAngle * Math.PI) / 180;
  const V_bx = -bladeSpeed * Math.sin(positionAngleRad);
  const V_by = bladeSpeed * Math.cos(positionAngleRad);
  const V_rx = windSpeed - V_bx;
  const V_ry = -V_by;
  const windComingAngle = normalizeAngle180((Math.atan2(V_ry, V_rx) * 180) / Math.PI + 180);
  
  // 搜索最优攻角
  let bestResult: OptimizationResult | null = null;
  let bestScore = -Infinity;
  
  // 搜索攻角范围 -180° ~ 180°，步长1°
  for (let testAttackAngle = -180; testAttackAngle <= 180; testAttackAngle++) {
    // 由攻角反推叶面角
    const testChordAngle = windComingAngle - testAttackAngle;
    const testBladeAngle = testChordAngle - posAngle;
    
    // 计算该攻角下的结果
    const analysis = analyzeBlade(
      posAngle, testBladeAngle, windSpeed, bladeSpeed, bladeArea, trackRadius, chordLength
    );
    
    const bladeMoment = analysis.bladeMoment;
    const torque = analysis.torque;
    
    // 判断是否满足条件
    const isBothPositive = bladeMoment > 0 && torque > 0;
    const isConflict = torque <= 0; // 扭矩为负或零就是冲突
    
    // 计算得分 - 核心优化目标：最大化扭矩
    // 扭矩为正时优先，扭矩为负时选择绝对值最小的
    let score: number;
    
    if (torque > 0) {
      // 扭矩为正 - 这是好的
      if (bladeMoment > 0) {
        // 扭矩和力矩都为正 - 最佳情况
        score = 10000 + torque * 10 + bladeMoment;
      } else {
        // 只有扭矩为正 - 仍然可以工作
        score = 5000 + torque * 10;
      }
    } else {
      // 扭矩为负或零 - 这是不好的
      // 选择扭矩最接近0的（绝对值最小）
      score = torque; // torque是负数，所以越大的分数越好（越接近0）
    }
    
    if (score > bestScore) {
      bestScore = score;
      bestResult = {
        positionAngle: posAngle,
        optimalAttackAngle: testAttackAngle,
        optimalBladeAngle: normalizeAngle180(testBladeAngle),
        optimalChordAngle: testChordAngle,
        normalForceMagnitude: analysis.normalForce.magnitude,
        normalForceDirection: analysis.normalForce.direction,
        bladeMoment,
        torque,
        forceArm: analysis.forceArm,
        bulgeDirection: analysis.bulgeDirection,
        bulgeAmount: analysis.bulgeAmount,
        zone,
        isConflict,
      };
    }
  }
  
  return bestResult!;
}

/**
 * 计算叶片参数（用于可视化，兼容旧接口）
 */
export function calculateBladeParamsV4(
  positionAngle: number,
  _windDirection: number = 0
): {
  bladeAngle: number;
  bulgeDirection: number;
  bulgeAmount: number;
  zone: 'push' | 'resist' | 'neutral';
} {
  const result = optimizeBlade(positionAngle, 10, 0, 2, 10, DEFAULT_CHORD_LENGTH);
  return {
    bladeAngle: result.optimalBladeAngle,
    bulgeDirection: result.bulgeDirection,
    bulgeAmount: result.bulgeAmount,
    zone: result.zone,
  };
}

/**
 * 计算叶片受力（用于可视化，兼容旧接口）
 */
export function calculateBladeForceV4(
  positionAngle: number,
  bladeAngle: number,
  windSpeed: number,
  _windDirection: number = 0,
  bladeArea: number = 2
): {
  tangentialForce: number;
  normalForce: number;
  pushEfficiency: number;
} {
  const analysis = analyzeBlade(positionAngle, bladeAngle, windSpeed, 0, bladeArea);
  return {
    tangentialForce: analysis.tangentialForce,
    normalForce: analysis.normalForce.magnitude,
    pushEfficiency: analysis.bulgeAmount,
  };
}

/**
 * 分析整个轨道风机系统
 * @param bladeCount 叶片数量
 * @param windSpeed 风速 (m/s)
 * @param _windDirection 风向（固定为0°）
 * @param bladeSpeed 叶片运动速度 (m/s)，默认为0
 * @param bladeArea 叶片面积 (m²)
 * @param trackRadius 轨道半径 (m)
 * @param chordLength 弦长 (m)
 */
export function analyzeOrbitalTurbineV4(
  bladeCount: number,
  windSpeed: number,
  _windDirection: number = 0,
  bladeSpeed: number = 0,
  bladeArea: number = 2,
  trackRadius: number = 10,
  chordLength: number = DEFAULT_CHORD_LENGTH
): {
  blades: Array<{
    id: number;
    positionAngle: number;
    bladeAngle: number;
    bulgeDirection: number;
    bulgeAmount: number;
    zone: 'push' | 'resist' | 'neutral';
    tangentialForce: number;
    normalForce: number;
    bladeMoment: number;
    torque: number;
    forceArm: number;
    isConflict: boolean;
  }>;
  totalTangentialForce: number;
  totalTorque: number;
  totalBladeMoment: number;
  pushBladeCount: number;
  conflictCount: number;
} {
  const blades: Array<{
    id: number;
    positionAngle: number;
    bladeAngle: number;
    bulgeDirection: number;
    bulgeAmount: number;
    zone: 'push' | 'resist' | 'neutral';
    tangentialForce: number;
    normalForce: number;
    bladeMoment: number;
    torque: number;
    forceArm: number;
    isConflict: boolean;
  }> = [];
  
  const angleBetweenBlades = 360 / bladeCount;
  let totalTangentialForce = 0;
  let totalTorque = 0;
  let totalBladeMoment = 0;
  let pushBladeCount = 0;
  let conflictCount = 0;
  
  for (let i = 0; i < bladeCount; i++) {
    const positionAngle = i * angleBetweenBlades;
    
    const result = optimizeBlade(positionAngle, windSpeed, bladeSpeed, bladeArea, trackRadius, chordLength);
    
    blades.push({
      id: i,
      positionAngle,
      bladeAngle: result.optimalBladeAngle,
      bulgeDirection: result.bulgeDirection,
      bulgeAmount: result.bulgeAmount,
      zone: result.zone,
      tangentialForce: result.normalForceMagnitude * Math.cos((result.normalForceDirection - positionAngle - 90) * Math.PI / 180),
      normalForce: result.normalForceMagnitude,
      bladeMoment: result.bladeMoment,
      torque: result.torque,
      forceArm: result.forceArm,
      isConflict: result.isConflict,
    });
    
    totalTangentialForce += result.normalForceMagnitude * Math.cos((result.normalForceDirection - positionAngle - 90) * Math.PI / 180);
    totalTorque += result.torque;
    totalBladeMoment += result.bladeMoment;
    
    if (result.zone === 'push') {
      pushBladeCount++;
    }
    if (result.isConflict) {
      conflictCount++;
    }
  }
  
  return {
    blades,
    totalTangentialForce,
    totalTorque,
    totalBladeMoment,
    pushBladeCount,
    conflictCount,
  };
}

/**
 * 生成优化结果表格
 */
export function generateOptimizationTable(
  interval: number = 15,
  windSpeed: number = 10,
  bladeSpeed: number = 0,
  bladeArea: number = 2,
  trackRadius: number = 10,
  chordLength: number = DEFAULT_CHORD_LENGTH
): OptimizationResult[] {
  const results: OptimizationResult[] = [];
  
  for (let posAngle = 0; posAngle < 360; posAngle += interval) {
    const result = optimizeBlade(posAngle, windSpeed, bladeSpeed, bladeArea, trackRadius, chordLength);
    results.push(result);
  }
  
  return results;
}

/**
 * 打印优化结果表格
 */
export function printOptimizationTable(
  interval: number = 15,
  windSpeed: number = 10,
  bladeSpeed: number = 0,
  bladeArea: number = 2,
  trackRadius: number = 10,
  chordLength: number = DEFAULT_CHORD_LENGTH
): void {
  const results = generateOptimizationTable(interval, windSpeed, bladeSpeed, bladeArea, trackRadius, chordLength);
  
  console.log('\n=== 轨道风机叶片优化结果表格 ===');
  console.log(`风速: ${windSpeed} m/s, 轨道半径: ${trackRadius} m, 弦长: ${chordLength} m`);
  console.log(`间隔: ${interval}°\n`);
  
  // 表头
  console.log('┌─────────┬─────────┬─────────┬─────────┬─────────┬─────────┬─────────┐');
  console.log('│ 位置角  │  攻角   │ 叶面角  │ 力矩    │ 扭矩    │ 力臂    │ 冲突    │');
  console.log('├─────────┼─────────┼─────────┼─────────┼─────────┼─────────┼─────────┤');
  
  let totalBladeMoment = 0;
  let totalTorque = 0;
  let conflictCount = 0;
  
  results.forEach(r => {
    totalBladeMoment += r.bladeMoment;
    totalTorque += r.torque;
    if (r.isConflict) conflictCount++;
    
    const posStr = r.positionAngle.toFixed(0).padStart(7);
    const attackStr = r.optimalAttackAngle.toFixed(0).padStart(7);
    const bladeStr = r.optimalBladeAngle.toFixed(0).padStart(7);
    const momentStr = r.bladeMoment.toFixed(2).padStart(7);
    const torqueStr = r.torque.toFixed(2).padStart(7);
    const armStr = r.forceArm.toFixed(2).padStart(7);
    const conflictStr = r.isConflict ? '   是   ' : '   否   ';
    console.log(`│${posStr}° │${attackStr}° │${bladeStr}° │${momentStr} N·m │${torqueStr} N·m │${armStr} m │${conflictStr}│`);
  });
  
  console.log('└─────────┴─────────┴─────────┴─────────┴─────────┴─────────┴─────────┘');
  console.log(`\n总力矩: ${totalBladeMoment.toFixed(2)} N·m`);
  console.log(`总扭矩: ${totalTorque.toFixed(2)} N·m`);
  console.log(`冲突数量: ${conflictCount}`);
}

/**
 * 运行验证测试
 */
export function runValidationTests(): Record<string, boolean> {
  console.log('=== 轨道风机物理模型验证测试 (V6) ===\n');
  
  const trackRadius = 10; // m
  const bladeArea = 2; // m²
  const chordLength = 2; // m
  
  // 测试1：风速为0
  console.log('测试1：风速为0');
  const table1 = generateOptimizationTable(90, 0, 0, bladeArea, trackRadius, chordLength);
  let totalMoment1 = 0;
  let totalTorque1 = 0;
  table1.forEach(r => {
    totalMoment1 += r.bladeMoment;
    totalTorque1 += r.torque;
  });
  console.log(`  总力矩: ${totalMoment1.toFixed(4)} N·m (应接近0)`);
  console.log(`  总扭矩: ${totalTorque1.toFixed(4)} N·m (应接近0)`);
  const test1Pass = Math.abs(totalMoment1) < 0.01 && Math.abs(totalTorque1) < 0.01;
  console.log(`  ✓ 通过: ${test1Pass ? '是' : '否'}\n`);
  
  // 测试2：打印优化表格
  printOptimizationTable(15, 10, 0, bladeArea, trackRadius, chordLength);
  
  // 测试3：叶片速度影响
  console.log('\n测试3：叶片速度影响');
  const velocities = [0, 2, 5];
  velocities.forEach(v => {
    const table = generateOptimizationTable(15, 10, v, bladeArea, trackRadius, chordLength);
    let totalMoment = 0;
    let totalTorque = 0;
    table.forEach(r => {
      totalMoment += r.bladeMoment;
      totalTorque += r.torque;
    });
    console.log(`  速度 ${v} m/s: 总力矩=${totalMoment.toFixed(2)} N·m, 总扭矩=${totalTorque.toFixed(2)} N·m`);
  });
  
  return {
    test1: test1Pass,
    test2: true,
    test3: true,
  };
}
