/**
 * MPU6050陀螺仪驱动
 */

#include "mpu6050.h"
#include "host_main.h"

// ==================== 全局变量 ====================

static I2C_HandleTypeDef* g_mpu6050_i2c;
static MPU6050Data_t g_mpu6050_data;
static float g_position_angle = 0;  // 计算出的位置角度

// ==================== I2C地址 ====================

#define MPU6050_ADDR       0x68 << 1

// ==================== 寄存器 ====================

#define MPU6050_PWR_MGMT_1     0x6B
#define MPU6050_PWR_MGMT_2     0x6C
#define MPU6050_SMPLRT_DIV     0x19
#define MPU6050_CONFIG         0x1A
#define MPU6050_GYRO_CONFIG    0x1B
#define MPU6050_ACCEL_CONFIG   0x1C
#define MPU6050_INT_ENABLE     0x38
#define MPU6050_INT_STATUS     0x3A
#define MPU6050_ACCEL_XOUT_H   0x3B
#define MPU6050_ACCEL_YOUT_H   0x3D
#define MPU6050_ACCEL_ZOUT_H   0x3F
#define MPU6050_GYRO_XOUT_H    0x43
#define MPU6050_GYRO_YOUT_H    0x45
#define MPU6050_GYRO_ZOUT_H    0x47

// ==================== 初始化 ====================

void mpu6050_init(I2C_HandleTypeDef* hi2c)
{
    g_mpu6050_i2c = hi2c;
    
    /* 唤醒MPU6050 */
    uint8_t data[2];
    data[0] = MPU6050_PWR_MGMT_1;
    data[1] = 0x00;  // 唤醒
    HAL_I2C_Master_Transmit(hi2c, MPU6050_ADDR, data, 2, 100);
    
    /* 设置采样率 1kHz / (1 + 0) = 1kHz */
    data[0] = MPU6050_SMPLRT_DIV;
    data[1] = 0x00;
    HAL_I2C_Master_Transmit(hi2c, MPU6050_ADDR, data, 2, 100);
    
    /* 配置DLPF 44Hz */
    data[0] = MPU6050_CONFIG;
    data[1] = 0x03;
    HAL_I2C_Master_Transmit(hi2c, MPU6050_ADDR, data, 2, 100);
    
    /* 设置陀螺仪量程 ±250°/s */
    data[0] = MPU6050_GYRO_CONFIG;
    data[1] = 0x00;
    HAL_I2C_Master_Transmit(hi2c, MPU6050_ADDR, data, 2, 100);
    
    /* 设置加速度计量程 ±2g */
    data[0] = MPU6050_ACCEL_CONFIG;
    data[1] = 0x00;
    HAL_I2C_Master_Transmit(hi2c, MPU6050_ADDR, data, 2, 100);
    
    /* 启用数据就绪中断 */
    data[0] = MPU6050_INT_ENABLE;
    data[1] = 0x01;
    HAL_I2C_Master_Transmit(hi2c, MPU6050_ADDR, data, 2, 100);
    
    /* 初始化数据 */
    memset(&g_mpu6050_data, 0, sizeof(MPU6050Data_t));
    g_position_angle = 0;
}

// ==================== 读取数据 ====================

static void mpu6050_read_raw(int16_t* accel, int16_t* gyro)
{
    uint8_t buffer[14];
    uint8_t reg = MPU6050_ACCEL_XOUT_H;
    
    HAL_I2C_Master_Transmit(g_mpu6050_i2c, MPU6050_ADDR, &reg, 1, 100);
    HAL_I2C_Master_Receive(g_mpu6050_i2c, MPU6050_ADDR, buffer, 14, 100);
    
    /* 解析数据 */
    accel[0] = (int16_t)((buffer[0] << 8) | buffer[1]);
    accel[1] = (int16_t)((buffer[2] << 8) | buffer[3]);
    accel[2] = (int16_t)((buffer[4] << 8) | buffer[5]);
    
    /* 温度 */
    /* int16_t temp = (int16_t)((buffer[6] << 8) | buffer[7]); */
    
    gyro[0] = (int16_t)((buffer[8] << 8) | buffer[9]);
    gyro[1] = (int16_t)((buffer[10] << 8) | buffer[11]);
    gyro[2] = (int16_t)((buffer[12] << 8) | buffer[13]);
}

// ==================== 更新数据 ====================

void mpu6050_update(void)
{
    int16_t accel[3], gyro[3];
    uint32_t now = HAL_GetTick();
    
    /* 读取原始数据 */
    mpu6050_read_raw(accel, gyro);
    
    /* 转换为物理量 */
    g_mpu6050_data.accel_x = accel[0] / 16384.0f * 9.81f;
    g_mpu6050_data.accel_y = accel[1] / 16384.0f * 9.81f;
    g_mpu6050_data.accel_z = accel[2] / 16384.0f * 9.81f;
    
    g_mpu6050_data.gyro_x = gyro[0] / 131.0f;  // °/s
    g_mpu6050_data.gyro_y = gyro[1] / 131.0f;
    g_mpu6050_data.gyro_z = gyro[2] / 131.0f;
    
    /* 计算位置角度 (积分角速度) */
    float dt = (now - g_mpu6050_data.last_update) / 1000.0f;
    
    if (dt > 0 && dt < 1.0f)
    {
        /* 积分Z轴角速度得到水平面角度 */
        g_position_angle += g_mpu6050_data.gyro_z * dt;
        
        /* 归一化到 0-360° */
        while (g_position_angle < 0) g_position_angle += 360;
        while (g_position_angle >= 360) g_position_angle -= 360;
    }
    
    g_mpu6050_data.last_update = now;
    g_mpu6050_data.position_angle = (int32_t)(g_position_angle * 10);  // 0.1度
}

// ==================== 获取位置角度 ====================

int32_t mpu6050_get_position(void)
{
    return g_mpu6050_data.position_angle;
}

// ==================== 获取航向角 ====================

float mpu6050_get_heading(void)
{
    return g_position_angle;
}

// ==================== 获取原始数据 ====================

const MPU6050Data_t* mpu6050_get_data(void)
{
    return &g_mpu6050_data;
}
