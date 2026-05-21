/**
 * 发电机动态控制系统
 * 
 * 设计参数：
 * - 支柱数量：7个（均匀分布，间隔约9米，接近质数防共振）
 * - 每支柱发电机：2台
 * - 总发电机数：14台
 * - 单机额定功率：5kW
 * - 总装机功率：70kW
 * 
 * 启动逻辑：
 * - 启动风速：系统功率 > 单机额定功率 × 3 = 15kW
 * - 先接入1台发电机
 * - 功率每增加5kW，增加1台对称位置的发电机
 * - 直到全部14台启动
 * - 风速下降时反向关闭
 */

// ==================== 常量定义 ====================

/** 单台发电机额定功率 (W) */
export const GENERATOR_RATED_POWER = 5000; // 5kW

/** 支柱数量 */
export const PILLAR_COUNT = 7;

/** 每支柱发电机数量 */
export const GENERATORS_PER_PILLAR = 2;

/** 总发电机数量 */
export const TOTAL_GENERATOR_COUNT = PILLAR_COUNT * GENERATORS_PER_PILLAR; // 14台

/** 系统总装机功率 (W) */
export const SYSTEM_TOTAL_POWER = TOTAL_GENERATOR_COUNT * GENERATOR_RATED_POWER; // 70kW

/** 轨道半径 (m) - 用于计算支柱位置 */
export const TRACK_RADIUS = 10;

/** 支柱间隔角度（度）*/
export const PILLAR_ANGLE_INTERVAL = 360 / PILLAR_COUNT; // 约51.43°

/** 支柱间隔距离 (m) */
export const PILLAR_SPACING = (2 * Math.PI * TRACK_RADIUS) / PILLAR_COUNT; // 约8.97m

/** 启动风速阈值系数：系统功率 > 单机额定功率 × 此系数 */
export const STARTUP_POWER_MULTIPLIER = 3;

/** 最小启动功率阈值 (W) */
export const MIN_STARTUP_POWER = GENERATOR_RATED_POWER * STARTUP_POWER_MULTIPLIER; // 15kW

// ==================== 类型定义 ====================

/**
 * 支柱信息
 */
export interface Pillar {
  id: number;                    // 支柱编号 (0-6)
  positionAngle: number;         // 位置角（度）
  x: number;                     // X坐标
  y: number;                     // Y坐标
  generators: GeneratorInfo[];   // 支柱上的发电机
}

/**
 * 发电机信息
 */
export interface GeneratorInfo {
  id: number;                    // 发电机全局编号 (0-13)
  pillarId: number;              // 所属支柱编号
  pillarSlot: number;            // 支柱上的槽位 (0 或 1)
  isActive: boolean;             // 是否工作
  startupOrder: number;          // 启动顺序 (1-14)
  symmetricPartner: number;      // 对称伙伴发电机ID
}

/**
 * 系统状态
 */
export interface GeneratorSystemState {
  pillars: Pillar[];
  generators: GeneratorInfo[];
  activeCount: number;           // 当前工作的发电机数量
  systemPower: number;           // 系统当前功率 (W)
  startupWindSpeed: number;      // 启动风速 (m/s)
}

// ==================== 初始化函数 ====================

/**
 * 生成支柱位置（均匀分布）
 * 支柱位置角：0°, 51.43°, 102.86°, 154.29°, 205.71°, 257.14°, 308.57°
 */
function generatePillars(): Pillar[] {
  const pillars: Pillar[] = [];
  
  for (let i = 0; i < PILLAR_COUNT; i++) {
    const positionAngle = i * PILLAR_ANGLE_INTERVAL;
    const rad = (positionAngle * Math.PI) / 180;
    
    pillars.push({
      id: i,
      positionAngle,
      x: TRACK_RADIUS * Math.cos(rad),
      y: TRACK_RADIUS * Math.sin(rad),
      generators: [],
    });
  }
  
  return pillars;
}

/**
 * 计算对称伙伴发电机ID
 * 对称关系：发电机 i 的对称伙伴是 (i + 7) % 14
 * 例如：0 ↔ 7, 1 ↔ 8, 2 ↔ 9, ... 6 ↔ 13
 */
function getSymmetricPartner(generatorId: number): number {
  return (generatorId + PILLAR_COUNT) % TOTAL_GENERATOR_COUNT;
}

/**
 * 生成发电机启动顺序
 * 
 * 启动策略：以圆心对称成对启动
 * - 第1对：支柱0槽位0 和 支柱3槽位0（对称）
 * - 第2对：支柱0槽位1 和 支柱3槽位1
 * - 第3对：支柱1槽位0 和 支柱4槽位0
 * - ...以此类推
 * 
 * 启动顺序：
 * 1. 支柱0-槽位0 (ID=0)
 * 2. 支柱3-槽位0 (ID=6) - 与0对称
 * 3. 支柱0-槽位1 (ID=7)
 * 4. 支柱3-槽位1 (ID=13) - 与7对称
 * 5. 支柱1-槽位0 (ID=1)
 * 6. 支柱4-槽位0 (ID=5) - 与1对称
 * ...
 */
