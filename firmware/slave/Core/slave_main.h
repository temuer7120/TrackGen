/**
 * 从机固件头文件
 */

#ifndef __SLAVE_MAIN_H
#define __SLAVE_MAIN_H

#include <stdint.h>
#include <string.h>
#include <stdio.h>
#include <math.h>

// ==================== 硬件配置 ====================

/* RS485 */
#define RS485_DE_PIN          GPIO_PIN_0
#define RS485_DE_PORT         GPIOA

/* 叶面角步进电机 */
#define BLADE_PUL_PIN         GPIO_PIN_6
#define BLADE_PUL_PORT        GPIOB
#define BLADE_DIR_PIN         GPIO_PIN_7
#define BLADE_DIR_PORT        GPIOB

/* 叶轴角步进电机 */
#define AXIS_PUL_PIN          GPIO_PIN_8
#define AXIS_PUL_PORT         GPIOB
#define AXIS_DIR_PIN          GPIO_PIN_9
#define AXIS_DIR_PORT         GPIOB

/* LED */
#define LED_PIN               GPIO_PIN_13
#define LED_PORT              GPIOC

/* ADC */
#define ADC_PORT              GPIOA
#define V_SENSE_PIN           GPIO_PIN_0
#define V_SENSE_CHANNEL        ADC_CHANNEL_0
#define I_SENSE_PIN           GPIO_PIN_1
#define I_SENSE_CHANNEL        ADC_CHANNEL_1

/* 电压电流传感器比例 */
#define V_DIVIDER_RATIO       11.0f      // 电阻分压比例
#define CURRENT_SENSE_RATIO   0.066f     // 电流采样电阻 66mV/A

/* ID拨码开关 */
#define ID_BIT0_PIN           GPIO_PIN_0
#define ID_BIT1_PIN           GPIO_PIN_1
#define ID_BIT2_PIN           GPIO_PIN_2
#define ID_BIT3_PIN           GPIO_PIN_3
#define ID_BIT0_PORT          GPIOB
#define ID_BIT1_PORT          GPIOB
#define ID_BIT2_PORT          GPIOB
#define ID_BIT3_PORT          GPIOB

// ==================== 步进电机配置 ====================

#define STEPPER_DEFAULT_SPEED     500
#define STEPPER_MAX_SPEED         2000
#define STEPPER_MIN_SPEED         50

// ==================== 步进电机状态结构 ====================

typedef enum {
    DIRECTION_CCW = 0,  // 逆时针
    DIRECTION_CW = 1    // 顺时针
} StepperDirection_t;

typedef struct {
    int32_t position;           // 当前位置 (0.1度)
    int32_t target_position;    // 目标位置 (0.1度)
    uint16_t speed;              // 速度 (脉冲/秒)
    StepperDirection_t direction;
    uint8_t is_enabled;         // 是否启用
    uint8_t is_running;          // 是否正在运行
    uint8_t microstep;           // 微步细分
    uint32_t acceleration;      // 加速度
    uint8_t use_s_curve;        // 使用S曲线
} StepperState_t;

// ==================== 发电量数据结构 ====================

typedef struct {
    uint16_t voltage;           // 电压 (0.1V)
    uint16_t current;           // 电流 (0.1A)
    uint16_t power;             // 功率 (W)
    float energy_wh;             // 能量 (Wh)
    uint32_t sample_count;       // 采样次数
} PowerData_t;

// ==================== 跳舞状态 ====================

typedef struct {
    uint8_t is_playing;         // 是否正在播放
    uint16_t current_frame;     // 当前帧
    uint16_t total_frames;      // 总帧数
    int16_t repeat;             // 重复次数 (-1: 无限)
    uint32_t frame_start_time;  // 帧开始时间
    uint32_t current_duration;  // 当前帧时长
} DanceState_t;

// ==================== 全局变量声明 ====================

extern uint8_t g_slave_id;
extern uint8_t g_mode;
extern StepperState_t g_blade_motor;
extern StepperState_t g_axis_motor;
extern int16_t g_current_blade_angle;
extern int16_t g_current_axis_angle;
extern PowerData_t g_power_data;
extern DanceState_t g_dance_state;

// ==================== 函数声明 ====================

/* 步进电机 */
void stepper_init(void);
void stepper_reset(StepperState_t* motor);
void stepper_enable(StepperState_t* motor);
void stepper_disable(StepperState_t* motor);
void stepper_set_target(StepperState_t* motor, int32_t target_01deg);
void stepper_set_speed(StepperState_t* motor, uint16_t speed);
int32_t stepper_get_position(StepperState_t* motor);
uint8_t stepper_is_running(StepperState_t* motor);
void stepper_move_to(StepperState_t* motor, int32_t absolute_01deg);
void stepper_move(StepperState_t* motor, int32_t relative_01deg);
void stepper_step(StepperState_t* motor);
void stepper_set_microstep(StepperState_t* motor, uint8_t microstep);
void stepper_set_acceleration(StepperState_t* motor, uint32_t acceleration);
void stepper_enable_s_curve(StepperState_t* motor, uint8_t enable);
uint16_t stepper_calculate_s_curve_speed(StepperState_t* motor);

/* 步进电机控制 */
void set_blade_angle(int16_t angle_01deg);
void set_axis_angle(int16_t angle_01deg);
void stepper_update(void);

/* 发电量统计 */
void power_init(void);
void power_update(void);
void get_power_data(PowerData_t* data);
void reset_power_data(void);

/* 跳舞模式 */
void store_dance_data(uint8_t* data, uint16_t len);
void dance_update(void);
void start_dance(uint8_t dance_id, uint32_t start_delay_ms);
void stop_dance(void);

/* 通信 */
void send_status_to_host(void);
void send_power_to_host(void);
void handle_host_command(uint8_t* data, uint16_t len);
void handle_control(uint8_t* payload);
void handle_dance(uint8_t* payload, uint16_t len);

/* 工具 */
uint8_t read_slave_id(void);

/* LED控制 */
#define LED_ON()      HAL_GPIO_WritePin(LED_PORT, LED_PIN, GPIO_PIN_SET)
#define LED_OFF()     HAL_GPIO_WritePin(LED_PORT, LED_PIN, GPIO_PIN_RESET)
#define LED_TOGGLE()  HAL_GPIO_TogglePin(LED_PORT, LED_PIN)
#define LED_ERROR_ON() do { LED_OFF(); HAL_Delay(100); LED_ON(); HAL_Delay(100); } while(0)

#endif /* __SLAVE_MAIN_H */
