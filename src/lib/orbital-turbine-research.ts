/**
 * 轨道式风力发电机物理模型研究文档 (V3)
 * 
 * 研究目标：建立准确的物理数学模型
 * 
 * ==================== 问题定义 ====================
 * 
 * 1. 系统几何
 * - 圆形轨道，半径 R
 * - 叶片均匀分布在轨道上，数量 N
 * - 每个叶片一端固定在轨道上（固定端/旋转轴），另一端向外延伸（叶尖）
 * - 叶片是风帆形状：一边平（骨架边），一边鼓（凸面）
 * - 凹面顺着来风方向（风帆是柔性的，可向骨架两侧凹）
 * 
 * 2. 运动描述
 * - 叶片沿轨道顺时针运动，所有叶片运动速度值相同
 * - 叶片角度可控（通过电机调整叶面角）
 * - 目标：每片叶片实现最大化风能利用
 * 
 * 3. 风条件
 * - 风速 V_w，风向固定为 0°（沿X轴正方向，向东）
 * - 由于轨道对称，不同风向只差一个旋转变换，不影响分析结论
 * 
 * ==================== 物理分析 ====================
 * 
 * 一、坐标系定义
 * 
 * 全局坐标系（俯视图）：
 * - 原点在轨道中心
 * - X轴指向东（0°）
 * - Y轴指向南（90°）
 * - 角度顺时针增加，范围：-360° ~ 360°
 * 
 * 叶片位置：
 * - positionAngle: 叶片支点（固定端）在轨道上的角度位置
 * - 支点坐标: (R * cos(positionAngle), R * sin(positionAngle))
 * 
 * 叶片方向：
 * - 径向方向: 从圆心指向支点，角度 = positionAngle
 * - 弦长方向: 叶片骨架边（平的那边）从固定端（旋转轴）指向叶尖的方向
 *   * 与X轴一致时为0°
 *   * 顺时针旋转时角度增加（0° → 360°）
 *   * 逆时针旋转时角度为负（0° → -360°）
 * - 叶面角: 弦长方向相对于径向方向的偏转角
 *   * 弦长方向 = 径向方向 + 叶面角
 *   * 即：chordAngle = positionAngle + bladeAngle
 * 
 * 二、风速定义（简化）
 * 
 * 风向固定为 0°（沿X轴正方向，向东，即风向东吹去）
 * - V_wx = V_w
 * - V_wy = 0
 * 
 * 三、叶片运动
 * 
 * 叶片沿轨道顺时针运动，速度 V_b
 * - 运动方向：轨道切线方向，指向顺时针
 * - 运动方向角 = positionAngle + 90°
 * 
 * 叶片速度分量：
 * - V_bx = V_b * cos(positionAngle + 90°) = -V_b * sin(positionAngle)
 * - V_by = V_b * sin(positionAngle + 90°) = V_b * cos(positionAngle)
 * 
 * 四、相对风速
 * 
 * 相对风速 = 绝对风速 - 叶片速度
 * - V_rx = V_wx - V_bx = V_w + V_b * sin(positionAngle)
 * - V_ry = V_wy - V_by = -V_b * cos(positionAngle)
 * - V_r = sqrt(V_rx² + V_ry²)
 * - 相对风向 θ_r = atan2(V_ry, V_rx)
 * 
 * 注：相对风向 θ_r 是风相对叶片的吹向（风的去向）
 * 
 * 五、攻角定义
 * 
 * 风的来向 θ_coming = θ_r + 180°（或 θ_r - 180°）
 * 
 * 攻角 α 的定义：
 * - 攻角是弦长方向与风的来向之间的夹角
 * - α = 风的来向 - 弦长方向
 * - α = θ_coming - chordAngle
 * - α = θ_coming - (positionAngle + bladeAngle)
 * - 攻角范围：-360° ~ 360°
 * 
 * 攻角的具体值（正攻角，风的来向相对于弦长方向顺时针偏转）：
 * ┌────────────────────────────────┬──────────────────────┬─────────────┐
 * │ 情况                           │ 风的来向 θ_coming    │ 攻角 α      │
 * ├────────────────────────────────┼──────────────────────┼─────────────┤
 * │ 风从叶尖吹向叶轴（逆平行弦长）  │ = 弦长方向           │ 0°          │
 * │ 风垂直吹向弦长右侧凹面         │ = 弦长方向 + 90°     │ +90°        │
 * │ 风从叶轴吹向叶尖（顺平行弦长）  │ = 弦长方向 + 180°    │ +180°       │
 * │ 风垂直吹向弦长右侧凹面         │ = 弦长方向 + 270°    │ +270°       │
 * └────────────────────────────────┴──────────────────────┴─────────────┘
 * 
 * 攻角的具体值（负攻角，风的来向相对于弦长方向逆时针偏转）：
 * ┌────────────────────────────────┬──────────────────────┬─────────────┐
 * │ 情况                           │ 风的来向 θ_coming    │ 攻角 α      │
 * ├────────────────────────────────┼──────────────────────┼─────────────┤
 * │ 风垂直吹向弦长左侧凹面         │ = 弦长方向 - 90°     │ -90°        │
 * │ 风从叶轴吹向叶尖（顺平行弦长）  │ = 弦长方向 - 180°    │ -180°       │
 * │ 风垂直吹向弦长左侧凹面         │ = 弦长方向 - 270°    │ -270°       │
 * └────────────────────────────────┴──────────────────────┴─────────────┘
 * 
 * 注：右侧/左侧是从固定端（叶轴）看向叶尖时的方向
 * 
 * 六、风力计算（风帆模型）
 * 
 * 法向力 F_n = ½ρV_r² * S * C_N，方向垂直于弦长
 * 
 * 法向力系数 C_N：
 * - 当风吹向凹面时，C_N > 0，法向力指向凸面
 * - 当风吹向凸面时，C_N < 0，法向力指向凹面
 * - 简化模型：C_N = C_N_max * sin(α)
 * 
 * 七、力方向确定
 * 
 * 法向力方向：垂直于弦长，指向凸面
 * - 当 sin(α) > 0 时（风吹向凹面）：法向力指向凸面
 *   * α > 0：凸面在弦长方向逆时针90°（左侧）
 *   * α < 0：凸面在弦长方向顺时针90°（右侧）
 * - 当 sin(α) < 0 时（风吹向凸面）：法向力指向凹面
 * 
 * 八、轨道切向力
 * 
 * 轨道切向方向 = positionAngle + 90°（顺时针方向）
 * 
 * 切向力 F_tangent = 法向力在轨道切向的投影
 * - F_tangent > 0：推动顺时针运动
 * - F_tangent < 0：阻碍运动
 * 
 * 扭矩 τ = F_tangent * R
 * 
 * ==================== 优化策略 ====================
 * 
 * 1. 0° < 位置角 <= 180°：
 *    搜索攻角使切向力最大
 * 
 * 2. 180° < 位置角 <= 360°：
 *    优先找切向力为0或最大正值
 *    如果都是负值，选择最大负值（最接近0）
 */

