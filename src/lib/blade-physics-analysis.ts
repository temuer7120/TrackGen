/**
 * 轨道式风力发电机叶片物理分析文档
 * 
 * ==================== 思维链拆解 ====================
 * 
 * 问题：每个版本的动画都不正确，需要从根本上重新理解物理原理
 * 
 * 第一步：理解系统结构
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * 
 * 1. 轨道：圆形，半径R，是叶片支点的运动路径
 * 2. 叶片：一端固定在轨道上（支点），另一端向外延伸（叶尖）
 * 3. 叶片形状：风帆型，一边平（骨架边/弦长），一边鼓（凸面）
 * 4. 叶片数量：N个，均匀分布在轨道上
 * 
 * 几何关系：
 * - 支点位置：轨道上，位置角 positionAngle
 * - 弦长方向：从支点指向叶尖，chordAngle = positionAngle + bladeAngle
 * - 叶面角：bladeAngle，弦长方向相对于径向的偏转
 * 
 * 第二步：明确坐标系定义
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * 
 * 全局坐标系（俯视图）：
 * - 原点：轨道中心
 * - X轴：指向东（0°）
 * - Y轴：指向南（90°）
 * - 角度：顺时针增加（与标准数学坐标系相反！）
 * 
 * 重要角度定义：
 * 1. positionAngle（位置角）：支点相对于X轴的角度
 *    - 支点坐标：(R × cos(positionAngle), R × sin(positionAngle))
 * 
 * 2. bladeAngle（叶面角）：弦长方向相对于径向的偏转
 *    - 从支点看向叶尖时，顺时针偏转为正
 * 
 * 3. chordAngle（弦长方向）：弦长相对于X轴的角度
 *    - chordAngle = positionAngle + bladeAngle
 * 
 * 第三步：风的定义
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * 
 * 风向固定为0°（向东吹）：
 * - 风速矢量：(V_w, 0)
 * - 风的去向：0°（向东）
 * - 风的来向：180°（从西边来）
 * 
 * 第四步：叶片运动
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * 
 * 叶片沿轨道顺时针运动：
 * - 运动方向：轨道切线方向
 * - 运动方向角：positionAngle + 90°（顺时针切向）
 * - 叶片速度分量：
 *   V_bx = -V_b × sin(positionAngle)
 *   V_by = V_b × cos(positionAngle)
 * 
 * 第五步：相对风速
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * 
 * 相对风速 = 绝对风速 - 叶片速度：
 * - V_rx = V_w + V_b × sin(positionAngle)
 * - V_ry = -V_b × cos(positionAngle)
 * - V_r = sqrt(V_rx² + V_ry²)
 * 
 * 相对风向（风的去向）：
 * - θ_r = atan2(V_ry, V_rx)
 * 
 * 风的来向：
 * - θ_coming = θ_r + 180°
 * 
 * 第六步：攻角定义（关键！）
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * 
 * 攻角 α = 风的来向 - 弦长方向
 * 
 * 攻角的意义：
 * - α = 0°：风沿着弦长方向吹（从叶尖到支点）
 * - α = 90°：风从右侧垂直吹向弦长
 * - α = -90°：风从左侧垂直吹向弦长
 * - α = ±180°：风沿着弦长方向吹（从支点到叶尖）
 * 
 * 第七步：法向力计算
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * 
 * 法向力公式：
 * F_n = ½ × ρ × V_r² × S × C_N
 * 
 * 法向力系数：
 * C_N = C_N_max × sin(α)
 * 
 * 法向力方向：
 * - 垂直于弦长
 * - 指向凸面（凸起的那一边）
 * 
 * 凸面方向：
 * - 当 α > 0（正攻角）：风吹向凹面（右侧），凸面在左侧
 *   法向力方向 = chordAngle - 90°（弦长方向逆时针90°）
 * - 当 α < 0（负攻角）：风吹向凹面（左侧），凸面在右侧
 *   法向力方向 = chordAngle + 90°（弦长方向顺时针90°）
 * 
 * 注意：这里的"左/右"是从支点看向叶尖时的方向
 * 在顺时针坐标系中：
 * - "左"是逆时针方向
 * - "右"是顺时针方向
 * 
 * 第八步：扭矩计算（核心问题！）
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * 
 * 方法一：研究文档V3的方法（力作用在轨道上）
 * ────────────────────────────────────────
 * 假设：法向力的切向分量作用在轨道支点上
 * 扭矩 = 切向力 × 轨道半径
 * 切向力 = 法向力 × cos(法向力方向 - 切向方向)
 * 
 * 方法二：用户提供的公式（力作用在弦长中点）
 * ────────────────────────────────────────
 * 假设：法向力作用在弦长中点
 * 
 * 弦长中点位置：
 * - 相对于圆心的角度 = positionAngle + θ
 *   其中 θ 是弦长方向相对于径向的偏角
 * - 受力点到圆心的距离 M = sqrt(L² + h²)
 *   L = R + (l/2) × cos(bladeAngle)
 *   h = (l/2) × sin(bladeAngle)
 * 
 * 力矩 = 法向力 × M × sin(受力点角度 - 法向力方向)
 * 
 * 关键问题：哪种方法是正确的？
 * ────────────────────────────────────────
 * 物理上，风压作用在整个叶片表面，但为了简化，我们可以假设：
 * 1. 受力点在弦长中点（更准确）
 * 2. 或者受力点在支点（简化模型）
 * 
 * 两种方法的差异：
 * - 方法一：扭矩 = 切向力 × R
 * - 方法二：扭矩 = 法向力 × M × sin(...)
 * 
 * 如果受力点在弦长中点，那么：
 * - 法向力对圆心产生的力矩 = 法向力 × 力臂
 * - 力臂 = M × sin(角度差)
 * 
 * 让我们推导正确的公式...
 * 
 * 第九步：弦长中点的位置
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * 
 * 设弦长为 l，支点在轨道上，弦长方向为 chordAngle
 * 
 * 支点坐标（相对于圆心）：
 * (R × cos(positionAngle), R × sin(positionAngle))
 * 
 * 弦长中点坐标（相对于圆心）：
 * x = R × cos(positionAngle) + (l/2) × cos(chordAngle)
 * y = R × sin(positionAngle) + (l/2) × sin(chordAngle)
 * 
 * 弦长中点到圆心的距离：
 * M = sqrt(x² + y²)
 * 
 * 弦长中点相对于圆心的角度：
 * θ_mid = atan2(y, x)
 * 
 * 注意：atan2 返回的是逆时针角度（标准数学坐标系）
 * 在风机坐标系（顺时针）中：
 * θ_mid_cw = -atan2(y, x)
 * 
 * 第十步：力矩分析
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * 
 * 法向力作用在弦长中点，对圆心产生的力矩：
 * 
 * 力矩 = 法向力 × 力臂
 * 力臂 = M × sin(θ_mid - 法向力方向)
 * 
 * 但是！这里有一个关键问题：
 * 力矩的正方向是什么？
 * 
 * 在风机坐标系中，我们定义：
 * - 正力矩：推动顺时针运动
 * - 负力矩：阻碍顺时针运动
 * 
 * 法向力方向：
 * - 当 sin(α) > 0 时：法向力方向 = chordAngle - 90°
 * - 当 sin(α) < 0 时：法向力方向 = chordAngle + 90°
 * 
 * 扭矩 = 法向力 × M × sin(θ_mid - 法向力方向)
 * 
 * 如果 θ_mid > 法向力方向，且法向力指向"外"（远离圆心），
 * 则法向力有切向分量推动顺时针运动，扭矩为正。
 * 
 * 让我们用具体例子验证...
 */

