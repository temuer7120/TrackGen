/**
 * 轨道式风力发电机物理数学模型 V8 - 四元数增强版
 * 
 * ==================== 四元数应用说明 ====================
 * 
 * 为什么需要四元数？
 * 1. 避免万向锁问题 - 欧拉角在特定姿态下会丢失一个旋转自由度
 * 2. 平滑插值 - SLERP 可以给出球面上两点间的最短路径
 * 3. 组合旋转 - 四元数乘法可以无损组合多个旋转
 * 
 * 在轨道风机中的应用：
 * 1. 叶片姿态表示：使用四元数表示叶片的3D朝向
 * 2. 平滑过渡：当叶片需要调整角度时，使用SLERP避免跳变
 * 3. 旋转跟踪：计算叶片绕枢轴点的旋转，使用四元数插值
 * 
 * ==================== 核心原理 ====================
 * 
 * 1. 四元数基础
 *    - 四元数 q = w + xi + yj + zk
 *    - 单位四元数 |q| = 1 表示纯旋转
 *    - 共轭 q* = w - xi - yj - zk
 *    - 逆 q⁻¹ = q* / |q|²
 * 
 * 2. 旋转表示
 *    - 绕轴 (x,y,z) 旋转 θ 度的四元数：
 *      q = cos(θ/2) + sin(θ/2)*(xi + yj + zk)
 * 
 * 3. 旋转组合
 *    - 先应用 q1，再应用 q2：q_combined = q2 * q1
 *    - 注意：四元数乘法不满足交换律！
 * 
 * 4. 球面线性插值 (SLERP)
 *    - slerp(q1, q2, t) = (q1 * sin((1-t)*θ) + q2 * sin(t*θ)) / sin(θ)
 *    - t ∈ [0, 1]，给出从 q1 到 q2 的平滑过渡
 * 
 * ==================== 叶片姿态定义 ====================
 * 
 * 轨道风机的叶片姿态由两部分组成：
 * 
 * 1. 位置旋转 (Position Rotation)
 *    - 将叶片从默认位置（指向北）旋转到当前位置角
 *    - 绕 Z 轴旋转：angle = positionAngle
 * 
 * 2. 叶片倾斜旋转 (Blade Pitch Rotation)
 *    - 绕叶片自己的轴（叶轴）旋转，调整攻角
 *    - 绕 Y 轴旋转（叶轴方向）：angle = bladeAngle
 * 
 * 总姿态 = Position_Rotation * Pitch_Rotation
 */

import { normalizeAngle180, normalizeAngle360 } from './wind-sail-physics-v5';

// ==================== 类型定义 ====================

/**
 * 四元数类型
 */
export interface Quaternion {
  w: number;
  x: number;
  y: number;
  z: number;
}

/**
 * 3D向量类型
 */
export interface Vector3 {
  x: number;
  y: number;
  z: number;
}

/**
 * 欧拉角类型（弧度）
 */
export interface EulerAngles {
  roll: number;   // 绕X轴旋转（翻滚角）
  pitch: number;  // 绕Y轴旋转（俯仰角）
  yaw: number;    // 绕Z轴旋转（偏航角）
}

/**
 * 叶片姿态信息（包含四元数）
 */
export interface BladeOrientation {
  positionAngle: number;       // 位置角（度）
  bladeAngle: number;          // 叶面角（度）
  quaternion: Quaternion;       // 四元数姿态
  chordDirection: Vector3;      // 弦线方向向量
  normalDirection: Vector3;    // 法向方向向量
  rotationMatrix: number[][];   // 旋转矩阵 [3][3]
}

/**
 * 叶片插值状态
 */
export interface BladeInterpolationState {
  fromQuaternion: Quaternion;    // 起始四元数
  toQuaternion: Quaternion;      // 目标四元数
  t: number;                   // 当前插值参数 [0, 1]
  currentQuaternion: Quaternion; // 当前四元数
  currentBladeAngle: number;   // 当前叶面角
  isComplete: boolean;         // 是否完成插值
}