function generateStartupOrder(): GeneratorInfo[] {
  const generators: GeneratorInfo[] = [];
  
  // 首先创建所有发电机
  for (let pillarId = 0; pillarId < PILLAR_COUNT; pillarId++) {
    for (let slot = 0; slot < GENERATORS_PER_PILLAR; slot++) {
      const generatorId = pillarId * GENERATORS_PER_PILLAR + slot;
      generators.push({
        id: generatorId,
        pillarId,
        pillarSlot: slot,
        isActive: false,
        startupOrder: 0,
        symmetricPartner: getSymmetricPartner(generatorId),
      });
    }
  }
  
  // 计算启动顺序
  // 策略：从支柱0开始，依次启动对称的支柱
  // 支柱配对：(0, 3), (1, 4), (2, 5), (3, 6) - 注意对称关系
  // 对称支柱：i 和 (i + 3) % 7（因为7个支柱，对称支柱间隔3个位置）
  
  let startupOrder = 1;
  const usedPillars = new Set<number>();
  
  // 按支柱对启动
  for (let basePillar = 0; basePillar < PILLAR_COUNT; basePillar++) {
    if (usedPillars.has(basePillar)) continue;
    
    // 计算对称支柱（关于圆心对称）
    // 对称支柱位置角相差180°，即 (basePillar + 3.5) % 7
    // 由于支柱是整数，选择最近的两个支柱
    const symmetricPillar1 = (basePillar + 3) % PILLAR_COUNT;
    const symmetricPillar2 = (basePillar + 4) % PILLAR_COUNT;
    
    // 优先选择未被使用的对称支柱
    let symmetricPillar = symmetricPillar1;
    if (!usedPillars.has(symmetricPillar1)) {
      symmetricPillar = symmetricPillar1;
    } else if (!usedPillars.has(symmetricPillar2)) {
      symmetricPillar = symmetricPillar2;
    }
    
    // 先启动基准支柱的发电机
    for (let slot = 0; slot < GENERATORS_PER_PILLAR; slot++) {
      const genId = basePillar * GENERATORS_PER_PILLAR + slot;
      generators[genId].startupOrder = startupOrder++;
    }
    
    usedPillars.add(basePillar);
    
    // 再启动对称支柱的发电机
    if (!usedPillars.has(symmetricPillar)) {
      for (let slot = 0; slot < GENERATORS_PER_PILLAR; slot++) {
        const genId = symmetricPillar * GENERATORS_PER_PILLAR + slot;
        generators[genId].startupOrder = startupOrder++;
      }
      usedPillars.add(symmetricPillar);
    }
  }
  
  return generators;
}

// ==================== 核心控制函数 ====================

/**
 * 根据系统功率计算应启动的发电机数量
 * 
 * @param systemPower 系统当前功率 (W)
 * @returns 应启动的发电机数量
 */
export function calculateActiveGeneratorCount(systemPower: number): number {
  // 如果功率低于启动阈值，不启动任何发电机
  if (systemPower < MIN_STARTUP_POWER) {
    return 0;
  }
  
  // 超过启动阈值后，先启动1台
  // 之后功率每增加单机额定功率，增加1台
  const excessPower = systemPower - MIN_STARTUP_POWER;
  const additionalGenerators = Math.floor(excessPower / GENERATOR_RATED_POWER);
  
  const totalActive = 1 + additionalGenerators;
  
  // 不超过总发电机数量
  return Math.min(totalActive, TOTAL_GENERATOR_COUNT);
}

/**
 * 根据启动风速计算应启动的发电机数量
 * 
 * @param windSpeed 当前风速 (m/s)
 * @param systemPowerAtWindSpeed 当前风速下的系统功率 (W)
 * @returns 应启动的发电机数量
 */
export function calculateActiveCountByWindSpeed(
  windSpeed: number,
  systemPowerAtWindSpeed: number
): number {
  return calculateActiveGeneratorCount(systemPowerAtWindSpeed);
}

/**
 * 更新发电机系统状态
 * 
 * @param currentPower 系统当前功率 (W)
 * @param currentSystemState 当前系统状态（可选，用于增量更新）
 * @returns 更新后的系统状态
 */
export function updateGeneratorSystemState(
  currentPower: number,
  currentSystemState?: GeneratorSystemState
): GeneratorSystemState {
  // 获取或创建支柱和发电机
  const pillars = currentSystemState?.pillars ?? generatePillars();
  const generators = currentSystemState?.generators ?? generateStartupOrder();
  
  // 计算应启动的发电机数量
  const activeCount = calculateActiveGeneratorCount(currentPower);
  
  // 按启动顺序更新发电机状态
  generators.forEach(gen => {
    gen.isActive = gen.startupOrder <= activeCount;
  });
  
  // 更新支柱上的发电机信息
  pillars.forEach(pillar => {
    pillar.generators = generators.filter(gen => gen.pillarId === pillar.id);
  });
  
  // 计算启动风速（系统功率达到15kW时的风速）
  // 使用功率公式反推：P ∝ v³
  // 假设额定风速5m/s时功率约为15kW（启动阈值）
  const startupWindSpeed = 5; // 简化计算，实际应根据物理模型计算
  
  return {
    pillars,
    generators,
    activeCount,
    systemPower: currentPower,
    startupWindSpeed,
  };
}

