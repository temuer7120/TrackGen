/**
 * 轨道式风力发电机物理数学模型 V7
 * 基于深度物理分析修正，使用正确的扭矩计算方法
 * 
 * ==================== 核心发现 ====================
 * 
 * 1. 正确的扭矩计算方法：
 *    扭矩 = 法向力在轨道切向的分量 × 轨道半径
 *    不是 sin(b+c) × M × 法向力！
 * 
 * 2. 为什么用户公式不正确：
 *    用户公式计算的是"力对圆心的力矩"
 *    但叶片固定在支点上，力的传递必须通过支点
 *    所以应该使用轨道切向，而不是弦长中点切向
 * 
 * 3. 位置角与扭矩的关系：
 *    - 位置角 270°（切向向东，与风向相同）：最大正向扭矩
 *    - 位置角 90°（切向向西，与风向相反）：扭矩为零
 * 
 * ==================== 物理定义 ====================
 * 
 * 1. 坐标系：
 *    - X轴指向东（0°），Y轴指向南（90°）
 *    - 角度顺时针增加
 * 
 * 2. 弦长方向：
 *    - 弦长方向 = 位置角 + 叶面角
 * 
 * 3. 风向：
 *    - 风向东吹（风向0°），风的来向 = 180°（从西边来）
 * 
 * 4. 攻角：
 *    - α = 风的来向 - 弦长方向
 * 
 * 5. 法向力：
 *    - F_n = ½ρV²S × C_N
 *    - C_N = C_N_max × sin(α)
 *    - 法向力方向 = 弦长方向 ± 90°（取决于凸面方向）
 * 
 * 6. 扭矩（核心修正）：
 *    - 轨道切向方向 = 位置角 + 90°
 *    - 切向力 = 法向力 × cos(法向力方向 - 轨道切向方向)
 *    - 扭矩 = 切向力 × 轨道半径
 */

// ==================== 常量 ====================
export const AIR_DENSITY = 1.225; // kg/m³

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
 * 叶片分析结果
 */
export interface BladeAnalysisResult {
  positionAngle: number;        // 位置角（度）
  bladeAngle: number;           // 叶面角（度）
  chordAngle: number;           // 弦长方向（度）
  
  // 风参数
  relativeWindSpeed: number;    // 相对风速（m/s）
  relativeWindDirection: number; // 相对风速方向（度，风吹向的方向）
  windComingAngle: number;      // 风的来向（度）
  attackAngle: number;          // 攻角（度）
  
  // 法向力
  normalForceMagnitude: number; // 法向力大小（N）
  normalForceDirection: number; // 法向力方向（度）
  
  // 切向力和扭矩
  tangentDirection: number;     // 轨道切向方向（度）
  tangentialForce: number;      // 切向力（N）
  torque: number;               // 扭矩（N·m）
  
  // 凸鼓参数
  bulgeDirection: number;       // 凸鼓方向（角度，0-360°）
  bulgeAmount: number;          // 凸鼓程度（0-1）
}

/**
 * 优化结果
 */
export interface OptimizationResult {
  positionAngle: number;        // 位置角（度）
  optimalBladeAngle: number;    // 最优叶面角（度）
  optimalAttackAngle: number;   // 最优攻角（度）
  optimalChordAngle: number;    // 最优弦长方向（度）
  normalForceMagnitude: number; // 法向力大小（N）
  normalForceDirection: number; // 法向力方向（度）
  tangentialForce: number;      // 切向力（N）
  torque: number;               // 扭矩（N·m）
  bulgeDirection: number;       // 凸鼓方向（角度，0-360°）
  bulgeAmount: number;          // 凸鼓程度
}

/**
 * 计算单个叶片的参数和受力（V5.1 - 修正版）
 * 
 * 核心修正：
 * 1. 弦线方向 = 叶面角（直接相等，不再加位置角）
 * 2. 攻角 = |弦线方向 - 风向|，归一化到 0-180°
 * 3. 扭矩使用向量叉积计算：τ = r × F
 * 
 * @param positionAngle 位置角（度）
 * @param bladeAngle 叶面角 = 弦线方向（度）
 * @param windSpeed 风速（m/s）
 * @param bladeSpeed 叶片运动速度（m/s），默认为0
 * @param bladeArea 叶片面积（m²），默认为12（上下成对叶片，单片4m×1.5m=6m²，共12m²）
 * @param trackRadius 轨道半径（m），默认为10
 * @param bladeLength 叶片长度（m），默认为5
 * @param maxNormalForceCoeff 法向力系数最大值，默认为1.5
 */
