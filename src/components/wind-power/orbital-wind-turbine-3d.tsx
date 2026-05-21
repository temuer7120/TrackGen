'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { 
  optimizeBladeWithContinuity,
} from '@/lib/wind-sail-physics-v5';
import {
  TOTAL_GENERATOR_COUNT,
  TRACK_RADIUS,
  updateGeneratorSystemState,
  type GeneratorSystemState,
} from '@/lib/generator-control';
import {
  calculateBladeQuaternion,
  slerp,
  type Quaternion,
} from '@/lib/quaternion-utils';

/**
 * 轨道式风力发电机 3D 可视化组件
 */

// ==================== 常量定义 ====================

const BLADE_MASS = 10;
const BLADE_AREA = 12;
const FRICTION_COEFF = 0.05;
const GRAVITY = 9.8;
const GENERATOR_LOAD = 50;

const SUPPORT_COUNT = 7;
const SUPPORT_ANGLE_INTERVAL = 360 / SUPPORT_COUNT;

// 3D几何体尺寸
const TRACK_RADIUS_3D = 50;
const TRACK_TUBE_RADIUS = 0.8;
const SUPPORT_RADIUS = 0.8;
const SUPPORT_HEIGHT = 45;

// 发电机平台
const GENERATOR_PLATFORM_WIDTH = 3;
const GENERATOR_PLATFORM_DEPTH = 2;
const GENERATOR_PLATFORM_HEIGHT = 0.3;

// 发电机（垂直放置）
const GENERATOR_RADIUS = 0.8;
const GENERATOR_LENGTH = 1.5;

// 齿轮（与发电机同轴，直径大于发电机，与轨道内切）
const GEAR_RADIUS = 1.2;  // 齿轮半径（大于发电机）
const GEAR_THICKNESS = 0.4;

// 叶片尺寸（样式一：对称叶尖）
const BLADE_HEIGHT = SUPPORT_HEIGHT;  // 高度是支柱高度 (45m)
const BLADE_WIDTH = 7.5;               // 宽度7.5m（保持不变）
const BLADE_THICKNESS = 0.2;               // 叶片厚度
const BLADE_GAP = 0.5; // 上下叶片间距

interface Blade3D {
  group: THREE.Group;         // 主容器（用于圆周运动）
  bladePlaneGroup: THREE.Group; // 叶平面组（绕Y轴旋转）
  bladeAxisGroup: THREE.Group;  // 叶轴组（绕垂直轴旋转，改变叶轴角）
  topMesh: THREE.Mesh;        // 上叶片
  bottomMesh: THREE.Mesh;     // 下叶片
  positionAngle: number;
  bladeAngle: number;
  chordAngle: number;
  bulgeDirection: number;
  bulgeAmount: number;
  tangentialForce: number;
  currentQuaternion: Quaternion;
  targetQuaternion: Quaternion;
  interpolationProgress: number;
  rotationAngle: number; // 叶平面绕Y轴旋转角度
  bladeAxisAngle: number; // 目标叶轴角（±30°）
  displayAxisAngle: number; // 当前显示的叶轴角（用于平滑过渡）
  transitionSpeed: number; // 过渡速度
}



// ==================== 主组件 ====================

interface OrbitalWindTurbine3DProps {
  trackRadius?: number;
  bladeCount?: number;
  windSpeed?: number;
  onWindSpeedChange?: (speed: number) => void;
  animationSpeed?: number;
  onGearRotationChange?: (rotation: number) => void;
  onBladeInfoChange?: (info: BladeInfo) => void;
  onWindDirectionChange?: (direction: number) => void;
  topView?: boolean; // 是否为俯视模式
}

// 叶片信息类型
export interface BladeInfo {
  bladeHeight: number;
  bladeWidth: number;
  bladeThickness: number;
  rotationAxis: string;
  rotationDirection: string;
  motionDescription: string;
  pairDescription: string;
  bladeAxisAngle: number; // 叶轴角（±30°，在叶平面内）
  rotationAngle: number; // 叶平面旋转角（绕Y轴）
}

// 齿轮信息类型
export interface GearInfo {
  radius: number;
  thickness: number;
  teethCount: number;
  axisDirection: string;
  rotationSpeed: number;
}