// ==================== 四元数基础运算 ====================

/**
 * 创建单位四元数
 */
export function identity(): Quaternion {
  return { w: 1, x: 0, y: 0, z: 0 };
}

/**
 * 创建四元数 (w, x, y, z)
 */
export function create(w: number, x: number, y: number, z: number): Quaternion {
  return { w, x, y, z };
}

/**
 * 从轴角创建四元数
 * 绕轴 (axis.x, axis.y, axis.z) 旋转 angle 度
 */
export function fromAxisAngle(axis: Vector3, angleDegrees: number): Quaternion {
  const halfAngle = (angleDegrees * Math.PI) / 180 / 2;
  const sinHalf = Math.sin(halfAngle);
  const cosHalf = Math.cos(halfAngle);
  
  // 归一化轴
  const len = Math.sqrt(axis.x * axis.x + axis.y * axis.y + axis.z * axis.z);
  const nx = axis.x / len;
  const ny = axis.y / len;
  const nz = axis.z / len;
  
  return {
    w: cosHalf,
    x: nx * sinHalf,
    y: ny * sinHalf,
    z: nz * sinHalf,
  };
}

/**
 * 从欧拉角创建四元数（ZYX顺序，即先Roll后Pitch最后Yaw）
 */
export function fromEulerAngles(rollDeg: number, pitchDeg: number, yawDeg: number): Quaternion {
  const roll = (rollDeg * Math.PI) / 180 / 2;
  const pitch = (pitchDeg * Math.PI) / 180 / 2;
  const yaw = (yawDeg * Math.PI) / 180 / 2;
  
  const sinRoll = Math.sin(roll);
  const cosRoll = Math.cos(roll);
  const sinPitch = Math.sin(pitch);
  const cosPitch = Math.cos(pitch);
  const sinYaw = Math.sin(yaw);
  const cosYaw = Math.cos(yaw);
  
  // ZYX顺序的四元数乘法
  return {
    w: cosRoll * cosPitch * cosYaw + sinRoll * sinPitch * sinYaw,
    x: sinRoll * cosPitch * cosYaw - cosRoll * sinPitch * sinYaw,
    y: cosRoll * sinPitch * cosYaw + sinRoll * cosPitch * sinYaw,
    z: cosRoll * cosPitch * sinYaw - sinRoll * sinPitch * cosYaw,
  };
}

/**
 * 四元数乘法：q_result = q1 * q2
 * 先应用 q1，再应用 q2
 */
export function multiply(q1: Quaternion, q2: Quaternion): Quaternion {
  return {
    w: q1.w * q2.w - q1.x * q2.x - q1.y * q2.y - q1.z * q2.z,
    x: q1.w * q2.x + q1.x * q2.w + q1.y * q2.z - q1.z * q2.y,
    y: q1.w * q2.y - q1.x * q2.z + q1.y * q2.w + q1.z * q2.x,
    z: q1.w * q2.z + q1.x * q2.y - q1.y * q2.x + q1.z * q2.w,
  };
}

/**
 * 四元数共轭
 */
export function conjugate(q: Quaternion): Quaternion {
  return { w: q.w, x: -q.x, y: -q.y, z: -q.z };
}

/**
 * 四元数模长
 */
export function length(q: Quaternion): number {
  return Math.sqrt(q.w * q.w + q.x * q.x + q.y * q.y + q.z * q.z);
}

/**
 * 四元数归一化
 */
export function normalize(q: Quaternion): Quaternion {
  const len = length(q);
  if (len === 0) return identity();
  return {
    w: q.w / len,
    x: q.x / len,
    y: q.y / len,
    z: q.z / len,
  };
}

/**
 * 四元数逆
 */
