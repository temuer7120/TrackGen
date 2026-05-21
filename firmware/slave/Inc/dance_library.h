/**
 * 跳舞动作库头文件
 * 
 * 包含10套预设跳舞动作及动作序列
 */

#ifndef __DANCE_LIBRARY_H
#define __DANCE_LIBRARY_H

#include <stdint.h>

// ==================== 跳舞动作ID ====================

typedef enum {
    DANCE_WAVE = 1,           // 波浪
    DANCE_SYNC = 2,            // 同步
    DANCE_CLAP = 3,            // 拍手
    DANCE_SPIN = 4,            // 旋转
    DANCE_HEART = 5,          // 心形
    DANCE_CIRCLE = 6,          // 圆形
    DANCE_WAVE_HAND = 7,       // 招手
    DANCE_BREATH = 8,          // 呼吸
    DANCE_FLASH = 9,           // 闪烁
    DANCE_RANDOM = 10          // 随机
} DanceID_t;

// ==================== 动作序列结构 ====================

typedef struct {
    uint8_t action_id;        // 动作ID
    uint16_t duration_ms;      // 持续时间 (毫秒)
    int16_t blade_angle;       // 叶面角 (0.1度)
    int16_t axis_angle;        // 叶轴角 (0.1度)
    uint8_t repeat;            // 重复次数
} DanceAction_t;

// ==================== 动作库声明 ====================

extern const DanceAction_t DANCE_LIB_WAVE[];
extern const uint16_t DANCE_LIB_WAVE_COUNT;

extern const DanceAction_t DANCE_LIB_SYNC[];
extern const uint16_t DANCE_LIB_SYNC_COUNT;

extern const DanceAction_t DANCE_LIB_CLAP[];
extern const uint16_t DANCE_LIB_CLAP_COUNT;

extern const DanceAction_t DANCE_LIB_SPIN[];
extern const uint16_t DANCE_LIB_SPIN_COUNT;

extern const DanceAction_t DANCE_LIB_HEART[];
extern const uint16_t DANCE_LIB_HEART_COUNT;

extern const DanceAction_t DANCE_LIB_CIRCLE[];
extern const uint16_t DANCE_LIB_CIRCLE_COUNT;

extern const DanceAction_t DANCE_LIB_WAVE_HAND[];
extern const uint16_t DANCE_LIB_WAVE_HAND_COUNT;

extern const DanceAction_t DANCE_LIB_BREATH[];
extern const uint16_t DANCE_LIB_BREATH_COUNT;

extern const DanceAction_t DANCE_LIB_FLASH[];
extern const uint16_t DANCE_LIB_FLASH_COUNT;

extern const DanceAction_t DANCE_LIB_RANDOM[];
extern const uint16_t DANCE_LIB_RANDOM_COUNT;

// ==================== 函数声明 ====================

/**
 * 根据ID获取动作库
 */
const DanceAction_t* get_dance_library(uint8_t dance_id, uint16_t* count);

/**
 * 获取动作库名称
 */
const char* get_dance_name(uint8_t dance_id);

#endif /* __DANCE_LIBRARY_H */
