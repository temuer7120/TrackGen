/**
 * 主机跳舞控制模块
 */

#include "dance.h"
#include "host_main.h"

// ==================== 全局变量 ====================

static DanceContext_t g_dance_context;
static uint8_t g_dance_in_progress = 0;
static uint32_t g_dance_start_time = 0;
static uint32_t g_dance_current_frame = 0;
static uint32_t g_dance_frame_duration = 0;

// ==================== 初始化 ====================

void dance_init(void)
{
    memset(&g_dance_context, 0, sizeof(DanceContext_t));
    g_dance_in_progress = 0;
}

/**
 * 存储跳舞数据
 */
void store_dance_data(uint8_t* data, uint16_t len)
{
    if (len < sizeof(DanceHeader_t))
    {
        return;
    }
    
    memcpy(&g_dance_context.header, data, sizeof(DanceHeader_t));
    
    /* 解析帧数据 */
    uint16_t offset = sizeof(DanceHeader_t);
    g_dance_context.frame_count = g_dance_context.header.frame_count;
    
    for (uint16_t i = 0; i < g_dance_context.frame_count && offset < len; i++)
    {
        DanceFrameHeader_t* frame = (DanceFrameHeader_t*)(data + offset);
        g_dance_context.frames[i].duration_ms = READ_UINT32((uint8_t*)frame);
        g_dance_context.frames[i].blade_count = frame->blade_count;
        
        offset += sizeof(DanceFrameHeader_t);
        
        /* 解析叶片角度数据 */
        for (uint16_t j = 0; j < frame->blade_count && offset < len; j++)
        {
            BladeAngle_t* blade = (BladeAngle_t*)(data + offset);
            g_dance_context.frames[i].blade_angles[j].blade_id = blade->blade_id;
            g_dance_context.frames[i].blade_angles[j].blade_angle = blade->blade_angle;
            g_dance_context.frames[i].blade_angles[j].axis_angle = blade->axis_angle;
            
            offset += sizeof(BladeAngle_t);
        }
    }
}

/**
 * 启动跳舞
 */
void dance_execute(uint8_t dance_id, uint8_t sequence_id, uint32_t delay_ms)
{
    g_dance_in_progress = 1;
    g_dance_start_time = HAL_GetTick() + delay_ms;
    g_dance_current_frame = 0;
    
    printf("[Dance] 开始执行舞蹈 ID=%d, 序列=%d, 延迟=%ums\r\n", 
           dance_id, sequence_id, delay_ms);
}

/**
 * 停止跳舞
 */
void dance_stop(void)
{
    g_dance_in_progress = 0;
    printf("[Dance] 停止舞蹈\r\n");
}

/**
 * 更新跳舞状态
 */
void dance_update(void)
{
    if (!g_dance_in_progress)
    {
        return;
    }
    
    uint32_t current_time = HAL_GetTick();
    
    /* 检查是否在延迟期间 */
    if (current_time < g_dance_start_time)
    {
        return;
    }
    
    /* 计算当前帧 */
    uint32_t elapsed = current_time - g_dance_start_time;
    uint32_t accumulated = 0;
    
    for (uint16_t i = 0; i < g_dance_context.frame_count; i++)
    {
        accumulated += g_dance_context.frames[i].duration_ms;
        if (elapsed < accumulated)
        {
            g_dance_current_frame = i;
            g_dance_frame_duration = g_dance_context.frames[i].duration_ms;
            break;
        }
    }
    
    /* 检查是否播放完成 */
    if (accumulated >= elapsed + g_dance_context.frames[g_dance_context.frame_count - 1].duration_ms)
    {
        /* 检查是否重复 */
        if (g_dance_context.header.repeat > 0)
        {
            g_dance_context.header.repeat--;
            g_dance_start_time = current_time;
        }
        else if (g_dance_context.header.repeat == 0)
        {
            /* 无限循环 */
            g_dance_start_time = current_time;
        }
        else
        {
            /* 停止 */
            dance_stop();
        }
    }
}

/**
 * 启动跳舞定时器
 */
void start_dance_timer(uint32_t delay_ms)
{
    dance_execute(g_system_state.dance_id, g_system_state.sequence_id, delay_ms);
}

/**
 * 获取当前帧的叶片角度
 */
void get_current_dance_blade_angles(BladeAngle_t* angles, uint16_t* count)
{
    if (!g_dance_in_progress || g_dance_current_frame >= g_dance_context.frame_count)
    {
        *count = 0;
        return;
    }
    
    *count = g_dance_context.frames[g_dance_current_frame].blade_count;
    memcpy(angles, g_dance_context.frames[g_dance_current_frame].blade_angles, 
           (*count) * sizeof(BladeAngle_t));
}

/**
 * 是否正在跳舞
 */
uint8_t is_dance_in_progress(void)
{
    return g_dance_in_progress;
}

/**
 * 获取跳舞进度
 */
float get_dance_progress(void)
{
    if (!g_dance_in_progress)
    {
        return 0.0f;
    }
    
    return (float)g_dance_current_frame / g_dance_context.frame_count;
}
