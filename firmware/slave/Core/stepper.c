/**
 * 步进电机驱动
 */

#include "stepper.h"

// ==================== 步进电机基础函数 ====================

/**
 * 重置步进电机状态
 */
void stepper_reset(StepperState_t* motor)
{
    motor->position = 0;
    motor->target_position = 0;
    motor->speed = STEPPER_DEFAULT_SPEED;
    motor->direction = DIRECTION_CW;
    motor->is_enabled = 1;
    motor->is_running = 0;
}

/**
 * 启用步进电机
 */
void stepper_enable(StepperState_t* motor)
{
    motor->is_enabled = 1;
}

/**
 * 禁用步进电机
 */
void stepper_disable(StepperState_t* motor)
{
    motor->is_enabled = 0;
}

/**
 * 设置目标位置 (单位: 0.1度)
 */
void stepper_set_target(StepperState_t* motor, int32_t target_01deg)
{
    motor->target_position = target_01deg;
}

/**
 * 设置电机速度
 */
void stepper_set_speed(StepperState_t* motor, uint16_t speed)
{
    motor->speed = speed;
}

/**
 * 获取当前位置 (单位: 0.1度)
 */
int32_t stepper_get_position(StepperState_t* motor)
{
    return motor->position;
}

/**
 * 是否正在运行
 */
uint8_t stepper_is_running(StepperState_t* motor)
{
    return motor->position != motor->target_position;
}

/**
 * 移动到绝对位置
 */
void stepper_move_to(StepperState_t* motor, int32_t absolute_01deg)
{
    motor->target_position = absolute_01deg;
}

/**
 * 移动相对距离
 */
void stepper_move(StepperState_t* motor, int32_t relative_01deg)
{
    motor->target_position += relative_01deg;
}

/**
 * 步进一步
 */
void stepper_step(StepperState_t* motor)
{
    if (motor->is_enabled)
    {
        motor->position += (motor->direction == DIRECTION_CW) ? 1 : -1;
        motor->is_running = 1;
    }
}

// ==================== 微步控制 ====================

/**
 * 设置微步细分
 */
void stepper_set_microstep(StepperState_t* motor, uint8_t microstep)
{
    motor->microstep = microstep;
}

// ==================== 加减速控制 ====================

/**
 * 设置加减速曲线参数
 */
void stepper_set_acceleration(StepperState_t* motor, uint32_t acceleration)
{
    motor->acceleration = acceleration;
}

/**
 * 设置是否使用S曲线
 */
void stepper_enable_s_curve(StepperState_t* motor, uint8_t enable)
{
    motor->use_s_curve = enable;
}

/**
 * 计算S曲线速度
 */
uint16_t stepper_calculate_s_curve_speed(StepperState_t* motor)
{
    int32_t distance_to_target = motor->target_position - motor->position;
    uint32_t abs_distance = abs(distance_to_target);
    
    /* 简单S曲线实现 */
    if (abs_distance < motor->acceleration)
    {
        /* 减速区域 */
        return motor->speed - (motor->speed * (motor->acceleration - abs_distance) / motor->acceleration);
    }
    
    return motor->speed;
}