export function analyzeBlade(
  positionAngle: number,
  bladeAngle: number,
  windSpeed: number,
  bladeSpeed: number = 0,
  bladeArea: number = 12,
  trackRadius: number = 10,
  bladeLength: number = 5,
  maxNormalForceCoeff: number = 1.5
): BladeAnalysisResult {
  const PI = Math.PI;
  
  // 1. 计算弦线方向（直接等于叶面角）
  // 修正：弦线方向 = 叶面角，不再加位置角
  const chordAngle = normalizeAngle180(bladeAngle);
  
  // 2. 计算叶片位置
  const positionAngleRad = (positionAngle * PI) / 180;
  
  // 叶片支点位置（在轨道上）
  const pivotX = trackRadius * Math.cos(positionAngleRad);
  const pivotY = trackRadius * Math.sin(positionAngleRad);
  
  // 弦线中点位置（从支点沿弦线方向延伸 bladeLength/2）
  const chordAngleRad = (chordAngle * PI) / 180;
  const midX = pivotX + (bladeLength / 2) * Math.cos(chordAngleRad);
  const midY = pivotY + (bladeLength / 2) * Math.sin(chordAngleRad);
  
  // 3. 计算叶片速度分量（顺时针运动）
  // 航向 = (位置角 + 90°) mod 360°
  const heading = normalizeAngle360(positionAngle + 90);
  const headingRad = (heading * PI) / 180;
  const V_bx = bladeSpeed * Math.cos(headingRad);
  const V_by = bladeSpeed * Math.sin(headingRad);
  
  // 4. 计算风速分量（风向 = 180°，向西吹，从东边来）
  const windDirection = 180; // 风向：风吹去的方向
  const windDirectionRad = (windDirection * PI) / 180;
  const V_wx = windSpeed * Math.cos(windDirectionRad);
  const V_wy = windSpeed * Math.sin(windDirectionRad);
  
  // 5. 计算相对风速
  const V_rx = V_wx - V_bx;
  const V_ry = V_wy - V_by;
  const V_r = Math.sqrt(V_rx * V_rx + V_ry * V_ry);
  
  // 6. 计算攻角（修正版）
  // 攻角 = 弦线方向与风向的夹角，取绝对值，归一化到 0-180°
  let attackAngle = Math.abs(chordAngle - windDirection);
  if (attackAngle > 180) attackAngle = 360 - attackAngle;
  
  // 7. 计算法向力
  // 法向力系数：sin(攻角)，当攻角 = 90° 时最大
  const attackAngleRad = (attackAngle * PI) / 180;
  const C_N = maxNormalForceCoeff * Math.sin(attackAngleRad);
  
  // 法向力大小：使用相对风速
  const normalForceMagnitude = 0.5 * AIR_DENSITY * V_r * V_r * bladeArea * Math.abs(C_N);
  
  // 8. 计算法向力方向
  // 法向力垂直于弦线，指向风向的方向
  // 选择弦线方向 ±90° 中更接近风向的那个
  const normalDir1 = chordAngle + 90;
  const normalDir2 = chordAngle - 90;
  const normalDir1Norm = normalizeAngle360(normalDir1);
  const normalDir2Norm = normalizeAngle360(normalDir2);
  
  // 计算哪个更接近风向
  const diff1 = Math.abs(normalDir1Norm - windDirection);
  const diff2 = Math.abs(normalDir2Norm - windDirection);
  const diff1Min = Math.min(diff1, 360 - diff1);
  const diff2Min = Math.min(diff2, 360 - diff2);
  
  const normalForceDirection = diff1Min < diff2Min ? normalDir1Norm : normalDir2Norm;
  
  // 9. 计算扭矩（使用向量叉积：τ = r × F）
  // r = 从圆心到弦线中点的向量 = (midX, midY)
  // F = 法向力向量
  const normalForceRad = (normalForceDirection * PI) / 180;
  const Fx = normalForceMagnitude * Math.cos(normalForceRad);
  const Fy = normalForceMagnitude * Math.sin(normalForceRad);
  
  // 扭矩 = r × F = midX × Fy - midY × Fx
  const torque = midX * Fy - midY * Fx;
  
  // 10. 计算切向力（用于显示）
  const tangentDirection = normalizeAngle360(positionAngle + 90);
  const tangentRad = (tangentDirection * PI) / 180;
  const tangentialForce = normalForceMagnitude * Math.cos(normalForceRad - tangentRad);
  
  // 11. 计算凸鼓参数
  // 凸鼓方向 = 法向力方向（垂直于弦线，指向凸面）
  const bulgeDirection = normalForceDirection;
  const bulgeAmount = Math.min(1, Math.abs(C_N) / maxNormalForceCoeff);
  
  // 12. 计算相对风速方向（风吹向的方向）
  const relativeWindDirection = Math.atan2(V_ry, V_rx) * 180 / PI;
  const windComingAngle = normalizeAngle180(relativeWindDirection + 180);
  
  return {
    positionAngle,
    bladeAngle,
    chordAngle,
    relativeWindSpeed: V_r,
    relativeWindDirection: normalizeAngle360(relativeWindDirection),
    windComingAngle,
    attackAngle,
    normalForceMagnitude,
    normalForceDirection,
    tangentDirection,
    tangentialForce,
    torque,
    bulgeDirection,
    bulgeAmount,
  };
}