export function inverse(q: Quaternion): Quaternion {
  const lenSq = q.w * q.w + q.x * q.x + q.y * q.y + q.z * q.z;
  if (lenSq === 0) return identity();
  const invLenSq = 1 / lenSq;
  return {
    w: q.w * invLenSq,
    x: -q.x * invLenSq,
    y: -q.y * invLenSq,
    z: -q.z * invLenSq,
  };
}

/**
 * 转换为旋转矩阵
 */
export function toRotationMatrix(q: Quaternion): number[][] {
  const nq = normalize(q);
  const w = nq.w, x = nq.x, y = nq.y, z = nq.z;
  
  return [
    [1 - 2*y*y - 2*z*z, 2*x*y + 2*z*w, 2*x*z - 2*y*w],
    [2*x*y - 2*z*w, 1 - 2*x*x - 2*z*z, 2*y*z + 2*x*w],
    [2*x*z + 2*y*w, 2*y*z - 2*x*w, 1 - 2*x*x - 2*y*y],
  ];
}

/**
 * 旋转向量
 * 使用四元数旋转公式：v' = q * v * q⁻¹
 */
export function rotateVector(q: Quaternion, v: Vector3): Vector3 {
  const nq = normalize(q);
  
  const qw = nq.w, qx = nq.x, qy = nq.y, qz = nq.z;
  const vx = v.x, vy = v.y, vz = v.z;
  
  // 第一步：pv = q * pv（pv 是纯四元数 (0, vx, vy, vz)）
  // 使用四元数乘法公式 (w,x,y,z) * (w',x',y',z')
  const pvqw = -qx * vx - qy * vy - qz * vz;  // w 分量
  const pvx = qw * vx + qy * vz - qz * vy;    // x 分量
  const pvy = qw * vy + qz * vx - qx * vz;    // y 分量
  const pvz = qw * vz + qx * vy - qy * vx;    // z 分量
  
  // 第二步：pv * q⁻¹ = pv * q*（因为 q 是单位四元数）
  // q* = (qw, -qx, -qy, -qz)
  return {
    x: pvx * qw - pvy * qz + pvz * qy + pvqw * qx,
    y: pvy * qw - pvz * qx + pvx * qz + pvqw * qy,
    z: pvz * qw - pvx * qy + pvy * qx + pvqw * qz,
  };
}

/**
 * 转换为欧拉角（弧度）
 */
export function toEulerAngles(q: Quaternion): EulerAngles {
  const nq = normalize(q);
  const w = nq.w, x = nq.x, y = nq.y, z = nq.z;
  
  // ZYX顺序提取欧拉角
  const roll = Math.atan2(2*(w*x + y*z), 1 - 2*(x*x + y*y));
  const pitch = Math.asin(Math.max(-1, Math.min(1, 2*(w*y - z*x))));
  const yaw = Math.atan2(2*(w*z + x*y), 1 - 2*(y*y + z*z));
  
  return {
    roll: (roll * 180) / Math.PI,
    pitch: (pitch * 180) / Math.PI,
    yaw: (yaw * 180) / Math.PI,
  };
}

/**
 * 转换为轴角
 */
export function toAxisAngle(q: Quaternion): { axis: Vector3; angle: number } {
  const nq = normalize(q);
  
  // 如果 w 接近 1，说明没有旋转
  if (Math.abs(nq.w) > 0.9999) {
    return { axis: { x: 1, y: 0, z: 0 }, angle: 0 };
  }
  
  const angle = 2 * Math.acos(Math.max(-1, Math.min(1, nq.w)));
  const sinHalf = Math.sin(angle / 2);
  
  return {
    axis: {
      x: nq.x / sinHalf,
      y: nq.y / sinHalf,
      z: nq.z / sinHalf,
    },
    angle: (angle * 180) / Math.PI,
  };
}

/**
 * 球面线性插值 (SLERP)
 * 从 q1 平滑插值到 q2，t ∈ [0, 1]
 */
