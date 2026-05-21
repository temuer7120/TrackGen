/**
 * 主机跳舞控制头文件
 */

#ifndef __HOST_DANCE_H
#define __HOST_DANCE_H

#include <stdint.h>

// ==================== 跳舞数据结构 ====================

#define MAX_DANCE_FRAMES  256
#define MAX_BLADES_PER_FRAME 100

/**
 * 跳舞动作库头部
 */
typedef struct {
    uint8_t magic[4];          // 魔数 "DANC"
    uint8_t version;           // 版本
    uint8_t dance_id;          // 舞蹈ID
    uint8_t sequence_id;       // 序列ID
    uint16_t frame_count;     // 帧数
    int16_t repeat;           // 重复次数 (-1: 无限)
    uint32_t total_duration;   // 总时长 (ms)
} DanceHeader_t;

/**
 * 跳舞帧头部
 */
typedef struct {
    uint32_t duration_ms;      // 本帧时长
    uint16_t blade_count;      // 叶片数量
} DanceFrameHeader_t;

/**
 * 叶片角度
 */
typedef struct {
    uint8_t blade_id;         // 叶片ID
    int16_t blade_angle;      // 叶面角 (0.1度)
    int16_t axis_angle;       // 叶轴角 (0.1度)
} BladeAngle_t;

/**
 * 跳舞帧
 */
typedef struct {
    uint32_t duration_ms;
    uint16_t blade_count;
    BladeAngle_t blade_angles[MAX_BLADES_PER_FRAME];
} DanceFrame_t;

/**
 * 跳舞上下文
 */
typedef struct {
    DanceHeader_t header;
    DanceFrame_t frames[MAX_DANCE_FRAMES];
    uint16_t frame_count;
} DanceContext_t;

// ==================== 函数声明 ====================

void dance_init(void);
void store_dance_data(uint8_t* data, uint16_t len);
void dance_execute(uint8_t dance_id, uint8_t sequence_id, uint32_t delay_ms);
void dance_stop(void);
void dance_update(void);
void start_dance_timer(uint32_t delay_ms);
void get_current_dance_blade_angles(BladeAngle_t* angles, uint16_t* count);
uint8_t is_dance_in_progress(void);
float get_dance_progress(void);

#endif /* __HOST_DANCE_H */
