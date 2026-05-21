/**
 * 从机跳舞控制头文件
 */

#ifndef __SLAVE_DANCE_H
#define __SLAVE_DANCE_H

#include <stdint.h>
#include "dance_library.h"

// ==================== 从机跳舞状态 ====================

typedef struct {
    uint8_t is_playing;         // 是否正在播放
    uint16_t current_frame;     // 当前帧
    uint16_t total_frames;      // 总帧数
    int16_t repeat;            // 重复次数 (-1: 无限)
    uint32_t frame_start_time;  // 帧开始时间 (ms)
    uint32_t current_duration;  // 当前帧时长 (ms)
} SlaveDanceState_t;

// ==================== 函数声明 ====================

void slave_dance_init(void);
void slave_dance_start(uint8_t dance_id, uint32_t start_delay_ms);
void slave_dance_stop(void);
void slave_dance_update(void);

#endif /* __SLAVE_DANCE_H */