export function slerp(q1: Quaternion, q2: Quaternion, t: number): Quaternion {
  // 确保我们走最短路径
  let q2_ = { ...q2 };
  let dot = q1.w * q2.w + q1.x * q2.x + q1.y * q2.y + q1.z * q2.z;
  
  if (dot < 0) {
    q2_ = { w: -q2.w, x: -q2.x, y: -q2.y, z: -q2.z };
    dot = -dot;
  }
  
  // 如果四元数非常接近，使用线性插值
  if (dot > 0.9995) {
    const result = {
      w: q1.w + t * (q2_.w - q1.w),
      x: q1.x + t * (q2_.x - q1.x),
      y: q1.y + t * (q2_.y - q1.y),
      z: q1.z + t * (q2_.z - q1.z),
    };
    return normalize(result);
  }
  
  // SLERP公式
  const theta0 = Math.acos(Math.max(-1, Math.min(1, dot)));
  const theta = theta0 * t;
  const sinTheta = Math.sin(theta);
  const sinTheta0 = Math.sin(theta0);
  
  const s0 = Math.cos(theta) - dot * sinTheta / sinTheta0;
  const s1 = sinTheta / sinTheta0;
  
  return normalize({
    w: s0 * q1.w + s1 * q2_.w,
    x: s0 * q1.x + s1 * q2_.x,
    y: s0 * q1.y + s1 * q2_.y,
    z: s0 * q1.z + s1 * q2_.z,
  });
}

// ==================== 轨道风机专用四元数计算 ====================

/**
 * 计算轨道风机的叶片四元数姿态
 * 
 * 姿态由两部分组成：
 * 1. 位置旋转：绕Z轴旋转到位置角（将叶片从北向移到当前位置）
 * 2. 叶片倾斜：绕与弦线垂直的轴旋转叶面角
 * 
 * 在XY平面内：
 * - 初始弦线方向：北 (0, -1, 0)
 * - 位置旋转后弦线：绕Z轴旋转 angle = positionAngle
 *   弦线 = (sin(pos), -cos(pos), 0)
 * 
 * @param positionAngle 位置角（度，0-360）
 * @param bladeAngle 叶面角（度，-180到180）
 * @returns 叶片姿态信息
 */
export function calculateBladeQuaternion(
  positionAngle: number,
  bladeAngle: number
): BladeOrientation {
  // 1. 位置旋转：绕Z轴旋转位置角
  // 将叶片从默认位置（指向北）旋转到当前位置
  // 初始弦线方向 = (0, -1, 0)，旋转后 = (sin(pos), -cos(pos), 0)
  const positionQuat = fromAxisAngle({ x: 0, y: 0, z: 1 }, positionAngle);
  
  // 计算位置旋转后的弦线方向
  // 这个方向就是叶轴方向
  const initialChord = { x: 0, y: -1, z: 0 };
  const chordAfterPosition = rotateVector(positionQuat, initialChord);
  
  // 2. 叶片倾斜：绕叶轴方向旋转叶面角
  // 叶轴方向就是位置旋转后的弦线方向
  // 使用与叶轴垂直的方向作为旋转轴（在XY平面内）
  // 旋转轴 = 垂直于弦线，即 (cos(pos), sin(pos), 0)
  const pitchAxis = { 
    x: Math.cos((positionAngle * Math.PI) / 180),
    y: Math.sin((positionAngle * Math.PI) / 180),
    z: 0 
  };
  const pitchQuat = fromAxisAngle(pitchAxis, bladeAngle);
  
  // 总姿态 = 位置旋转 * 叶片倾斜
  // 先应用位置旋转，再应用叶片倾斜
  const totalQuat = multiply(pitchQuat, positionQuat);
  
  // 计算弦线方向向量（叶片长轴方向）
  const chordDirection = rotateVector(totalQuat, initialChord);
  
  // 计算法向方向向量（垂直于弦线，在XY平面内）
  // 初始法向指向东 (1, 0, 0)，旋转后
  const initialNormal = { x: 1, y: 0, z: 0 };
  const normalDirection = rotateVector(totalQuat, initialNormal);
  
  // 转换为旋转矩阵
  const rotationMatrix = toRotationMatrix(totalQuat);
  
  // 计算弦线角度（度数）
  const chordAngleDeg = Math.atan2(chordDirection.y, chordDirection.x) * 180 / Math.PI;
  
  return {
    positionAngle,
    bladeAngle,
    quaternion: totalQuat,
    chordDirection,
    normalDirection,
    rotationMatrix,
  };
}