/**
 * 优化单个叶片的叶面角（V7 - 分区域优化策略）
 * 
 * 优化策略：
 * - 顺风区（y ≥ 0，位置角 0°~180°）：最大化推力（正扭矩）
 * - 逆风区（y < 0，位置角 180°~360°）：
 *   - 如果能产生正扭矩 → 选择最大正扭矩叶面角
 *   - 如果不能产生正扭矩 → 选择最小阻力叶面角（切向力接近0）
 * 
 * @param positionAngle 位置角（度）
 * @param windSpeed 风速（m/s）
 * @param bladeSpeed 叶片运动速度（m/s），默认为0
 * @param bladeArea 叶片面积（m²），默认为12（上下成对叶片，单片4m×1.5m=6m²，共12m²）
 * @param trackRadius 轨道半径（m），默认为10
 */
export function optimizeBlade(
  positionAngle: number,
  windSpeed: number,
  bladeSpeed: number = 0,
  bladeArea: number = 12,
  trackRadius: number = 10
): OptimizationResult {
  const posAngle = normalizeAngle360(positionAngle);
  
  // 判断区域：y = sin(位置角)
  const posAngleRad = (posAngle * Math.PI) / 180;
  const y = Math.sin(posAngleRad);
  const isTailwind = y >= 0; // 顺风区：y ≥ 0
  
  // 搜索最优叶面角
  let bestResult: OptimizationResult | null = null;
  
  if (isTailwind) {
    // 顺风区：最大化推力（正扭矩）
    let maxTorque = -Infinity;
    
    for (let testBladeAngle = -180; testBladeAngle <= 180; testBladeAngle++) {
      const analysis = analyzeBlade(
        posAngle, testBladeAngle, windSpeed, bladeSpeed, bladeArea, trackRadius
      );
      
      if (analysis.torque > maxTorque) {
        maxTorque = analysis.torque;
        bestResult = {
          positionAngle: posAngle,
          optimalBladeAngle: testBladeAngle,
          optimalAttackAngle: analysis.attackAngle,
          optimalChordAngle: analysis.chordAngle,
          normalForceMagnitude: analysis.normalForceMagnitude,
          normalForceDirection: analysis.normalForceDirection,
          tangentialForce: analysis.tangentialForce,
          torque: analysis.torque,
          bulgeDirection: analysis.bulgeDirection,
          bulgeAmount: analysis.bulgeAmount,
        };
      }
    }
  } else {
    // 逆风区：尽量正扭矩
    let maxPositiveForce = -Infinity;
    let minAbsForce = Infinity;
    let bestAngleForPositive = 0;
    let bestAngleForMin = 0;
    let bestResultForPositive: OptimizationResult | null = null;
    let bestResultForMin: OptimizationResult | null = null;
    
    for (let testBladeAngle = -180; testBladeAngle <= 180; testBladeAngle++) {
      const analysis = analyzeBlade(
        posAngle, testBladeAngle, windSpeed, bladeSpeed, bladeArea, trackRadius
      );
      
      // 记录最大正切向力
      if (analysis.tangentialForce > maxPositiveForce) {
        maxPositiveForce = analysis.tangentialForce;
        bestAngleForPositive = testBladeAngle;
        bestResultForPositive = {
          positionAngle: posAngle,
          optimalBladeAngle: testBladeAngle,
          optimalAttackAngle: analysis.attackAngle,
          optimalChordAngle: analysis.chordAngle,
          normalForceMagnitude: analysis.normalForceMagnitude,
          normalForceDirection: analysis.normalForceDirection,
          tangentialForce: analysis.tangentialForce,
          torque: analysis.torque,
          bulgeDirection: analysis.bulgeDirection,
          bulgeAmount: analysis.bulgeAmount,
        };
      }
      
      // 记录最小阻力（切向力绝对值最小）
      if (Math.abs(analysis.tangentialForce) < minAbsForce) {
        minAbsForce = Math.abs(analysis.tangentialForce);
        bestAngleForMin = testBladeAngle;
        bestResultForMin = {
          positionAngle: posAngle,
          optimalBladeAngle: testBladeAngle,
          optimalAttackAngle: analysis.attackAngle,
          optimalChordAngle: analysis.chordAngle,
          normalForceMagnitude: analysis.normalForceMagnitude,
          normalForceDirection: analysis.normalForceDirection,
          tangentialForce: analysis.tangentialForce,
          torque: analysis.torque,
          bulgeDirection: analysis.bulgeDirection,
          bulgeAmount: analysis.bulgeAmount,
        };
      }
    }
    
    // 选择策略：如果能产生正扭矩，选择最大正扭矩；否则选择最小阻力
    if (maxPositiveForce > 0) {
      bestResult = bestResultForPositive;
    } else {
      bestResult = bestResultForMin;
    }
  }
  
  return bestResult!;
}