// ==================== 类型定义 ====================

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
 * 单叶片分析结果
 */
export interface BladeAnalysisResult {
  positionAngle: number;      // 位置角（度）
  bladeAngle: number;         // 叶面角（度）
  chordAngle: number;         // 弦长方向（度）
  relativeWindSpeed: number;  // 相对风速（m/s）
  relativeWindAngle: number;  // 相对风向（度，风的去向）
  windComingAngle: number;    // 风的来向（度）
  attackAngle: number;        // 攻角（度，-360°~360°）
  normalForce: {
    magnitude: number;        // 法向力大小（N）
    direction: number;        // 法向力方向（度）
  };
  tangentialForce: number;    // 轨道切向力（N），正值为推动顺时针
  torque: number;             // 扭矩（N·m）
}

/**
 * 优化结果
 */
export interface OptimizationResult {
  positionAngle: number;      // 位置角（度）
  optimalAttackAngle: number; // 最优攻角（度）
  optimalBladeAngle: number;  // 最优叶面角（度）
  optimalChordAngle: number;  // 最优弦长方向（度）
  maxTangentialForce: number; // 最大切向力（N）
  normalForceMagnitude: number; // 法向力大小（N）
  normalForceDirection: number; // 法向力方向（度）
}

// ==================== 物理常数 ====================

