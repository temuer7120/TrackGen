/**
 * 轨道式风力发电机 - 跳舞动作库
 * 
 * 预置10套舞蹈动作
 * 适用于无风或低功率运行时的表演模式
 */

// ==================== 动作库头文件 ====================

#ifndef __DANCE_LIBRARY_H__
#define __DANCE_LIBRARY_H__

#include <stdint.h>

// ==================== 宏定义 ====================

#define DANCE_MAX_FRAMES     32          // 每个舞蹈最大帧数
#define DANCE_MAX_BLADES     50          // 最大叶片数量
#define DANCE_VERSION        "v1.0"     // 动作库版本

// 缓动函数类型
typedef enum {
    EASING_LINEAR = 0,
    EASING_EASE_IN,
    EASING_EASE_OUT,
    EASING_EASE_IN_OUT,
    EASING_BOUNCE,
    EASING_ELASTIC
} EasingType_e;

// ==================== 数据结构 ====================

/**
 * 单个叶片角度数据
 */
typedef struct {
    uint8_t blade_id;            // 叶片ID (1-N)
    int16_t blade_angle;          // 叶面角 (0.1°)
    int16_t axis_angle;           // 叶轴角 (0.1°)
} BladeAngle_t;

/**
 * 舞蹈帧
 */
typedef struct {
    uint16_t duration_ms;         // 持续时间 (毫秒)
    EasingType_e easing;          // 缓动函数
    uint8_t blade_count;          // 叶片数量
    BladeAngle_t blades[DANCE_MAX_BLADES];  // 叶片角度数据
} DanceFrame_t;

/**
 * 舞蹈动作
 */
typedef struct {
    uint8_t dance_id;             // 舞蹈ID (1-10)
    char name[32];                // 舞蹈名称
    uint8_t frame_count;          // 帧数量
    uint8_t repeat;               // 默认重复次数
    uint16_t default_duration;    // 默认总时长 (ms)
    DanceFrame_t frames[DANCE_MAX_FRAMES];
} DanceAction_t;

/**
 * 舞蹈序列
 */
typedef struct {
    uint8_t sequence_id;          // 序列ID
    char name[32];                // 序列名称
    uint8_t dance_count;          // 包含舞蹈数量
    struct {
        uint8_t dance_id;         // 舞蹈ID
        uint8_t repeat;           // 重复次数
    } dances[10];
} DanceSequence_t;

// ==================== 动作库声明 ====================

// 舞蹈动作 1-10
extern const DanceAction_t dance_wave;        // 波浪
extern const DanceAction_t dance_sync;         // 同步
extern const DanceAction_t dance_clap;         // 拍手
extern const DanceAction_t dance_spiral;       // 旋转
extern const DanceAction_t dance_heart;        // 心形
extern const DanceAction_t dance_circle;       // 圆形
extern const DanceAction_t dance_wave_hello;   // 招手
extern const DanceAction_t dance_breathe;      // 呼吸
extern const DanceAction_t dance_flash;        // 闪烁
extern const DanceAction_t dance_random;       // 随机

// 舞蹈序列
extern const DanceSequence_t sequence_demo;    // 演示序列
extern const DanceSequence_t sequence_wave;   // 波浪序列

// 动作库指针
extern const DanceAction_t* dance_library[];
extern const uint8_t DANCE_LIBRARY_SIZE;

#endif // __DANCE_LIBRARY_H__