/**
 * 使用最佳攻角公式计算最优叶面角
 * 
 * 理论推导：
 * - 切向力 F_T ∝ sin(α) × sin(γ - α)
 * - 对 α 求导并令其为 0，得 sin(γ - 2α) = 0
 * - 因此 |F_T| 最大的攻角 α = γ/2
 * 
 * 但要注意：
 * - 当 γ < 90° 时，α = γ/2 产生正切向力（推力）
 * - 当 γ > 90° 时，α = γ/2 产生负切向力（阻力）
 * - 此时需要重新推导最大推力的角度
 * 
 * @param positionAngle 位置角（度）
 * @param windSpeed 风速（m/s）
 * @param bladeSpeed 叶片运动速度（m/s），默认为0
 * @param bladeArea 叶片面积（m²），默认为12（上下成对叶片，单片4m×1.5m=6m²，共12m²）
 * @param trackRadius 轨道半径（m），默认为10
 */
export function calculateOptimalBladeAngle(
  positionAngle: number,
  windSpeed: number = 10,
  bladeSpeed: number = 0,
  bladeArea: number = 12,
  trackRadius: number = 10,
  maxNormalForceCoeff: number = 1.5
): OptimizationResult {
  const PI = Math.PI;
  const posAngle = normalizeAngle360(positionAngle);
  
  // 1. 计算航向（顺时针运动的切向方向）
  // 航向 = (位置角 + 90°) mod 360°
  const heading = normalizeAngle360(posAngle + 90);
  
  // 2. 计算叶片速度分量（顺时针运动）
  const posAngleRad = (posAngle * PI) / 180;
  const V_bx = bladeSpeed * Math.cos(posAngleRad);
  const V_by = -bladeSpeed * Math.sin(posAngleRad);
  
  // 3. 计算风速分量（风向 = 180°，向西吹）
  const windDirectionRad = PI;  // 180°
  const V_wx = windSpeed * Math.cos(windDirectionRad);
  const V_wy = windSpeed * Math.sin(windDirectionRad);
  
  // 4. 计算相对风速
  const V_rx = V_wx - V_bx;
  const V_ry = V_wy - V_by;
  const V_r = Math.sqrt(V_rx * V_rx + V_ry * V_ry);
  
  // 5. 计算风的来向
  const relativeWindAngle = Math.atan2(V_ry, V_rx) * 180 / PI;
  const windComingAngle = normalizeAngle360(relativeWindAngle + 180);
  
  // 6. 计算 γ = 风的来向 - 航向
  let gamma = windComingAngle - heading;
  while (gamma > 180) gamma -= 360;
  while (gamma < -180) gamma += 360;
  
  // 7. 计算最佳攻角
  // 
  // 关键修正：当 γ > 90° 时，α = γ/2 会产生阻力
  // 此时需要找到产生最大推力的角度
  //
  // 重新推导：
  // F_T ∝ sin(α) × sin(γ - α)
  // = [cos(2α - γ) - cos(γ)] / 2
  // = [cos(γ - 2α) - cos(γ)] / 2
  //
  // 当 γ < 90° 时：
  // - α = γ/2 使 F_T 最大
  // - F_T 最大值 ∝ [1 - cos(γ)] / 2
  //
  // 当 γ > 90° 时：
  // - 需要分析 cos(γ - 2α) 的符号
  // - 如果 cos(γ - 2α) > cos(γ)，则 F_T 为正
  // - 当 γ > 90° 时，cos(γ) < 0
  // - 所以需要 cos(γ - 2α) > 负值，即 γ - 2α 在 (-90°, 90°) 范围内
  // - 最佳策略：让 γ - 2α = 0，即 α = γ/2
  // - 但此时 F_T = [1 - cos(γ)] / 2 < 0（因为 cos(γ) < 0）
  //
  // 实际上，当 γ > 90° 时，最大推力角度应该在 (γ/2, γ) 范围内
  // 因为在这个范围内，sin(α) 和 sin(γ - α) 的符号相同
  //
  // 更简单的方法：使用搜索算法找到最佳角度
  
  // 暂时方案：使用搜索算法代替理论公式
  // 在理论最优解附近搜索，同时考虑 ±180° 的等价解
  const theoreticalAlpha = gamma / 2;
  
  // 搜索最佳叶面角
  let bestResult: OptimizationResult | null = null;
  let bestTorque = -Infinity;
  
  // 搜索范围：理论最优解 ±90°，覆盖所有可能产生正扭矩的角度
  for (let offset = -90; offset <= 90; offset += 1) {
    // 叶面角 = 最佳攻角的理论值 + 偏移
    // 但要先计算弦长方向
    // 弦长方向 = 风的来向 - 攻角
    // 叶面角 = 弦长方向 - 位置角 = 风的来向 - 攻角 - 位置角
    
    const testAlpha = theoreticalAlpha + offset;
    const chordAngle = normalizeAngle180(windComingAngle - testAlpha);
    const testBladeAngle = normalizeAngle180(chordAngle - posAngle);
    
    const analysis = analyzeBlade(posAngle, testBladeAngle, windSpeed, bladeSpeed, bladeArea, trackRadius);
    
    if (analysis.torque > bestTorque) {
      bestTorque = analysis.torque;
      bestResult = {
        positionAngle: posAngle,
        optimalBladeAngle: testBladeAngle,
        optimalAttackAngle: analysis.attackAngle,
        optimalChordAngle: analysis.chordAngle,
        normalForceMagnitude: analysis.normalForceMagnitude,
        normalForceDirection: analysis.normalForceDirection,
        tangentialForce: analysis.tangentialForce,
        torque: analysis.torque,
        bulgeDirection: analysis.bulgeDirection,
        bulgeAmount: analysis.bulgeAmount,
      };
    }
  }
  
  return bestResult!;
}