const AIR_DENSITY = 1.225;  // kg/m³，标准大气压下空气密度

// ==================== 核心计算函数 ====================

/**
 * 计算单叶片的物理参数
 */
export function analyzeBlade(
  positionAngle: number,
  bladeAngle: number,
  windSpeed: number,
  bladeSpeed: number,
  bladeArea: number,
  trackRadius: number,
  maxNormalForceCoeff: number = 1.5
): BladeAnalysisResult {
  // 1. 计算弦长方向
  const chordAngle = positionAngle + bladeAngle;
  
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
  let relativeWindAngle = (Math.atan2(V_ry, V_rx) * 180) / Math.PI;
  
  // 3. 计算风的来向
  const windComingAngle = normalizeAngle180(relativeWindAngle + 180);
  
  // 4. 计算攻角（范围 -360° ~ 360°）
  // α = 风的来向 - 弦长方向
  let attackAngle = windComingAngle - chordAngle;
  // 归一化到 -180° ~ 180° 以便于理解
  attackAngle = normalizeAngle180(attackAngle);
  
  // 5. 计算法向力
  // 法向力系数：C_N = C_N_max * sin(α)
  // 正攻角时风吹向凹面（右侧凹面），法向力指向凸面（左侧）
  // 负攻角时风吹向凹面（左侧凹面），法向力指向凸面（右侧）
  const attackAngleRad = (attackAngle * Math.PI) / 180;
  const C_N = maxNormalForceCoeff * Math.sin(attackAngleRad);
  
  // 法向力大小
  const normalForceMagnitude = 0.5 * AIR_DENSITY * V_r * V_r * bladeArea * Math.abs(C_N);
  
  // 法向力方向：
  // 当 sin(α) > 0 时，风吹向凹面，法向力指向凸面
  // 攻角为正时，凹面在右侧，凸面在左侧（弦长方向 - 90°）
  // 攻角为负时，凹面在左侧，凸面在右侧（弦长方向 + 90°）
  const normalForceDirection = chordAngle + (C_N >= 0 ? -90 : 90);
  
  // 6. 计算轨道切向力
  // 轨道切向方向 = positionAngle + 90°（顺时针）
  const tangentAngle = positionAngle + 90;
  const tangentAngleRad = (tangentAngle * Math.PI) / 180;
  
  // 法向力在切向的分量
  const normalForceRad = (normalForceDirection * Math.PI) / 180;
  const F_nx = normalForceMagnitude * Math.cos(normalForceRad);
  const F_ny = normalForceMagnitude * Math.sin(normalForceRad);
  
  // 切向力 = 法向力 · 切向单位向量
  const tangentialForce = F_nx * Math.cos(tangentAngleRad) + F_ny * Math.sin(tangentAngleRad);
  
  // 7. 计算扭矩
  const torque = tangentialForce * trackRadius;
  
  return {
    positionAngle,
    bladeAngle,
    chordAngle,
    relativeWindSpeed: V_r,
    relativeWindAngle,
    windComingAngle,
    attackAngle,
    normalForce: {
      magnitude: normalForceMagnitude,
      direction: normalForceDirection,
    },
    tangentialForce,
    torque,
  };
}

/**
 * 优化单个叶片的叶面角
 * 
 * @param positionAngle 位置角（度）
 * @param windSpeed 风速（m/s）
 * @param bladeSpeed 叶片运动速度（m/s）
 * @param bladeArea 叶片面积（m²）
 * @param trackRadius 轨道半径（m）
 */