export default function OrbitalWindTurbine3D({
  bladeCount = 20,
  windSpeed = 10,
  animationSpeed = 1,
  onGearRotationChange,
  onBladeInfoChange,
  onWindDirectionChange,
  topView = false,
}: OrbitalWindTurbine3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const animationFrameRef = useRef<number | undefined>(undefined);
  
  const bladesRef = useRef<Blade3D[]>([]);
  const supportsRef = useRef<THREE.Group[]>([]);
  const cloudGroupRef = useRef<THREE.Group | null>(null);
  
  const velocityRef = useRef<number>(0);
  const generatorSystemRef = useRef<GeneratorSystemState | null>(null);

  const bladeRotationAnglesRef = useRef<number[]>([]); // 每个叶片的旋转角度
  
  const [bladeVelocity, setBladeVelocity] = useState(0);
  const [totalTorque, setTotalTorque] = useState(0);
  const [powerOutput, setPowerOutput] = useState(0);
  const [activeGeneratorCount, setActiveGeneratorCount] = useState(0);
  const [gearRotation, setGearRotation] = useState(0);
  const gearRotationRef = useRef(0);

  // ==================== 创建支柱几何体（包含轴承座）====================
  const createSupportGeometry = useCallback((angle: number) => {
    const group = new THREE.Group();
    const rad = (angle * Math.PI) / 180;
    const mat = new THREE.MeshStandardMaterial({
      color: 0x708090,
      roughness: 0.4,
      metalness: 0.6,
    });
    
    // 支柱
    const supportGeom = new THREE.CylinderGeometry(SUPPORT_RADIUS, SUPPORT_RADIUS * 1.2, SUPPORT_HEIGHT, 16);
    const supportMesh = new THREE.Mesh(supportGeom, mat);
    supportMesh.position.x = TRACK_RADIUS_3D * Math.cos(rad);
    supportMesh.position.z = TRACK_RADIUS_3D * Math.sin(rad);
    supportMesh.position.y = -SUPPORT_HEIGHT / 2;
    supportMesh.castShadow = true;
    supportMesh.receiveShadow = true;
    group.add(supportMesh);
    
    // 地面底座
    const baseGeom = new THREE.CylinderGeometry(SUPPORT_RADIUS * 2, SUPPORT_RADIUS * 2.5, 1.5, 16);
    const baseMesh = new THREE.Mesh(baseGeom, mat);
    baseMesh.position.x = TRACK_RADIUS_3D * Math.cos(rad);
    baseMesh.position.z = TRACK_RADIUS_3D * Math.sin(rad);
    baseMesh.position.y = -SUPPORT_HEIGHT - 0.75;
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    group.add(baseMesh);
    
    // 顶部连接球
    const connectorGeom = new THREE.SphereGeometry(SUPPORT_RADIUS * 1.5, 12, 12);
    const connectorMesh = new THREE.Mesh(connectorGeom, mat);
    connectorMesh.position.x = TRACK_RADIUS_3D * Math.cos(rad);
    connectorMesh.position.z = TRACK_RADIUS_3D * Math.sin(rad);
    connectorMesh.position.y = 0;
    connectorMesh.castShadow = true;
    group.add(connectorMesh);
    
    // 发电机水平平台
    const platformGeom = new THREE.BoxGeometry(GENERATOR_PLATFORM_WIDTH, GENERATOR_PLATFORM_HEIGHT, GENERATOR_PLATFORM_DEPTH);
    const platformMat = new THREE.MeshStandardMaterial({
      color: 0x505050,
      roughness: 0.5,
      metalness: 0.5,
    });
    const platformMesh = new THREE.Mesh(platformGeom, platformMat);
    // 发电机平台朝向圆心
    const platformOffset = TRACK_RADIUS_3D - GENERATOR_PLATFORM_WIDTH / 2 - TRACK_TUBE_RADIUS;
    platformMesh.position.x = platformOffset * Math.cos(rad);
    platformMesh.position.z = platformOffset * Math.sin(rad);
    platformMesh.position.y = 0;
    platformMesh.rotation.y = -rad;
    platformMesh.castShadow = true;
    platformMesh.receiveShadow = true;
    group.add(platformMesh);
    
    // 轴承座（用于支撑水平发电机轴）- 垂直圆柱体
    const bearingMat = new THREE.MeshStandardMaterial({
      color: 0x606060,
      roughness: 0.3,
      metalness: 0.8,
    });
    
    // 上方轴承座
    const upperBearingGeom = new THREE.CylinderGeometry(SUPPORT_RADIUS * 0.6, SUPPORT_RADIUS * 0.6, 1, 12);
    const upperBearing = new THREE.Mesh(upperBearingGeom, bearingMat);
    upperBearing.position.x = platformOffset * Math.cos(rad);
    upperBearing.position.z = platformOffset * Math.sin(rad);
    upperBearing.position.y = 0.7;
    upperBearing.castShadow = true;
    group.add(upperBearing);
    
    // 下方轴承座
    const lowerBearingGeom = new THREE.CylinderGeometry(SUPPORT_RADIUS * 0.6, SUPPORT_RADIUS * 0.6, 1, 12);
    const lowerBearing = new THREE.Mesh(lowerBearingGeom, bearingMat);
    lowerBearing.position.x = platformOffset * Math.cos(rad);
    lowerBearing.position.z = platformOffset * Math.sin(rad);
    lowerBearing.position.y = -0.7;
    lowerBearing.castShadow = true;
    group.add(lowerBearing);
    
    // 发电机（垂直圆柱体，位于轴承座上方）
    const genGeom = new THREE.CylinderGeometry(GENERATOR_RADIUS, GENERATOR_RADIUS, GENERATOR_LENGTH, 12);
    const genMat = new THREE.MeshStandardMaterial({
      color: 0x808080,
      roughness: 0.3,
      metalness: 0.7,
    });
    const genMesh = new THREE.Mesh(genGeom, genMat);
    genMesh.position.x = platformOffset * Math.cos(rad);
    genMesh.position.z = platformOffset * Math.sin(rad);
    genMesh.position.y = 1 + GENERATOR_LENGTH / 2;
    genMesh.castShadow = true;
    genMesh.receiveShadow = true;
    group.add(genMesh);
    
    // 齿轮（与发电机同轴，直径大于发电机，与轨道内圆相切）
    // 齿轮位置：与发电机同轴，齿轮外边缘与轨道内圆相切
    const gearGroup = new THREE.Group();
    const gearMat = new THREE.MeshStandardMaterial({
      color: 0x4a4a4a,
      roughness: 0.3,
      metalness: 0.8,
    });
    
    // 齿轮主体（垂直放置，轴线沿Y轴，与发电机轴线一致）
    const gearBodyGeom = new THREE.CylinderGeometry(GEAR_RADIUS, GEAR_RADIUS, GEAR_THICKNESS, 24);
    const gearBody = new THREE.Mesh(gearBodyGeom, gearMat);
    gearBody.castShadow = true;
    gearGroup.add(gearBody);
    
    // 齿轮齿（沿水平圆周分布，齿轮平面垂直）
    const teethCount = 12;
    for (let i = 0; i < teethCount; i++) {
      const toothAngle = (i * 2 * Math.PI) / teethCount;
      const toothGeom = new THREE.BoxGeometry(0.3, GEAR_THICKNESS + 0.1, 0.25);
      const tooth = new THREE.Mesh(toothGeom, gearMat);
      // 齿轮齿在水平面内分布（沿XZ平面圆周）
      tooth.position.x = (GEAR_RADIUS + 0.08) * Math.cos(toothAngle);
      tooth.position.z = (GEAR_RADIUS + 0.08) * Math.sin(toothAngle);
      tooth.position.y = 0;
      // 齿轮齿指向圆心方向
      tooth.rotation.y = -toothAngle + Math.PI / 2;
      tooth.castShadow = true;
      gearGroup.add(tooth);
    }
    
    // 齿轮中心孔
    const holeGeom = new THREE.CylinderGeometry(GENERATOR_RADIUS * 0.5, GENERATOR_RADIUS * 0.5, GEAR_THICKNESS + 0.2, 12);
    const holeMat = new THREE.MeshStandardMaterial({ color: 0x303030 });
    const hole = new THREE.Mesh(holeGeom, holeMat);
    gearGroup.add(hole);
    
    // 齿轮位置：在发电机上方，与发电机同轴（轴线都是Y轴）
    // 齿轮中心与发电机中心在同一点
    gearGroup.position.x = platformOffset * Math.cos(rad);
    gearGroup.position.z = platformOffset * Math.sin(rad);
    gearGroup.position.y = 1 + GENERATOR_LENGTH + GEAR_THICKNESS / 2;
    
    group.add(gearGroup);
    
    return group;
  }, []);

  // ==================== 创建成对叶片（样式一：对称叶尖）====================
  // 正确的层级结构：
  // group (主容器，用于圆周运动)
  //   └── bladePlaneGroup (叶平面组，绕Y轴旋转)
  //         └── bladeAxisGroup (叶轴组，绕垂直轴旋转，改变叶轴角)
  //               ├── topMesh (上叶片)
  //               └── bottomMesh (下叶片)
  const createBladePairGeometry = useCallback((bulgeAmount: number = 0.5) => {
    // 主容器 - 用于圆周运动
    const group = new THREE.Group();
    
    // 叶平面组 - 包含Y轴和叶片的平面，绕Y轴旋转
    const bladePlaneGroup = new THREE.Group();
    group.add(bladePlaneGroup);
    
    // 叶轴组 - 在叶平面内，绕垂直于Y轴的轴旋转
    const bladeAxisGroup = new THREE.Group();
    bladePlaneGroup.add(bladeAxisGroup);
    
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0x228b22,
      roughness: 0.7,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });
    
    // 样式一：对称叶尖 - 上下对称，叶尖圆润，两端宽度相等，中间最宽
    // 叶片沿本地Y轴（叶轴）延伸，对称点在原点
    const createSingleBlade = (extendUp: boolean) => {
      const shape = new THREE.Shape();
      
      const h = BLADE_HEIGHT;    // 总高度45m
      const w = BLADE_WIDTH;     // 最大宽度7.5m
      
      // 方向：向上延伸为+1，向下延伸为-1
      const direction = extendUp ? 1 : -1;
      const halfHeight = h / 2;
      
      // 叶片轮廓：从原点（对称点）开始，沿本地Y轴（叶轴）向叶尖延伸
      shape.moveTo(0, 0); // 从原点（对称点）开始
      
      // 从原点向右上方延伸，到达中间最宽处，再到叶尖
      shape.bezierCurveTo(
        w * 0.35, direction * halfHeight * 0.15,   // 控制点1
        w * 0.55, direction * halfHeight * 0.35,   // 控制点2
        w * 0.5, direction * halfHeight * 0.5       // 中间最宽处
      );
      // 从中间最宽处到叶尖
      shape.bezierCurveTo(
        w * 0.4, direction * halfHeight * 0.65,    // 控制点1
        w * 0.2, direction * halfHeight * 0.85,   // 控制点2
        0, direction * halfHeight                   // 叶尖
      );
      
      // 从叶尖向左上方延伸，回到原点
      shape.bezierCurveTo(
        -w * 0.2, direction * halfHeight * 0.85,   // 控制点1
        -w * 0.4, direction * halfHeight * 0.65,    // 控制点2
        -w * 0.5, direction * halfHeight * 0.5      // 中间最宽处
      );
      // 从中间最宽处回到原点
      shape.bezierCurveTo(
        -w * 0.55, direction * halfHeight * 0.35,  // 控制点1
        -w * 0.35, direction * halfHeight * 0.15,   // 控制点2
        0, 0                                          // 原点
      );
      
      shape.closePath();
      
      const extrudeSettings: THREE.ExtrudeGeometryOptions = {
        steps: 1,
        depth: BLADE_THICKNESS,
        bevelEnabled: true,
        bevelThickness: 0.05,
        bevelSize: 0.05,
        bevelSegments: 3,
      };
      
      const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
      
      // 根据 bulgeAmount 调整顶点（让叶片鼓起）
      const positions = geometry.attributes.position;
      // 手动计算边界而非使用 setFromBufferAttribute（兼容 InterleavedBufferAttribute）
      let minY = Infinity, maxY = -Infinity;
      for (let i = 0; i < positions.count; i++) {
        const py = positions.getY(i);
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
      }
      const height = maxY - minY;
      
      for (let i = 0; i < positions.count; i++) {
        const py = positions.getY(i);
        // 归一化的y坐标 (0-1)
        const t = (py - minY) / height;
        // 钟形曲线：中间鼓起
        const bellCurve = Math.sin(t * Math.PI);
        const bulge = bellCurve * bulgeAmount * 0.5;
        // 沿厚度方向（Z轴）偏移，产生鼓起效果
        positions.setZ(i, positions.getZ(i) + bulge);
      }
      positions.needsUpdate = true;
      geometry.computeVertexNormals();
      
      const mesh = new THREE.Mesh(geometry, bladeMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      
      return mesh;
    };
    
    // 上叶片（从原点向上延伸，沿本地Y轴）
    const topBlade = createSingleBlade(true);
    bladeAxisGroup.add(topBlade);
    
    // 下叶片（从原点向下延伸，关于原点对称）
    const bottomBlade = createSingleBlade(false);
    bladeAxisGroup.add(bottomBlade);
    
    // 返回层级结构
    return { group, bladePlaneGroup, bladeAxisGroup, topBlade, bottomBlade };
  }, []);

  // ==================== 创建云朵 ====================
  const createCloud = useCallback((position: THREE.Vector3, scale: number) => {
    const group = new THREE.Group();
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.8,
      roughness: 1,
    });
    
    const spheres = [
      { pos: [0, 0, 0], r: 8 },
      { pos: [6, 2, 0], r: 6 },
      { pos: [-6, 1, 0], r: 5 },
      { pos: [3, 4, 0], r: 4 },
      { pos: [-3, 3, 0], r: 4 },
    ];
    
    spheres.forEach(s => {
      const geom = new THREE.SphereGeometry(s.r, 12, 12);
      const mesh = new THREE.Mesh(geom, cloudMat);
      mesh.position.set(s.pos[0], s.pos[1], s.pos[2]);
      group.add(mesh);
    });
    
    group.position.copy(position);
    group.scale.setScalar(scale);
    
    return group;
  }, []);

  // 初始化标志
  const initializedRef = useRef(false);

  // ==================== 初始化场景 ====================
  useEffect(() => {
    if (!containerRef.current || initializedRef.current) return;
    initializedRef.current = true;
    
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87ceeb);
    scene.fog = new THREE.Fog(0x87ceeb, 200, 1000);
    sceneRef.current = scene;
    
    const camera = new THREE.PerspectiveCamera(
      60,
      containerRef.current.clientWidth / containerRef.current.clientHeight,
      0.1,
      2000
    );
    
    // 俯视模式：相机位于正上方
    if (topView) {
      camera.position.set(0, 300, 0);
      camera.lookAt(0, 0, 0);
    } else {
      camera.position.set(150, 120, 150);
    }
    cameraRef.current = camera;
    
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(containerRef.current.clientWidth, containerRef.current.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    containerRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;
    
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.minDistance = 30;
    controls.maxDistance = 500;
    
    // 俯视模式：禁用垂直旋转，只能水平旋转
    if (topView) {
      controls.minPolarAngle = Math.PI / 2;
      controls.maxPolarAngle = Math.PI / 2;
      controls.enableRotate = false; // 完全禁用旋转
    } else {
      controls.minPolarAngle = Math.PI * 0.05;
      controls.maxPolarAngle = Math.PI * 0.5;
    }
    controlsRef.current = controls;
    
    // 光照
    const sunLight = new THREE.DirectionalLight(0xfffaf0, 1.5);
    sunLight.position.set(100, 150, 50);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 400;
    sunLight.shadow.camera.left = -150;
    sunLight.shadow.camera.right = 150;
    sunLight.shadow.camera.top = 150;
    sunLight.shadow.camera.bottom = -150;
    sunLight.shadow.bias = -0.0001;
    scene.add(sunLight);
    
    scene.add(new THREE.HemisphereLight(0x87ceeb, 0x3d2817, 0.6));
    scene.add(new THREE.AmbientLight(0x404040, 0.4));
    
    // 地面
    const groundGeom = new THREE.PlaneGeometry(500, 500);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x228b22, roughness: 0.9 });
    const ground = new THREE.Mesh(groundGeom, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -SUPPORT_HEIGHT - 1;
    ground.receiveShadow = true;
    scene.add(ground);
    
    // 轨道
    const trackGeometry = new THREE.TorusGeometry(TRACK_RADIUS_3D, TRACK_TUBE_RADIUS, 16, 64);
    const trackMaterial = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.3, metalness: 0.8 });
    const trackMesh = new THREE.Mesh(trackGeometry, trackMaterial);
    trackMesh.rotation.x = Math.PI / 2;
    trackMesh.castShadow = true;
    trackMesh.receiveShadow = true;
    scene.add(trackMesh);
    
    // 风向标（位于轨道圆心处）
    const windVaneGroup = new THREE.Group();
    const vaneMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, metalness: 0.6 });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.5, metalness: 0.5 });
    
    // 风向标支柱
    const poleGeom = new THREE.CylinderGeometry(0.3, 0.4, 15, 12);
    const pole = new THREE.Mesh(poleGeom, poleMat);
    pole.position.y = -SUPPORT_HEIGHT + 7.5;
    pole.castShadow = true;
    windVaneGroup.add(pole);
    
    // 风向标底座
    const baseGeom = new THREE.CylinderGeometry(1.5, 2, 1, 12);
    const base = new THREE.Mesh(baseGeom, poleMat);
    base.position.y = -SUPPORT_HEIGHT - 0.5;
    base.castShadow = true;
    windVaneGroup.add(base);
    
    // 风向标箭头（可旋转部分）
    const arrowGroup = new THREE.Group();
    
    // 箭头主体（水平杆）
    const arrowBodyGeom = new THREE.BoxGeometry(20, 0.6, 2);
    const arrowBody = new THREE.Mesh(arrowBodyGeom, vaneMat);
    arrowBody.castShadow = true;
    arrowGroup.add(arrowBody);
    
    // 箭头尖端（三角形锥体，指向+X方向）
    const arrowHeadGeom = new THREE.ConeGeometry(3, 8, 4);
    const arrowHead = new THREE.Mesh(arrowHeadGeom, vaneMat);
    arrowHead.position.x = 10.4;
    arrowHead.rotation.z = -Math.PI / 2;
    arrowHead.castShadow = true;
    arrowGroup.add(arrowHead);
    
    // 风向标中心球
    const centerSphereGeom = new THREE.SphereGeometry(0.2, 16, 16);
    const centerSphere = new THREE.Mesh(centerSphereGeom, new THREE.MeshStandardMaterial({ 
      color: 0xfbbf24, roughness: 0.3, metalness: 0.7 
    }));
    centerSphere.castShadow = true;
    arrowGroup.add(centerSphere);
    
    // 箭头位置：支柱高度处
    arrowGroup.position.y = SUPPORT_HEIGHT;
    windVaneGroup.add(arrowGroup);
    
    // 风向标位置：圆心处
    windVaneGroup.position.y = -SUPPORT_HEIGHT;
    scene.add(windVaneGroup);
    
    // 风向标参考
    const windVaneRef = { group: windVaneGroup, arrow: arrowGroup };
    
    // 7根支柱
    const supports: THREE.Group[] = [];
    for (let i = 0; i < SUPPORT_COUNT; i++) {
      const angle = i * SUPPORT_ANGLE_INTERVAL;
      const support = createSupportGeometry(angle);
      scene.add(support);
      supports.push(support);
    }
    supportsRef.current = supports;
    
    // 叶片
    const initialBlades: Blade3D[] = [];
    bladeRotationAnglesRef.current = [];
    const warmupWindSpeed = 10;
    const warmupVelocity = 0;
    
    for (let i = 0; i < bladeCount; i++) {
      const positionAngle = (360 / bladeCount) * i;
      
      let prevBladeAngle: number | null = null;
      let prevChordAngle: number | null = null;
      let prevBulgeDirection: number | null = null;
      
      for (let step = 0; step < 24; step++) {
        const posAngle = positionAngle + (step * 15);
        const result = optimizeBladeWithContinuity(
          posAngle, prevBladeAngle, prevChordAngle, prevBulgeDirection,
          warmupWindSpeed, warmupVelocity, BLADE_AREA, TRACK_RADIUS
        );
        prevBladeAngle = result.optimalBladeAngle;
        prevChordAngle = result.optimalChordAngle;
        prevBulgeDirection = result.bulgeDirection;
      }
      
      const finalResult = optimizeBladeWithContinuity(
        positionAngle, prevBladeAngle, prevChordAngle, prevBulgeDirection,
        warmupWindSpeed, warmupVelocity, BLADE_AREA, TRACK_RADIUS
      );
      
      // 创建成对叶片（上下对称）
      // 层级结构：group -> bladePlaneGroup -> bladeAxisGroup -> topMesh/bottomMesh
      const bladeParts = createBladePairGeometry(finalResult.bulgeAmount);
      
      // 叶片位置：在支柱顶部发电机轴上
      const rad = (positionAngle * Math.PI) / 180;
      bladeParts.group.position.x = TRACK_RADIUS_3D * Math.cos(rad);
      bladeParts.group.position.z = TRACK_RADIUS_3D * Math.sin(rad);
      bladeParts.group.position.y = 0; // 在支柱顶部
      
      // 叶平面组：绕Y轴旋转，使叶平面朝向与支柱径向一致
      // 旋转轴是Y轴，叶平面包含Y轴
      bladeParts.bladePlaneGroup.rotation.y = -rad;
      
      scene.add(bladeParts.group);
      
      // 初始旋转角度
      bladeRotationAnglesRef.current.push(0);
      
      const orientation = calculateBladeQuaternion(positionAngle, finalResult.optimalBladeAngle);
      
      initialBlades.push({
        group: bladeParts.group,
        bladePlaneGroup: bladeParts.bladePlaneGroup,
        bladeAxisGroup: bladeParts.bladeAxisGroup,
        topMesh: bladeParts.topBlade,
        bottomMesh: bladeParts.bottomBlade,
        positionAngle,
        bladeAngle: finalResult.optimalBladeAngle,
        chordAngle: finalResult.optimalChordAngle,
        bulgeDirection: finalResult.bulgeDirection,
        bulgeAmount: finalResult.bulgeAmount,
        tangentialForce: 0,
        currentQuaternion: orientation.quaternion,
        targetQuaternion: orientation.quaternion,
        interpolationProgress: 1,
        rotationAngle: 0,
        bladeAxisAngle: 30, // 目标叶轴角（±30°）
        displayAxisAngle: 30, // 当前显示的叶轴角
        transitionSpeed: 5, // 过渡速度（度/秒）
      });
    }
    bladesRef.current = initialBlades;
    
    // 云朵
    const cloudGroup = new THREE.Group();
    const cloudPositions = [
      { pos: new THREE.Vector3(-150, 80, -100), scale: 1.5 },
      { pos: new THREE.Vector3(120, 100, -80), scale: 1.2 },
      { pos: new THREE.Vector3(-80, 90, 150), scale: 1.8 },
      { pos: new THREE.Vector3(180, 70, 100), scale: 1.0 },
      { pos: new THREE.Vector3(-100, 110, 50), scale: 1.3 },
    ];
    cloudPositions.forEach(cp => {
      const cloud = createCloud(cp.pos, cp.scale);
      cloudGroup.add(cloud);
    });
    scene.add(cloudGroup);
    cloudGroupRef.current = cloudGroup;
    
    // 坐标系
    const axesHelper = new THREE.AxesHelper(30);
    axesHelper.position.set(-80, -SUPPORT_HEIGHT + 5, -80);
    scene.add(axesHelper);
    
    const gridHelper = new THREE.GridHelper(200, 20, 0x444444, 0x222222);
    gridHelper.position.y = -SUPPORT_HEIGHT - 0.5;
    scene.add(gridHelper);
    
    // 初始化
    generatorSystemRef.current = updateGeneratorSystemState(0);
    velocityRef.current = 0;
    
    // 动画循环
    let lastTime = performance.now();
    
    const animate = () => {
      animationFrameRef.current = requestAnimationFrame(animate);
      
      const currentTime = performance.now();
      const deltaTime = (currentTime - lastTime) / 1000;
      lastTime = currentTime;
      
      const ws = windSpeed;
      const bc = bladeCount;
      const currentVelocity = velocityRef.current;
      
      let totalTangentialForce = 0;
      let totalTorqueCalc = 0;
      
      bladesRef.current.forEach((blade, bladeIndex) => {
        const result = optimizeBladeWithContinuity(
          blade.positionAngle, blade.bladeAngle, blade.chordAngle, blade.bulgeDirection,
          ws, currentVelocity, BLADE_AREA, TRACK_RADIUS
        );
        
        blade.bladeAngle = result.optimalBladeAngle;
        blade.chordAngle = result.optimalChordAngle;
        blade.bulgeDirection = result.bulgeDirection;
        blade.bulgeAmount = result.bulgeAmount;
        blade.tangentialForce = result.tangentialForce;
        
        totalTangentialForce += blade.tangentialForce;
        totalTorqueCalc += result.torque;
        
        // 正确的旋转模型：
        // 1. rotationAngle（页面角）：由物理模型计算，保持最大受风面
        // 2. bladeAxisAngle（叶轴角）：固定为30°，叶轴与旋转轴的夹角
        
        // 页面角：由物理模型计算（最优叶面角），保持最大受风面
        // 根据叶片位置和风向计算最优朝向
        blade.rotationAngle = result.optimalBladeAngle;
        
        // 临界点检测：接近0°、90°、180°、270°时触发过渡
        // 临界区域：±20°
        const criticalThreshold = 20;
        const positionAngle = blade.positionAngle;
        
        // 计算与最近临界点的距离
        const criticalAngles = [0, 90, 180, 270, 360];
        let minDistToCritical = 360;
        for (const critical of criticalAngles) {
          const dist = Math.min(
            Math.abs(positionAngle - critical),
            Math.abs(positionAngle - critical + 360),
            Math.abs(positionAngle - critical - 360)
          );
          minDistToCritical = Math.min(minDistToCritical, dist);
        }
        
        // 目标叶轴角：在临界点附近为0°，否则为30°
        const targetAxisAngle = (minDistToCritical < criticalThreshold) ? 0 : 30;
        blade.bladeAxisAngle = targetAxisAngle;
        
        // 平滑过渡：displayAxisAngle逐渐接近bladeAxisAngle
        const transitionSpeed = 5; // 过渡速度（度/秒）
        const diff = blade.bladeAxisAngle - blade.displayAxisAngle;
        if (Math.abs(diff) > 0.1) {
          blade.displayAxisAngle += Math.sign(diff) * Math.min(Math.abs(diff), transitionSpeed * deltaTime);
        } else {
          blade.displayAxisAngle = blade.bladeAxisAngle;
        }
        
        // 应用旋转
        // 1. 叶平面绕Y轴旋转
        // 2. 叶轴组在叶平面内绕Z轴旋转（改变叶轴角）
        const yawRad = (blade.rotationAngle * Math.PI) / 180;
        const axisRad = (blade.displayAxisAngle * Math.PI) / 180;
        
        // 叶平面绕Y轴旋转（旋转轴与Y轴平行）
        // 决定叶平面朝向
        blade.bladePlaneGroup.rotation.y = -((blade.positionAngle * Math.PI) / 180) + yawRad;
        
        // 叶轴角：上下叶片与旋转轴共面，关于轨道平面镜像对称
        // 旋转轴是Y轴，叶平面必须包含Y轴
        // rotation.x = 0 确保上下叶片与旋转轴共面（在包含Y轴的平面内）
        // rotation.z 控制侧视图对称效果
        blade.topMesh.rotation.x = 0;
        blade.topMesh.rotation.z = axisRad;
        blade.bottomMesh.rotation.x = 0;
        blade.bottomMesh.rotation.z = -axisRad;
      });
      
      // 物理计算
      const totalMass = bc * BLADE_MASS;
      const frictionForce = FRICTION_COEFF * totalMass * GRAVITY;
      const power = totalTangentialForce * currentVelocity;
      const activeGenCount = generatorSystemRef.current 
        ? updateGeneratorSystemState(power, generatorSystemRef.current).activeCount
        : updateGeneratorSystemState(power).activeCount;
      const generatorLoadForce = activeGenCount * GENERATOR_LOAD;
      const totalResistance = frictionForce + generatorLoadForce;
      const netForce = totalTangentialForce - totalResistance;
      const acceleration = netForce / totalMass;
      
      let newVelocity = currentVelocity + acceleration * deltaTime * animationSpeed;
      if (newVelocity < 0) newVelocity = 0;
      const maxVelocity = ws * 0.8;
      if (newVelocity > maxVelocity) newVelocity = maxVelocity;
      velocityRef.current = newVelocity;
      
      // 叶片绕轨道运动（沿圆形轨道移动）
      const trackCircumference = 2 * Math.PI * TRACK_RADIUS;
      const angularSpeed = (newVelocity / trackCircumference) * 360;
      
      bladesRef.current.forEach(blade => {
        blade.positionAngle = (blade.positionAngle + angularSpeed * deltaTime * animationSpeed) % 360;
        
        const rad = (blade.positionAngle * Math.PI) / 180;
        blade.group.position.x = TRACK_RADIUS_3D * Math.cos(rad);
        blade.group.position.z = TRACK_RADIUS_3D * Math.sin(rad);
      });
      
      // 齿轮旋转
      supportsRef.current.forEach((support) => {
        const gearGroup = support.children.find(child => child.children.length > 3);
        if (gearGroup) {
          // 齿轮绕Y轴旋转
          gearGroup.rotation.y += angularSpeed * deltaTime * 2;
          gearRotationRef.current = gearGroup.rotation.y;
        }
      });
      
      // 更新齿轮旋转状态
      setGearRotation((gearRotationRef.current * 180 / Math.PI) % 360);
      
      // 更新叶片信息
      if (onBladeInfoChange && bladesRef.current.length > 0) {
        const firstBlade = bladesRef.current[0];
        const bladeInfo: BladeInfo = {
          bladeHeight: BLADE_HEIGHT,
          bladeWidth: BLADE_WIDTH,
          bladeThickness: BLADE_THICKNESS,
          rotationAxis: '旋转轴固定为Y轴，叶平面绕Y轴旋转，叶轴角在叶平面内变化',
          rotationDirection: '顺时针',
          motionDescription: `绕轨道圆周运动，线速度 ${newVelocity.toFixed(2)} m/s`,
          pairDescription: '上下两片叶片在同一叶平面内，关于旋转轴对称',
          bladeAxisAngle: firstBlade.bladeAxisAngle,
          rotationAngle: firstBlade.rotationAngle,
        };
        onBladeInfoChange(bladeInfo);
      }
      
      // 风向标随风速变化旋转
      // 风向固定为180°（从东边吹来，向西吹）
      // 风向标箭头指向风吹来的方向（东边 = 90°）
      const windDirectionRad = (90 * Math.PI) / 180; // 90度，指向东
      // 添加轻微的摆动效果
      const windSway = Math.sin(currentTime * 0.002) * 0.05;
      windVaneRef.arrow.rotation.y = windDirectionRad + windSway;
      
      // 回调更新风向
      if (onWindDirectionChange) {
        const windDirDegrees = ((windDirectionRad + windSway) * 180 / Math.PI) % 360;
        onWindDirectionChange(windDirDegrees < 0 ? windDirDegrees + 360 : windDirDegrees);
      }
      
      // 云朵
      cloudGroup.children.forEach((cloud, i) => {
        const time = currentTime * 0.0001;
        cloud.position.x += Math.sin(time + i) * 0.05;
        cloud.position.z += Math.cos(time + i * 0.5) * 0.03;
      });
      
      setBladeVelocity(newVelocity);
      setTotalTorque(totalTorqueCalc);
      setPowerOutput(power);
      setActiveGeneratorCount(activeGenCount);
      
      controls.update();
      renderer.render(scene, camera);
    };
    
    animate();
    
    const handleResize = () => {
      if (!containerRef.current || !camera || !renderer) return;
      camera.aspect = containerRef.current.clientWidth / containerRef.current.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(containerRef.current.clientWidth, containerRef.current.clientHeight);
    };
    
    window.addEventListener('resize', handleResize);
    
    return () => {
      window.removeEventListener('resize', handleResize);
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
      if (rendererRef.current && containerRef.current) {
        containerRef.current.removeChild(rendererRef.current.domElement);
        rendererRef.current.dispose();
      }
      initializedRef.current = false;
    };
  }, [bladeCount, createSupportGeometry, createBladePairGeometry, createCloud, windSpeed, onGearRotationChange, onBladeInfoChange, onWindDirectionChange]);

  return (
    <div ref={containerRef} className="w-full h-full" />
  );
}