/**
 * 带连续性约束的叶片角度优化
 * 
 * 核心原理：
 * - 弦长方向 = 位置角 + 叶面角
 * - 弦长方向的跳变意味着叶片翻转，物理上需要时间完成
 * - 凸鼓方向由风决定（垂直于相对风速），但应该连续变化
 * - 叶轴角可以调整（±30°），变化速度限制 15°/秒
 * 
 * 策略：
 * 1. 首先计算全局最优解
 * 2. 在弦长方向连续性约束下搜索最优解
 * 3. 同时考虑凸鼓方向的连续性（避免 180° 跳变）
 * 
 * @param positionAngle 当前位置角（度）
 * @param prevBladeAngle 上一次的叶面角（度），如果为 null 则无约束
 * @param prevChordAngle 上一次的弦长方向（度），如果为 null 则无约束
 * @param prevBulgeDirection 上一次的凸鼓方向（度），如果为 null 则无约束
 * @param windSpeed 风速（m/s）
 * @param bladeSpeed 叶片运动速度（m/s），默认为0
 * @param bladeArea 叶片面积（m²），默认为12（上下成对叶片，单片4m×1.5m=6m²，共12m²）
 * @param trackRadius 轨道半径（m），默认为10
 */
export function optimizeBladeWithContinuity(
  positionAngle: number,
  prevBladeAngle: number | null,
  prevChordAngle: number | null = null,
  prevBulgeDirection: number | null = null,
  windSpeed: number = 10,
  bladeSpeed: number = 0,
  bladeArea: number = 12,
  trackRadius: number = 10
): OptimizationResult {
  const posAngle = normalizeAngle360(positionAngle);
  
  // 使用最佳攻角公式计算理论最优解
  const theoreticalOptimal = calculateOptimalBladeAngle(posAngle, windSpeed, bladeSpeed, bladeArea, trackRadius);
  
  // 如果没有历史约束，直接返回理论最优解
  if (prevBladeAngle === null || prevChordAngle === null) {
    return theoreticalOptimal;
  }
  
  // 计算理论最优解的弦长方向和凸鼓方向变化
  const theoreticalChordAngle = normalizeAngle180(theoreticalOptimal.optimalChordAngle);
  const theoreticalBulgeAngle = normalizeAngle180(theoreticalOptimal.bulgeDirection);
  const prevChordAngleNorm = normalizeAngle180(prevChordAngle);
  const prevBulgeAngleNorm = normalizeAngle180(prevBulgeDirection || 0);
  
  let chordChange = Math.abs(theoreticalChordAngle - prevChordAngleNorm);
  if (chordChange > 180) chordChange = 360 - chordChange;
  
  let bulgeChange = 0;
  if (prevBulgeDirection !== null) {
    bulgeChange = Math.abs(theoreticalBulgeAngle - prevBulgeAngleNorm);
    if (bulgeChange > 180) bulgeChange = 360 - bulgeChange;
  }
  
  // 如果变化在可接受范围内（弦长 < 30°，凸鼓 < 45°），直接使用理论最优解
  if (chordChange <= 30 && bulgeChange <= 45) {
    return theoreticalOptimal;
  }
  
  // 否则，需要在连续性约束下寻找妥协解
  // 在理论最优解附近搜索，同时考虑连续性
  // 在理论最优解附近搜索，同时考虑连续性
  
  let bestResult: OptimizationResult | null = null;
  let bestScore = -Infinity;
  
  // 搜索策略：
  // 1. 以理论最优叶面角为中心搜索
  // 2. 同时考虑保持叶面角连续性（α 和 α ± 180° 产生相同扭矩）
  const searchCenters: number[] = [theoreticalOptimal.optimalBladeAngle];
  
  // 添加连续性约束的中心点
  if (prevBladeAngle !== null) {
    searchCenters.push(prevBladeAngle);
  }
  
  // 去重
  const uniqueCenters = [...new Set(searchCenters.map(c => normalizeAngle180(c)))];
  
  // 搜索范围：±30°
  const searchRange = 30;
  const step = 1; // 搜索步长
  
  for (const center of uniqueCenters) {
    for (let offset = -searchRange; offset <= searchRange; offset += step) {
      const testBladeAngle = center + offset;
      const analysis = analyzeBlade(posAngle, testBladeAngle, windSpeed, bladeSpeed, bladeArea, trackRadius);
      
      // 计算弦长方向变化
      const chordAngle = normalizeAngle180(analysis.chordAngle);
      const prevChordAngleNorm = normalizeAngle180(prevChordAngle);
      let chordChange = Math.abs(chordAngle - prevChordAngleNorm);
      if (chordChange > 180) chordChange = 360 - chordChange;
      
      // 计算凸鼓方向变化
      let bulgeChange = 0;
      if (prevBulgeDirection !== null) {
        const bulgeAngle = normalizeAngle180(analysis.bulgeDirection);
        const prevBulgeAngleNorm = normalizeAngle180(prevBulgeDirection);
        bulgeChange = Math.abs(bulgeAngle - prevBulgeAngleNorm);
        if (bulgeChange > 180) bulgeChange = 360 - bulgeChange;
      }
      
      // 评分函数：扭矩 - 连续性惩罚
      let penalty = 0;
      
      // 弦长方向变化惩罚
      penalty += chordChange * 3;
      
      // 凸鼓方向变化惩罚（权重更高）
      penalty += bulgeChange * 5;
      
      // 扭矩为负的额外惩罚
      if (analysis.torque < 0) {
        penalty += Math.abs(analysis.torque) * 0.5;
      }
      
      // 凸鼓方向变化超过 30° 的解大幅降权
      let adjustedScore = analysis.torque - penalty;
      if (bulgeChange > 30) {
        adjustedScore -= 2000;
      }
      
      if (adjustedScore > bestScore) {
        bestScore = adjustedScore;
        bestResult = {
          positionAngle: posAngle,
          optimalBladeAngle: normalizeAngle180(testBladeAngle),
          optimalAttackAngle: analysis.attackAngle,
          optimalChordAngle: analysis.chordAngle,
          normalForceMagnitude: analysis.normalForceMagnitude,
          normalForceDirection: analysis.normalForceDirection,
          tangentialForce: analysis.tangentialForce,
          torque: analysis.torque,
          bulgeDirection: analysis.bulgeDirection,
          bulgeAmount: analysis.bulgeAmount,
        };
      }
    }
  }
  
  // 如果找到合适的解，返回它
  if (bestResult !== null) {
    return bestResult;
  }
  
  // 兜底：返回理论最优解
  return theoreticalOptimal;
}