export function optimizeBlade(
  positionAngle: number,
  windSpeed: number,
  bladeSpeed: number,
  bladeArea: number,
  trackRadius: number
): OptimizationResult {
  // 归一化位置角到 0° ~ 360°
  let posAngle = positionAngle % 360;
  if (posAngle < 0) posAngle += 360;
  
  // 计算相对风速和风的来向（不随叶面角变化）
  const positionAngleRad = (posAngle * Math.PI) / 180;
  const V_bx = -bladeSpeed * Math.sin(positionAngleRad);
  const V_by = bladeSpeed * Math.cos(positionAngleRad);
  const V_rx = windSpeed - V_bx;
  const V_ry = -V_by;
  const V_r = Math.sqrt(V_rx * V_rx + V_ry * V_ry);
  const relativeWindAngle = (Math.atan2(V_ry, V_rx) * 180) / Math.PI;
  const windComingAngle = normalizeAngle180(relativeWindAngle + 180);
  
  // 计算风吹向哪个象限
  // 风的来向相对于径向的方向
  const windRelativeToRadial = normalizeAngle180(windComingAngle - posAngle);
  
  // 搜索最优攻角
  // 攻角范围：-180° ~ 180°（涵盖所有可能的最优解）
  let bestAttackAngle = 0;
  let bestTangentialForce = -Infinity;
  let bestBladeAngle = 0;
  
  // 根据位置角确定优化策略
  const isInFirstHalf = posAngle > 0 && posAngle <= 180;
  
  // 搜索最优攻角（以1度为步长）
  for (let testAttackAngle = -180; testAttackAngle <= 180; testAttackAngle++) {
    // 由攻角反推叶面角
    // α = 风的来向 - 弦长方向
    // 弦长方向 = 风的来向 - α
    // 叶面角 = 弦长方向 - 位置角
    const testChordAngle = windComingAngle - testAttackAngle;
    const testBladeAngle = testChordAngle - posAngle;
    
    // 计算该攻角下的切向力
    const result = analyzeBlade(posAngle, testBladeAngle, windSpeed, bladeSpeed, bladeArea, trackRadius);
    
    if (isInFirstHalf) {
      // 第一半：找最大切向力
      if (result.tangentialForce > bestTangentialForce) {
        bestTangentialForce = result.tangentialForce;
        bestAttackAngle = testAttackAngle;
        bestBladeAngle = testBladeAngle;
      }
    } else {
      // 第二半：优先找正切向力，其次找最大负值（最接近0）
      if (result.tangentialForce >= 0) {
        // 有正切向力，找最大的
        if (bestTangentialForce < 0 || result.tangentialForce > bestTangentialForce) {
          bestTangentialForce = result.tangentialForce;
          bestAttackAngle = testAttackAngle;
          bestBladeAngle = testBladeAngle;
        }
      } else {
        // 只有负切向力，找最大负值（最接近0）
        if (bestTangentialForce < 0 && result.tangentialForce > bestTangentialForce) {
          bestTangentialForce = result.tangentialForce;
          bestAttackAngle = testAttackAngle;
          bestBladeAngle = testBladeAngle;
        }
      }
    }
  }
  
  // 计算最优结果
  const optimalChordAngle = windComingAngle - bestAttackAngle;
  const normalForceMagnitude = 0.5 * AIR_DENSITY * V_r * V_r * bladeArea * 1.5 * Math.abs(Math.sin((bestAttackAngle * Math.PI) / 180));
  const normalForceDirection = optimalChordAngle + (Math.sin((bestAttackAngle * Math.PI) / 180) >= 0 ? -90 : 90);
  
  return {
    positionAngle: posAngle,
    optimalAttackAngle: bestAttackAngle,
    optimalBladeAngle: normalizeAngle180(bestBladeAngle),
    optimalChordAngle,
    maxTangentialForce: bestTangentialForce,
    normalForceMagnitude,
    normalForceDirection,
  };
}