// ==================== 验证计算 ====================

/**
 * 角度归一化到 -180° ~ 180°
 */
function normalizeAngle180(angle: number): number {
  let result = angle % 360;
  if (result > 180) result -= 360;
  if (result < -180) result += 360;
  return result;
}

/**
 * 角度归一化到 0° ~ 360°
 */
function normalizeAngle360(angle: number): number {
  let result = angle % 360;
  if (result < 0) result += 360;
  return result;
}

/**
 * 标准数学坐标系的atan2（返回逆时针角度）
 */
function atan2CCW(y: number, x: number): number {
  return Math.atan2(y, x) * 180 / Math.PI;  // 返回度
}

/**
 * 风机坐标系的atan2（返回顺时针角度）
 */
function atan2CW(y: number, x: number): number {
  return -Math.atan2(y, x) * 180 / Math.PI;  // 返回度
}

/**
 * 验证叶片在特定位置的受力和扭矩
 */
export function verifyBladeForce(
  positionAngle: number,  // 度
  bladeAngle: number,     // 度
  windSpeed: number,      // m/s
  bladeSpeed: number,     // m/s
  bladeArea: number,      // m²
  trackRadius: number,    // m
  chordLength: number     // m
): {
  // 基本信息
  positionAngle: number;
  bladeAngle: number;
  chordAngle: number;
  
  // 风信息
  windComingAngle: number;
  relativeWindSpeed: number;
  attackAngle: number;
  
  // 法向力
  normalForceMagnitude: number;
  normalForceDirection: number;
  bulgeDirection: number;  // 1=左侧凸，-1=右侧凸
  
  // 弦长中点位置
  midPointX: number;
  midPointY: number;
  midPointDistance: number;  // M
  midPointAngleCW: number;   // 顺时针角度
  
  // 扭矩计算
  tangentDirection: number;  // 轨道切向方向
  tangentialForce: number;   // 法向力在切向的投影
  torqueV3: number;          // 方法一：切向力 × R
  
  forceArm: number;          // 力臂
  torqueNew: number;         // 方法二：法向力 × 力臂
  
  // 验证
  torqueMatch: boolean;
} {
  const PI = Math.PI;
  const AIR_DENSITY = 1.225;
  const MAX_CN = 1.5;
  
  // 1. 弦长方向
  const chordAngle = positionAngle + bladeAngle;
  
  // 2. 相对风速（假设风向0°）
  const posRad = positionAngle * PI / 180;
  const V_bx = -bladeSpeed * Math.sin(posRad);
  const V_by = bladeSpeed * Math.cos(posRad);
  const V_rx = windSpeed - V_bx;
  const V_ry = -V_by;
  const relativeWindSpeed = Math.sqrt(V_rx * V_rx + V_ry * V_ry);
  
  // 3. 风的来向
  const relativeWindAngle = atan2CCW(V_ry, V_rx);  // 逆时针角度
  const windComingAngle = normalizeAngle180(relativeWindAngle + 180);
  
  // 4. 攻角
  const attackAngle = normalizeAngle180(windComingAngle - chordAngle);
  
  // 5. 法向力
  const attackRad = attackAngle * PI / 180;
  const CN = MAX_CN * Math.sin(attackRad);
  const normalForceMagnitude = 0.5 * AIR_DENSITY * relativeWindSpeed * relativeWindSpeed * bladeArea * Math.abs(CN);
  
  // 凸面方向和法向力方向
  let bulgeDirection: number;
  let normalForceDirection: number;
  
  if (CN >= 0) {
    // 正攻角：凸面在左侧（弦长方向逆时针90°）
    bulgeDirection = 1;
    normalForceDirection = chordAngle - 90;
  } else {
    // 负攻角：凸面在右侧（弦长方向顺时针90°）
    bulgeDirection = -1;
    normalForceDirection = chordAngle + 90;
  }
  
  // 6. 弦长中点位置（使用顺时针坐标系）
  const chordRad = chordAngle * PI / 180;
  const midPointX = trackRadius * Math.cos(posRad) + (chordLength / 2) * Math.cos(chordRad);
  const midPointY = trackRadius * Math.sin(posRad) + (chordLength / 2) * Math.sin(chordRad);
  const midPointDistance = Math.sqrt(midPointX * midPointX + midPointY * midPointY);
  const midPointAngleCW = atan2CW(midPointY, midPointX);  // 顺时针角度
  
  // 7. 轨道切向方向
  const tangentDirection = positionAngle + 90;  // 顺时针切向
  
  // 8. 切向力（方法一：投影到轨道切向）
  const tangentRad = tangentDirection * PI / 180;
  const normalRad = normalForceDirection * PI / 180;
  const tangentialForce = normalForceMagnitude * Math.cos(normalRad - tangentRad);
  const torqueV3 = tangentialForce * trackRadius;
  
  // 9. 方法二：使用弦长中点计算力臂
  // 力臂 = M × sin(θ_mid - 法向力方向)
  // 但需要考虑力的方向：力指向凸面，所以需要加180°
  const forceDirectionRad = normalForceDirection * PI / 180;
  const midPointAngleRad = midPointAngleCW * PI / 180;
  const angleDiff = midPointAngleRad - forceDirectionRad;
  
  // 力臂是受力点到力作用线的垂直距离
  // 力的作用线通过弦长中点，方向是法向力方向
  // 力对圆心产生的力矩 = 法向力 × 力臂
  // 力臂 = M × |sin(θ_mid - 法向力方向)|
  // 但要确定正负：力使物体顺时针转动为正
  
  // 法向力方向（指向凸面）
  // 如果法向力方向与(圆心到弦长中点)方向夹角使得力产生顺时针力矩，则为正
  
  // 更直观的方法：计算法向力的切向分量
  // 在弦长中点处，切向方向是垂直于(圆心到弦长中点)的方向
  // 切向方向角 = midPointAngleCW + 90°（顺时针切向）
  const midTangentDirection = midPointAngleCW + 90;
  const midTangentRad = midTangentDirection * PI / 180;
  
  // 法向力在弦长中点切向的分量
  const tangentialForceAtMid = normalForceMagnitude * Math.cos(normalRad - midTangentRad);
  
  // 扭矩 = 切向力 × M
  const torqueNew = tangentialForceAtMid * midPointDistance;
  
  // 10. 验证两种方法
  const torqueMatch = Math.abs(torqueV3 - torqueNew) < 0.1 * Math.max(Math.abs(torqueV3), Math.abs(torqueNew), 1);
  
  // 力臂（用于方法二）
  const forceArm = midPointDistance * Math.abs(Math.sin(angleDiff));
  
  return {
    positionAngle,
    bladeAngle,
    chordAngle,
    windComingAngle,
    relativeWindSpeed,
    attackAngle,
    normalForceMagnitude,
    normalForceDirection,
    bulgeDirection,
    midPointX,
    midPointY,
    midPointDistance,
    midPointAngleCW,
    tangentDirection,
    tangentialForce,
    torqueV3,
    forceArm,
    torqueNew,
    torqueMatch,
  };
}

