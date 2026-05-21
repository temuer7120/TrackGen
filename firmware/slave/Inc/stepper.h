/**
 * 步进电机驱动头文件
 */

#ifndef __STEPPER_H
#define __STEPPER_H

#include <stdint.h>

// ==================== 步进电机类型 ====================

typedef enum {
    DIRECTION_CCW = 0,  // 逆时针
    DIRECTION_CW = 1    // 顺时针
} StepperDirection_t;

typedef struct {
    int32_t position;           // 当前位置
    int32_t target_position;    // 目标位置
    uint16_t speed;             // 速度
    StepperDirection_t direction;
    uint8_t is_enabled;         // 是否启用
    uint8_t is_running;         // 是否正在运行
    uint8_t microstep;          // 微步细分
    uint32_t acceleration;      // 加速度
    uint8_t use_s_curve;        // 使用S曲线
} StepperState_t;

// ==================== 步进电机配置 ====================

#define STEPPER_DEFAULT_SPEED     500
#define STEPPER_MAX_SPEED         2000
#define STEPPER_MIN_SPEED         50

// ==================== 函数声明 ====================

void stepper_init(void);
void stepper_reset(StepperState_t* motor);
void stepper_enable(StepperState_t* motor);
void stepper_disable(StepperState_t* motor);
void stepper_set_target(StepperState_t* motor, int32_t target);
void stepper_set_speed(StepperState_t* motor, uint16_t speed);
int32_t stepper_get_position(StepperState_t* motor);
uint8_t stepper_is_running(StepperState_t* motor);
void stepper_move_to(StepperState_t* motor, int32_t absolute);
void stepper_move(StepperState_t* motor, int32_t relative);
void stepper_step(StepperState_t* motor);
void stepper_set_microstep(StepperState_t* motor, uint8_t microstep);
void stepper_set_acceleration(StepperState_t* motor, uint32_t acceleration);
void stepper_enable_s_curve(StepperState_t* motor, uint8_t enable);
uint16_t stepper_calculate_s_curve_speed(StepperState_t* motor);

#endif /* __STEPPER_H */
