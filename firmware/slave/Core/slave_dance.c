/**
 * 从机跳舞控制模块
 */

#include "slave_dance.h"
#include "slave_main.h"
#include "dance_library.h"

// ==================== 全局变量 ====================

static SlaveDanceState_t g_slave_dance_state;
static const DanceAction_t* g_current_dance = 0;
static uint16_t g_current_dance_count = 0;

// ==================== 函数实现 ====================

void slave_dance_init(void)
{
    memset(&g_slave_dance_state, 0, sizeof(SlaveDanceState_t));
}

/**
 * 开始跳舞
 */
void slave_dance_start(uint8_t dance_id, uint32_t start_delay_ms)
{
    /* 获取动作库 */
    g_current_dance = get_dance_library(dance_id, &g_current_dance_count);
    
    if (g_current_dance == 0 || g_current_dance_count == 0)
    {
        printf("[Slave Dance] 动作库为空 ID=%d\r\n", dance_id);
        return;
    }
    
    g_slave_dance_state.is_playing = 1;
    g_slave_dance_state.current_frame = 0;
    g_slave_dance_state.total_frames = g_current_dance_count;
    g_slave_dance_state.repeat = -1;  // 默认无限循环
    g_slave_dance_state.frame_start_time = HAL_GetTick() + start_delay_ms;
    g_slave_dance_state.current_duration = g_current_dance[0].duration_ms;
    
    printf("[Slave Dance] 开始跳舞 ID=%d 帧数=%d\r\n", dance_id, g_current_dance_count);
}

/**
 * 停止跳舞
 */
void slave_dance_stop(void)
{
    g_slave_dance_state.is_playing = 0;
    printf("[Slave Dance] 停止\r\n");
}

/**
 * 更新跳舞状态
 */
void slave_dance_update(void)
{
    if (!g_slave_dance_state.is_playing || g_current_dance == 0)
    {
        return;
    }
    
    uint32_t current_time = HAL_GetTick();
    
    /* 检查延迟 */
    if (current_time < g_slave_dance_state.frame_start_time - 
        g_slave_dance_state.current_duration)
    {
        return;
    }
    
    /* 检查是否需要切换帧 */
    if (current_time >= g_slave_dance_state.frame_start_time)
    {
        /* 切换到下一帧 */
        g_slave_dance_state.current_frame++;
        
        if (g_slave_dance_state.current_frame >= g_slave_dance_state.total_frames)
        {
            /* 检查重复 */
            if (g_slave_dance_state.repeat > 0)
            {
                g_slave_dance_state.repeat--;
                g_slave_dance_state.current_frame = 0;
            }
            else if (g_slave_dance_state.repeat == 0)
            {
                /* 无限循环 */
                g_slave_dance_state.current_frame = 0;
            }
            else
            {
                /* 停止 */
                slave_dance_stop();
                return;
            }
        }
        
        /* 设置下一帧参数 */
        const DanceAction_t* action = &g_current_dance[g_slave_dance_state.current_frame];
        set_blade_angle(action->blade_angle);
        set_axis_angle(action->axis_angle);
        g_slave_dance_state.current_duration = action->duration_ms;
        g_slave_dance_state.frame_start_time = current_time;
    }
}