/**
 * 生成优化结果表格（以指定间隔）
 */
export function generateOptimizationTable(
  interval: number = 15,
  windSpeed: number = 10,
  bladeSpeed: number = 0,
  bladeArea: number = 0.06,
  trackRadius: number = 2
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
  bladeArea: number = 0.06,
  trackRadius: number = 2
): void {
  const results = generateOptimizationTable(interval, windSpeed, bladeSpeed, bladeArea, trackRadius);
  
  console.log('\n=== 轨道风机叶片优化结果表格 ===');
  console.log(`风速: ${windSpeed} m/s, 叶片速度: ${bladeSpeed} m/s, 叶片面积: ${bladeArea} m², 轨道半径: ${trackRadius} m`);
  console.log(`间隔: ${interval}°\n`);
  
  // 表头
  console.log('┌─────────┬─────────┬─────────┬─────────┬─────────┬─────────┐');
  console.log('│ 位置角  │  攻角   │ 叶面角  │ 弦长方向│ 切向力  │ 法向力  │');
  console.log('├─────────┼─────────┼─────────┼─────────┼─────────┼─────────┤');
  
  let totalTangentialForce = 0;
  
  results.forEach(r => {
    totalTangentialForce += r.maxTangentialForce;
    const posStr = r.positionAngle.toFixed(0).padStart(7);
    const attackStr = r.optimalAttackAngle.toFixed(0).padStart(7);
    const bladeStr = r.optimalBladeAngle.toFixed(0).padStart(7);
    const chordStr = r.optimalChordAngle.toFixed(0).padStart(7);
    const forceStr = r.maxTangentialForce.toFixed(2).padStart(7);
    const normalStr = r.normalForceMagnitude.toFixed(2).padStart(7);
    console.log(`│${posStr}° │${attackStr}° │${bladeStr}° │${chordStr}° │${forceStr} N │${normalStr} N │`);
  });
  
  console.log('└─────────┴─────────┴─────────┴─────────┴─────────┴─────────┘');
  console.log(`\n总切向力: ${totalTangentialForce.toFixed(2)} N`);
  console.log(`总扭矩: ${(totalTangentialForce * trackRadius).toFixed(2)} N·m`);
}

// ==================== 测试函数 ====================

/**
 * 运行验证测试
 */
export function runValidationTests(): Record<string, boolean> {
  console.log('=== 轨道风机物理模型验证测试 (V3) ===\n');
  
  const trackRadius = 2; // m
  const bladeArea = 0.06; // m²
  
  // 测试1：风速为0
  console.log('测试1：风速为0');
  const table1 = generateOptimizationTable(90, 0, 0, bladeArea, trackRadius);
  let totalForce1 = 0;
  table1.forEach(r => totalForce1 += r.maxTangentialForce);
  console.log(`  总切向力: ${totalForce1.toFixed(4)} N (应接近0)`);
  const test1Pass = Math.abs(totalForce1) < 0.01;
  console.log(`  ✓ 通过: ${test1Pass ? '是' : '否'}\n`);
  
  // 测试2：打印优化表格（15度间隔）
  printOptimizationTable(15, 10, 0, bladeArea, trackRadius);
  
  // 测试3：叶片速度影响
  console.log('\n测试3：叶片速度影响');
  const velocities = [0, 2, 5];
  velocities.forEach(v => {
    const table = generateOptimizationTable(15, 10, v, bladeArea, trackRadius);
    let totalForce = 0;
    table.forEach(r => totalForce += r.maxTangentialForce);
    const totalTorque = totalForce * trackRadius;
    console.log(`  速度 ${v} m/s: 总切向力=${totalForce.toFixed(2)} N, 总扭矩=${totalTorque.toFixed(2)} N·m`);
  });
  
  return {
    test1: test1Pass,
    test2: true,
    test3: true,
  };
}