/**
 * 获取按启动顺序排列的发电机列表
 */
export function getGeneratorsByStartupOrder(state: GeneratorSystemState): GeneratorInfo[] {
  return [...state.generators].sort((a, b) => a.startupOrder - b.startupOrder);
}

/**
 * 获取当前工作的发电机列表
 */
export function getActiveGenerators(state: GeneratorSystemState): GeneratorInfo[] {
  return state.generators.filter(gen => gen.isActive);
}

/**
 * 打印发电机启动顺序表
 */
export function printStartupOrder(): void {
  const generators = generateStartupOrder();
  const sorted = [...generators].sort((a, b) => a.startupOrder - b.startupOrder);
  
  console.log('\n=== 发电机启动顺序表 ===');
  console.log(`总发电机数: ${TOTAL_GENERATOR_COUNT} 台`);
  console.log(`总装机功率: ${SYSTEM_TOTAL_POWER / 1000} kW`);
  console.log(`启动阈值功率: ${MIN_STARTUP_POWER / 1000} kW\n`);
  
  console.log('┌────────┬────────┬────────┬────────┬─────────┐');
  console.log('│ 启动序 │ 发电机 │ 支柱号 │ 槽位   │ 对称伙伴│');
  console.log('├────────┼────────┼────────┼────────┼─────────┤');
  
  sorted.forEach(gen => {
    const orderStr = gen.startupOrder.toString().padStart(6);
    const idStr = gen.id.toString().padStart(6);
    const pillarStr = gen.pillarId.toString().padStart(6);
    const slotStr = gen.pillarSlot.toString().padStart(6);
    const partnerStr = gen.symmetricPartner.toString().padStart(7);
    console.log(`│${orderStr} │${idStr} │${pillarStr} │${slotStr} │${partnerStr} │`);
  });
  
  console.log('└────────┴────────┴────────┴────────┴─────────┘');
}

/**
 * 打印支柱分布表
 */
export function printPillarDistribution(): void {
  const pillars = generatePillars();
  
  console.log('\n=== 支柱分布表 ===');
  console.log(`支柱数量: ${PILLAR_COUNT} 个`);
  console.log(`支柱间隔: ${PILLAR_SPACING.toFixed(2)} m`);
  console.log(`每支柱发电机: ${GENERATORS_PER_PILLAR} 台\n`);
  
  console.log('┌────────┬──────────┬──────────┬──────────┐');
  console.log('│ 支柱号 │ 位置角   │ X坐标    │ Y坐标    │');
  console.log('├────────┼──────────┼──────────┼──────────┤');
  
  pillars.forEach(pillar => {
    const idStr = pillar.id.toString().padStart(6);
    const angleStr = pillar.positionAngle.toFixed(2).padStart(8);
    const xStr = pillar.x.toFixed(2).padStart(8);
    const yStr = pillar.y.toFixed(2).padStart(8);
    console.log(`│${idStr} │${angleStr}° │${xStr} m │${yStr} m │`);
  });
  
  console.log('└────────┴──────────┴──────────┴──────────┘');
}

/**
 * 运行测试
 */
export function runGeneratorControlTests(): void {
  console.log('=== 发电机控制系统测试 ===\n');
  
  // 打印配置信息
  printPillarDistribution();
  printStartupOrder();
  
  // 测试功率-发电机数量映射
  console.log('\n=== 功率-发电机数量映射测试 ===\n');
  
  const testPowers = [0, 5000, 10000, 15000, 20000, 30000, 50000, 70000, 100000];
  
  console.log('┌────────────┬────────────┐');
  console.log('│ 系统功率   │ 发电机数量 │');
  console.log('├────────────┼────────────┤');
  
  testPowers.forEach(power => {
    const count = calculateActiveGeneratorCount(power);
    const powerStr = (power / 1000).toFixed(1).padStart(8) + ' kW';
    const countStr = count.toString().padStart(8) + ' 台';
    console.log(`│${powerStr} │${countStr} │`);
  });
  
  console.log('└────────────┴────────────┘');
  
  // 测试系统状态更新
  console.log('\n=== 系统状态更新测试 ===\n');
  
  const testPower = 35000; // 35kW
  const state = updateGeneratorSystemState(testPower);
  
  console.log(`系统功率: ${testPower / 1000} kW`);
  console.log(`工作发电机: ${state.activeCount} 台`);
  console.log('\n工作发电机列表:');
  
  const activeGens = getActiveGenerators(state);
  activeGens.forEach(gen => {
    console.log(`  - 发电机#${gen.id} (支柱${gen.pillarId}, 槽位${gen.pillarSlot}), 启动序号: ${gen.startupOrder}`);
  });
}
