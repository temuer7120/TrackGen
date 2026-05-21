/**
 * 主机固件头文件
 */

#ifndef __HOST_MAIN_H
#define __HOST_MAIN_H

#include <stdint.h>
#include <string.h>
#include <stdio.h>
#include <math.h>

// ==================== 硬件配置 ====================

/* RS485 */
#define RS485_DE_PIN          GPIO_PIN_0
#define RS485_DE_PORT         GPIOA

/* LoRa模块 */
#define LORA_RESET_PIN        GPIO_PIN_1
#define LORA_RESET_PORT       GPIOB

/* LED */
#define LED_GREEN_PIN         GPIO_PIN_0
#define LED_RED_PIN           GPIO_PIN_1
#define LED_PORT              GPIOC

/* MPU6050 */
#define MPU6050_INT_PIN       GPIO_PIN_4
#define MPU6050_INT_PORT      GPIOB

// ==================== 系统状态 ====================

typedef enum {
    MODE_STOPPED = 0,
    MODE_RUNNING = 1,
    MODE_MAINTENANCE = 2,
    MODE_LOW_POWER = 3,
    MODE_HIGH_POWER = 4,
    MODE_DANCING = 5
} SystemMode_t;

typedef struct {
    SystemMode_t mode;
    int16_t wind_speed;          // 风速 (0.1 m/s)
    int16_t wind_direction;      // 风向 (度)
    uint8_t power_level;         // 功率等级 (0-100%)
    uint8_t dance_id;            // 跳舞ID
    uint8_t sequence_id;         // 动作序列ID
    int32_t time_offset;         // 时间偏移
    float position_angle;        // 位置角度
} SystemState_t;

// ==================== 传感器数据 ====================

typedef struct {
    float accel_x, accel_y, accel_z;
    float gyro_x, gyro_y, gyro_z;
    float temp;
    int32_t position_angle;     // 计算出的位置角度
    uint32_t last_update;
} MPU6050Data_t;

// ==================== 电池/电源 ====================

typedef struct {
    uint16_t voltage;           // 电压 mV
    uint8_t level;              // 电量百分比
    uint8_t charging;            // 充电状态
    int16_t temperature;        // 温度 (0.1度)
} BatteryStatus_t;

// ==================== 全局变量声明 ====================

extern SystemState_t g_system_state;
extern uint32_t g_sequence;
extern uint32_t g_last_heartbeat;
extern uint8_t g_blade_count;

// ==================== 函数声明 ====================

/* 协议处理 */
void handle_server_command(uint8_t* data, uint16_t len);
void handle_control_command(uint8_t* payload);
void handle_dance_command(uint8_t* payload, uint16_t len);
void handle_time_sync(uint8_t* payload);

/* 通信函数 */
void send_ack(uint32_t seq);
void send_nack(uint32_t seq, uint8_t error);
void broadcast_to_slaves(uint8_t cmd, uint8_t* data, uint16_t len);
void send_heartbeat(void);
void send_status_to_server(void);

/* LoRa模块 */
void lora_init(UART_HandleTypeDef* huart);
void lora_send(uint8_t* data, uint16_t len);
uint16_t lora_receive(uint8_t* buffer, uint16_t max_len);
uint8_t lora_data_available(void);
uint8_t get_signal_strength(void);

/* RS485总线 */
void rs485_init(UART_HandleTypeDef* huart);
void rs485_send(uint8_t* data, uint16_t len);
uint16_t rs485_receive(uint8_t* buffer, uint16_t max_len);
uint8_t rs485_data_available(void);
void handle_slave_data(uint8_t* data, uint16_t len);

/* MPU6050 */
void mpu6050_init(I2C_HandleTypeDef* hi2c);
void mpu6050_update(void);
int32_t mpu6050_get_position(void);
float mpu6050_get_heading(void);

/* 加密 */
void crypto_init(void);
uint8_t* get_session_key(void);
void set_session_key(uint8_t* key);
uint16_t calc_crc16(uint8_t* data, uint16_t len);

/* 跳舞控制 */
void dance_init(void);
void dance_execute(uint8_t dance_id, uint8_t sequence_id, uint32_t delay_ms);
void dance_stop(void);
void dance_update(void);
void start_dance_timer(uint32_t delay_ms);
void store_dance_data(uint8_t* data, uint16_t len);

/* 系统状态 */
void calculate_blade_angles(void);
uint16_t get_battery_level(void);
int16_t get_temperature(void);
uint16_t get_voltage(void);
uint16_t get_current(void);
uint16_t get_power(void);
uint8_t get_error_code(void);
int16_t get_blade_angle(void);
int16_t get_axis_angle(void);

/* LED控制 */
#define LED_GREEN_ON()   HAL_GPIO_WritePin(LED_PORT, LED_GREEN_PIN, GPIO_PIN_SET)
#define LED_GREEN_OFF()  HAL_GPIO_WritePin(LED_PORT, LED_GREEN_PIN, GPIO_PIN_RESET)
#define LED_GREEN_TOGGLE() HAL_GPIO_TogglePin(LED_PORT, LED_GREEN_PIN)
#define LED_RED_ON()     HAL_GPIO_WritePin(LED_PORT, LED_RED_PIN, GPIO_PIN_SET)
#define LED_RED_OFF()    HAL_GPIO_WritePin(LED_PORT, LED_RED_PIN, GPIO_PIN_RESET)
#define LED_RED_TOGGLE() HAL_GPIO_TogglePin(LED_PORT, LED_RED_PIN)
#define LED_TOGGLE()     LED_GREEN_TOGGLE()
#define LED_ERROR_ON()   LED_RED_ON()

#endif /* __HOST_MAIN_H */