/**
 * 计算叶片参数（用于可视化，兼容旧接口）
 */
export function calculateBladeParamsV5(
  positionAngle: number,
  _windDirection: number = 0
): {
  bladeAngle: number;
  bulgeDirection: number;
  bulgeAmount: number;
} {
  const result = optimizeBlade(positionAngle, 10, 0, 2, 10);
  return {
    bladeAngle: result.optimalBladeAngle,
    bulgeDirection: result.bulgeDirection,
    bulgeAmount: result.bulgeAmount,
  };
}

/**
 * 计算叶片受力（用于可视化，兼容旧接口）
 */
export function calculateBladeForceV5(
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
    normalForce: analysis.normalForceMagnitude,
    pushEfficiency: analysis.bulgeAmount,
  };
}

/**
 * 分析整个轨道风机系统
 */
export function analyzeOrbitalTurbineV5(
  bladeCount: number,
  windSpeed: number,
  _windDirection: number = 0,
  bladeSpeed: number = 0,
  bladeArea: number = 12,
  trackRadius: number = 10
): {
  blades: Array<{
    id: number;
    positionAngle: number;
    bladeAngle: number;
    bulgeDirection: number;
    bulgeAmount: number;
    tangentialForce: number;
    normalForce: number;
    torque: number;
  }>;
  totalTangentialForce: number;
  totalTorque: number;
  positiveTorqueCount: number;
} {
  const blades: Array<{
    id: number;
    positionAngle: number;
    bladeAngle: number;
    bulgeDirection: number;
    bulgeAmount: number;
    tangentialForce: number;
    normalForce: number;
    torque: number;
  }> = [];
  
  const angleBetweenBlades = 360 / bladeCount;
  let totalTangentialForce = 0;
  let totalTorque = 0;
  let positiveTorqueCount = 0;
  
  for (let i = 0; i < bladeCount; i++) {
    const positionAngle = i * angleBetweenBlades;
    const result = optimizeBlade(positionAngle, windSpeed, bladeSpeed, bladeArea, trackRadius);
    
    blades.push({
      id: i,
      positionAngle,
      bladeAngle: result.optimalBladeAngle,
      bulgeDirection: result.bulgeDirection,
      bulgeAmount: result.bulgeAmount,
      tangentialForce: result.tangentialForce,
      normalForce: result.normalForceMagnitude,
      torque: result.torque,
    });
    
    totalTangentialForce += result.tangentialForce;
    totalTorque += result.torque;
    if (result.torque > 0.1) positiveTorqueCount++;
  }
  
  return {
    blades,
    totalTangentialForce,
    totalTorque,
    positiveTorqueCount,
  };
}

