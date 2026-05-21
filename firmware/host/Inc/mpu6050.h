/**
 * MPU6050陀螺仪头文件
 */

#ifndef __MPU6050_H
#define __MPU6050_H

#include <stdint.h>
#include "stm32f4xx_hal.h"

// ==================== MPU6050数据结构 ====================

typedef struct {
    float accel_x, accel_y, accel_z;  // 加速度 m/s²
    float gyro_x, gyro_y, gyro_z;     // 角速度 °/s
    float temp;                       // 温度
    int32_t position_angle;           // 计算出的位置角度 (0.1度)
    uint32_t last_update;             // 上次更新时间
} MPU6050Data_t;

// ==================== 函数声明 ====================

void mpu6050_init(I2C_HandleTypeDef* hi2c);
void mpu6050_update(void);
int32_t mpu6050_get_position(void);
float mpu6050_get_heading(void);
const MPU6050Data_t* mpu6050_get_data(void);

#endif /* __MPU6050_H */