/**
 * 获取弦线方向（简化版）
 */
export function getChordDirection(q: Quaternion): Vector3 {
  const initialChord = { x: 0, y: -1, z: 0 };
  return rotateVector(q, initialChord);
}

/**
 * 获取法向方向（简化版）
 */
export function getNormalDirection(q: Quaternion): Vector3 {
  const initialNormal = { x: 1, y: 0, z: 0 };
  return rotateVector(q, initialNormal);
}

/**
 * 计算两个四元数之间的角度差
 */
export function quaternionAngleDifference(q1: Quaternion, q2: Quaternion): number {
  // 点积给出夹角的余弦值
  const dot = q1.w * q2.w + q1.x * q2.x + q1.y * q2.y + q1.z * q2.z;
  // 确保我们取最小夹角
  const absDot = Math.abs(dot);
  return (2 * Math.acos(Math.min(1, absDot)) * 180) / Math.PI;
}

// ==================== 四元数增强的叶片优化 ====================

/**
 * 带四元数平滑插值的叶片优化
 * 
 * 与传统优化相比：
 * 1. 记录目标四元数和当前四元数
 * 2. 使用SLERP进行平滑过渡
 * 3. 避免角度跳变（180°翻转问题）
 * 
 * @param currentOrientation 当前姿态
 * @param targetOrientation 目标姿态
 * @param interpolationSpeed 插值速度（0-1，越大越快）
 * @returns 插值后的姿态
 */
export function interpolateBladeOrientation(
  currentOrientation: BladeOrientation,
  targetOrientation: BladeOrientation,
  interpolationSpeed: number = 0.1
): BladeOrientation {
  // 使用SLERP在当前四元数和目标四元数之间插值
  const interpolatedQuaternion = slerp(
    currentOrientation.quaternion,
    targetOrientation.quaternion,
    interpolationSpeed
  );
  
  // 计算插值后的弦线方向和法向方向
  const chordDirection = getChordDirection(interpolatedQuaternion);
  const normalDirection = getNormalDirection(interpolatedQuaternion);
  const rotationMatrix = toRotationMatrix(interpolatedQuaternion);
  
  // 计算插值后的叶面角（从四元数提取）
  const euler = toEulerAngles(interpolatedQuaternion);
  
  return {
    positionAngle: targetOrientation.positionAngle,
    bladeAngle: euler.pitch, // pitch 对应叶面角
    quaternion: interpolatedQuaternion,
    chordDirection,
    normalDirection,
    rotationMatrix,
  };
}

/**
 * 创建叶片插值状态
 */
export function createBladeInterpolationState(
  fromOrientation: BladeOrientation,
  toOrientation: BladeOrientation
): BladeInterpolationState {
  return {
    fromQuaternion: fromOrientation.quaternion,
    toQuaternion: toOrientation.quaternion,
    t: 0,
    currentQuaternion: fromOrientation.quaternion,
    currentBladeAngle: fromOrientation.bladeAngle,
    isComplete: false,
  };
}

/**
 * 更新叶片插值状态
 * @param state 当前插值状态
 * @param deltaTime 时间增量（秒）
 * @param interpolationSpeed 插值速度（1/秒）
 * @returns 更新后的状态
 */