/**
 * 运行完整验证
 */
export function runFullVerification(): void {
  console.log('\n========================================');
  console.log('轨道式风力发电机叶片物理分析验证');
  console.log('========================================\n');
  
  // 参数设置
  const windSpeed = 10;  // m/s
  const bladeSpeed = 0;  // m/s（静止状态）
  const bladeArea = 2;   // m²
  const trackRadius = 10; // m
  const chordLength = 2;  // m
  
  console.log('参数设置：');
  console.log(`  风速: ${windSpeed} m/s`);
  console.log(`  叶片速度: ${bladeSpeed} m/s`);
  console.log(`  叶片面积: ${bladeArea} m²`);
  console.log(`  轨道半径: ${trackRadius} m`);
  console.log(`  弦长: ${chordLength} m\n`);
  
  // 测试不同位置角
  const testPositions = [0, 45, 90, 135, 180, 225, 270, 315];
  
  console.log('┌─────────┬─────────┬─────────┬─────────┬─────────┬─────────┬─────────┬─────────┐');
  console.log('│ 位置角  │ 叶面角  │ 攻角    │ 法向力  │ 切向力  │ 扭矩V3  │ 扭矩New │ 匹配    │');
  console.log('├─────────┼─────────┼─────────┼─────────┼─────────┼─────────┼─────────┼─────────┤');
  
  // 找最优叶面角
  for (const posAngle of testPositions) {
    let bestResult = null as ReturnType<typeof verifyBladeForce> | null;
    let bestTorque = -Infinity;
    
    // 搜索最优叶面角
    for (let bladeAngle = -180; bladeAngle <= 180; bladeAngle += 1) {
      const result = verifyBladeForce(
        posAngle, bladeAngle, windSpeed, bladeSpeed,
        bladeArea, trackRadius, chordLength
      );
      
      if (result.torqueV3 > bestTorque) {
        bestTorque = result.torqueV3;
        bestResult = result;
      }
    }
    
    if (bestResult) {
      const posStr = bestResult.positionAngle.toFixed(0).padStart(7);
      const bladeStr = bestResult.bladeAngle.toFixed(0).padStart(7);
      const attackStr = bestResult.attackAngle.toFixed(0).padStart(7);
      const forceStr = bestResult.normalForceMagnitude.toFixed(1).padStart(7);
      const tangentStr = bestResult.tangentialForce.toFixed(1).padStart(7);
      const torqueV3Str = bestResult.torqueV3.toFixed(1).padStart(7);
      const torqueNewStr = bestResult.torqueNew.toFixed(1).padStart(7);
      const matchStr = bestResult.torqueMatch ? '  ✓  ' : '  ✗  ';
      console.log(`│${posStr}° │${bladeStr}° │${attackStr}° │${forceStr} N │${tangentStr} N │${torqueV3Str} │${torqueNewStr} │${matchStr}│`);
    }
  }
  
  console.log('└─────────┴─────────┴─────────┴─────────┴─────────┴─────────┴─────────┴─────────┘');
  
  // 详细分析一个典型位置
  console.log('\n--- 详细分析：位置角 = 90° ---\n');
  const detailResult = verifyBladeForce(90, 0, windSpeed, bladeSpeed, bladeArea, trackRadius, chordLength);
  
  console.log('基本信息：');
  console.log(`  弦长方向: ${detailResult.chordAngle.toFixed(1)}°`);
  console.log(`  风的来向: ${detailResult.windComingAngle.toFixed(1)}°`);
  console.log(`  攻角: ${detailResult.attackAngle.toFixed(1)}°`);
  console.log(`  凸面方向: ${detailResult.bulgeDirection > 0 ? '左侧' : '右侧'}`);
  
  console.log('\n弦长中点位置：');
  console.log(`  坐标: (${detailResult.midPointX.toFixed(2)}, ${detailResult.midPointY.toFixed(2)})`);
  console.log(`  到圆心距离: ${detailResult.midPointDistance.toFixed(2)} m`);
  console.log(`  相对圆心角度: ${detailResult.midPointAngleCW.toFixed(1)}° (顺时针)`);
  
  console.log('\n受力分析：');
  console.log(`  法向力大小: ${detailResult.normalForceMagnitude.toFixed(1)} N`);
  console.log(`  法向力方向: ${detailResult.normalForceDirection.toFixed(1)}°`);
  console.log(`  切向力: ${detailResult.tangentialForce.toFixed(1)} N`);
  console.log(`  扭矩(V3): ${detailResult.torqueV3.toFixed(1)} N·m`);
  console.log(`  扭矩(New): ${detailResult.torqueNew.toFixed(1)} N·m`);
  console.log(`  力臂: ${detailResult.forceArm.toFixed(2)} m`);
}