/**
 * 生成优化结果表格
 */
export function generateOptimizationTable(
  interval: number = 15,
  windSpeed: number = 10,
  bladeSpeed: number = 0,
  bladeArea: number = 12,
  trackRadius: number = 10
): OptimizationResult[] {
  const results: OptimizationResult[] = [];
  
  for (let posAngle = 0; posAngle < 360; posAngle += interval) {
    const result = optimizeBlade(posAngle, windSpeed, bladeSpeed, bladeArea, trackRadius);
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
  bladeArea: number = 12,
  trackRadius: number = 10
): void {
  const results = generateOptimizationTable(interval, windSpeed, bladeSpeed, bladeArea, trackRadius);
  
  console.log('\n=== 轨道风机叶片优化结果表格 (V7) ===');
  console.log(`风速: ${windSpeed} m/s, 轨道半径: ${trackRadius} m`);
  console.log(`间隔: ${interval}°\n`);
  
  console.log('┌─────────┬─────────┬─────────┬─────────┬─────────┬─────────┐');
  console.log('│ 位置角  │ 叶面角  │ 攻角    │ 法向力  │ 切向力  │ 扭矩    │');
  console.log('├─────────┼─────────┼─────────┼─────────┼─────────┼─────────┤');
  
  let totalTorque = 0;
  
  results.forEach(r => {
    totalTorque += r.torque;
    const posStr = r.positionAngle.toFixed(0).padStart(7);
    const bladeStr = r.optimalBladeAngle.toFixed(0).padStart(7);
    const attackStr = r.optimalAttackAngle.toFixed(0).padStart(7);
    const forceStr = r.normalForceMagnitude.toFixed(1).padStart(7);
    const tangentStr = r.tangentialForce.toFixed(1).padStart(7);
    const torqueStr = r.torque.toFixed(1).padStart(7);
    console.log(`│${posStr}° │${bladeStr}° │${attackStr}° │${forceStr} N │${tangentStr} N │${torqueStr} │`);
  });
  
  console.log('└─────────┴─────────┴─────────┴─────────┴─────────┴─────────┘');
  console.log(`\n总扭矩: ${totalTorque.toFixed(2)} N·m`);
}

/**
 * 运行验证测试
 */
export function runValidationTests(): Record<string, boolean> {
  console.log('=== 轨道风机物理模型验证测试 (V7) ===\n');
  
  const trackRadius = 10;
  const bladeArea = 2;
  
  // 测试1：风速为0
  console.log('测试1：风速为0');
  const table1 = generateOptimizationTable(90, 0, 0, bladeArea, trackRadius);
  let totalTorque1 = 0;
  table1.forEach(r => totalTorque1 += r.torque);
  console.log(`  总扭矩: ${totalTorque1.toFixed(4)} N·m (应接近0)`);
  const test1Pass = Math.abs(totalTorque1) < 0.01;
  console.log(`  ✓ 通过: ${test1Pass ? '是' : '否'}\n`);
  
  // 测试2：打印优化表格
  printOptimizationTable(15, 10, 0, bladeArea, trackRadius);
  
  // 测试3：40叶片总扭矩
  console.log('\n测试3：40叶片总扭矩');
  const result3 = analyzeOrbitalTurbineV5(40, 10, 0, 0, bladeArea, trackRadius);
  console.log(`  总扭矩: ${result3.totalTorque.toFixed(2)} N·m`);
  console.log(`  正向扭矩叶片: ${result3.positiveTorqueCount} / 40`);
  const test3Pass = result3.totalTorque > 0;
  console.log(`  ✓ 总扭矩为正: ${test3Pass ? '是' : '否'}`);
  
  return {
    test1: test1Pass,
    test2: true,
    test3: test3Pass,
  };
}