export function updateBladeInterpolation(
  state: BladeInterpolationState,
  deltaTime: number,
  interpolationSpeed: number = 2.0
): BladeInterpolationState {
  if (state.isComplete) {
    return state;
  }
  
  // 更新时间参数
  const newT = Math.min(1, state.t + deltaTime * interpolationSpeed);
  
  // 计算新的四元数
  const newQuaternion = slerp(state.fromQuaternion, state.toQuaternion, newT);
  
  // 计算新的叶面角
  const euler = toEulerAngles(newQuaternion);
  
  return {
    fromQuaternion: state.fromQuaternion,
    toQuaternion: state.toQuaternion,
    t: newT,
    currentQuaternion: newQuaternion,
    currentBladeAngle: euler.pitch,
    isComplete: newT >= 1,
  };
}

// ==================== 四元数增强的效率计算 ====================

/**
 * 计算使用四元数表示的叶片效率
 * 
 * 效率取决于：
 * 1. 弦线方向与最佳方向的偏差
 * 2. 法向力方向与风方向的夹角
 * 
 * @param orientation 叶片姿态
 * @param windDirection 风向（度）
 * @returns 效率值 (0-1)
 */
export function calculateOrientationEfficiency(
  orientation: BladeOrientation,
  windDirection: number
): number {
  // 计算弦线方向与风向的夹角
  const chordAngle = Math.atan2(orientation.chordDirection.y, orientation.chordDirection.x);
  const chordAngleDeg = ((chordAngle * 180) / Math.PI + 360) % 360;
  
  let angleDiff = Math.abs(chordAngleDeg - windDirection);
  if (angleDiff > 180) angleDiff = 360 - angleDiff;
  
  // 理想情况下，弦线应该垂直于风向（攻角90度效率最高）
  // 这里简化处理：夹角越小效率越高
  // 实际应用中应根据物理模型调整
  const efficiency = 1 - Math.abs(angleDiff - 90) / 90;
  
  return Math.max(0, Math.min(1, efficiency));
}

/**
 * 计算旋转稳定性指标
 * 
 * 稳定性取决于连续两次姿态变化的大小
 * @param prevOrientation 上一次姿态
 * @param currentOrientation 当前姿态
 * @returns 稳定性值 (0-1, 1表示最稳定)
 */
export function calculateStabilityMetric(
  prevOrientation: BladeOrientation | null,
  currentOrientation: BladeOrientation
): number {
  if (!prevOrientation) {
    return 1.0; // 没有历史数据，假设稳定
  }
  
  // 计算四元数角度差
  const angleDiff = quaternionAngleDifference(
    prevOrientation.quaternion,
    currentOrientation.quaternion
  );
  
  // 角度变化越小越稳定
  // 假设30度的变化是可接受的
  const stability = 1 - Math.min(1, angleDiff / 30);
  
  return Math.max(0, Math.min(1, stability));
}

// ==================== 可视化辅助函数 ====================

/**
 * 生成叶片3D顶点数据（用于Three.js等3D库）
 * 
 * @param orientation 叶片姿态
 * @param bladeLength 叶片长度
 * @param bladeWidth 叶片宽度
 * @returns 顶点数组 [x1,y1,z1, x2,y2,z2, ...]
 */
export function generateBladeVertices(
  orientation: BladeOrientation,
  bladeLength: number = 5,
  bladeWidth: number = 1.5
): number[] {
  const { chordDirection, normalDirection } = orientation;
  
  // 叶片中心点（枢轴点）
  const center = { x: 0, y: 0, z: 0 };
  
  // 叶片四个角点
  const halfLength = bladeLength / 2;
  const halfWidth = bladeWidth / 2;
  
  // 沿弦线方向和法线方向计算顶点
  const vertices = [
    // 三角形1：叶片前半部分
    center.x, center.y, center.z,
    center.x + chordDirection.x * halfLength + normalDirection.x * halfWidth,
    center.y + chordDirection.y * halfLength + normalDirection.y * halfWidth,
    center.z + chordDirection.z * halfLength + normalDirection.z * halfWidth,
    center.x + chordDirection.x * halfLength - normalDirection.x * halfWidth,
    center.y + chordDirection.y * halfLength - normalDirection.y * halfWidth,
    center.z + chordDirection.z * halfLength - normalDirection.z * halfWidth,
    
    // 三角形2：叶片后半部分
    center.x, center.y, center.z,
    center.x + chordDirection.x * halfLength - normalDirection.x * halfWidth,
    center.y + chordDirection.y * halfLength - normalDirection.y * halfWidth,
    center.z + chordDirection.z * halfLength - normalDirection.z * halfWidth,
    center.x - chordDirection.x * halfLength - normalDirection.x * halfWidth,
    center.y - chordDirection.y * halfLength - normalDirection.y * halfWidth,
    center.z - chordDirection.z * halfLength - normalDirection.z * halfWidth,
    
    // 三角形3：叶片后半部分另一半
    center.x, center.y, center.z,
    center.x - chordDirection.x * halfLength - normalDirection.x * halfWidth,
    center.y - chordDirection.y * halfLength - normalDirection.y * halfWidth,
    center.z - chordDirection.z * halfLength - normalDirection.z * halfWidth,
    center.x - chordDirection.x * halfLength + normalDirection.x * halfWidth,
    center.y - chordDirection.y * halfLength + normalDirection.y * halfWidth,
    center.z - chordDirection.z * halfLength + normalDirection.z * halfWidth,
    
    // 三角形4：叶片前半部分另一半
    center.x, center.y, center.z,
    center.x - chordDirection.x * halfLength + normalDirection.x * halfWidth,
    center.y - chordDirection.y * halfLength + normalDirection.y * halfWidth,
    center.z - chordDirection.z * halfLength + normalDirection.z * halfWidth,
    center.x + chordDirection.x * halfLength + normalDirection.x * halfWidth,
    center.y + chordDirection.y * halfLength + normalDirection.y * halfWidth,
    center.z + chordDirection.z * halfLength + normalDirection.z * halfWidth,
  ];
  
  return vertices;
}

/**
 * 获取叶片在2D画布上的投影数据
 * 
 * @param orientation 叶片姿态
 * @param centerX 中心X坐标
 * @param centerY 中心Y坐标
 * @param scale 缩放比例
 * @returns 叶片顶点坐标数组
 */
export function getBladeProjection2D(
  orientation: BladeOrientation,
  centerX: number,
  centerY: number,
  scale: number = 10
): { x1: number; y1: number; x2: number; y2: number } {
  const { chordDirection } = orientation;
  
  // 计算叶片起点和终点
  const bladeLength = 2; // 相对长度
  
  return {
    x1: centerX - chordDirection.x * bladeLength * scale,
    y1: centerY - chordDirection.y * bladeLength * scale,
    x2: centerX + chordDirection.x * bladeLength * scale,
    y2: centerY + chordDirection.y * bladeLength * scale,
  };
}

// ==================== 导出所有函数 ====================

export const quaternionUtils = {
  // 基础运算
  identity,
  create,
  fromAxisAngle,
  fromEulerAngles,
  multiply,
  conjugate,
  length,
  normalize,
  inverse,
  
  // 变换
  toRotationMatrix,
  rotateVector,
  toEulerAngles,
  toAxisAngle,
  slerp,
  
  // 轨道风机专用
  calculateBladeQuaternion,
  getChordDirection,
  getNormalDirection,
  quaternionAngleDifference,
  
  // 增强功能
  interpolateBladeOrientation,
  createBladeInterpolationState,
  updateBladeInterpolation,
  calculateOrientationEfficiency,
  calculateStabilityMetric,
  
  // 可视化
  generateBladeVertices,
  getBladeProjection2D,
};

export default quaternionUtils;
