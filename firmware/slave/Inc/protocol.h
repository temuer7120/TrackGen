/**
 * 从机通信协议定义
 */

#ifndef __SLAVE_PROTOCOL_H
#define __SLAVE_PROTOCOL_H

#include <stdint.h>

// ==================== 地址定义 ====================

#define ADDR_BROADCAST    "00"   // 广播地址

// ==================== 消息类型 ====================

#define MSG_TYPE_CONTROL      0x01   // 控制指令
#define MSG_TYPE_STATUS        0x02   // 状态上报
#define MSG_TYPE_POWER_DATA    0x03   // 发电量数据
#define MSG_TYPE_DANCE         0x04   // 跳舞指令
#define MSG_TYPE_OTA           0x05   // OTA升级
#define MSG_TYPE_ACK           0x06   // 确认
#define MSG_TYPE_NACK          0x07   // 否认

// ==================== 控制命令 ====================

#define CMD_START              0x01   // 启动
#define CMD_STOP               0x02   // 停止
#define CMD_MAINTENANCE        0x03   // 维护模式
#define CMD_LOW_POWER          0x04   // 低功率
#define CMD_HIGH_POWER         0x05   // 高功率
#define CMD_DANCE              0x06   // 跳舞

// ==================== 错误码 ====================

#define ERR_NONE               0x00   // 无错误
#define ERR_CRC                0x01   // CRC校验错误
#define ERR_SEQUENCE           0x02   // 序列号错误
#define ERR_PARAM              0x03   // 参数错误
#define ERR_TIMEOUT            0x04   // 超时
#define ERR_BUSY               0x05   // 设备忙
#define ERR_INTERNAL           0x06   // 内部错误

// ==================== 数据结构 ====================

/**
 * 消息头
 */
typedef struct {
    uint8_t msg_type;           // 消息类型
    uint8_t from_id[2];         // 源地址
    uint8_t to_id[2];           // 目标地址
    uint32_t sequence;          // 序列号
    uint32_t timestamp;         // 时间戳 (秒)
    uint16_t payload_len;       // 数据长度
} MessageHeader_t;

/**
 * 控制数据
 */
typedef struct {
    uint8_t cmd;               // 命令
    uint8_t power_level;       // 功率等级
    uint16_t wind_speed;        // 风速 (0.1 m/s)
    uint16_t wind_direction;    // 风向 (度)
    uint8_t reserved[8];       // 保留
} ControlData_t;

/**
 * 状态数据
 */
typedef struct {
    uint8_t status;            // 状态
    uint32_t position;         // 位置 (0.1度)
    uint16_t blade_angle;      // 叶面角 (0.1度)
    uint16_t axis_angle;       // 叶轴角 (0.1度)
    uint16_t voltage;          // 电压 (0.1V)
    uint16_t current;          // 电流 (0.1A)
    uint16_t power;            // 功率 (W)
    uint8_t error_code;        // 错误码
} StatusData_t;

/**
 * 跳舞数据
 */
typedef struct {
    uint8_t dance_id;           // 跳舞ID
    uint8_t sequence_id;        // 动作序列ID
    uint32_t start_delay;       // 启动延迟 (ms)
    uint8_t repeat;            // 重复次数
} DanceData_t;

/**
 * 跳舞帧头
 */
typedef struct {
    uint32_t duration_ms;       // 本帧时长
    uint16_t blade_count;      // 叶片数量
} DanceFrameHeader_t;

/**
 * 叶片角度
 */
typedef struct {
    uint8_t blade_id;          // 叶片ID
    int16_t blade_angle;       // 叶面角 (0.1度)
    int16_t axis_angle;        // 叶轴角 (0.1度)
} BladeAngle_t;

/**
 * 发电量数据
 */
typedef struct {
    uint16_t voltage;          // 电压 (0.1V)
    uint16_t current;          // 电流 (0.1A)
    uint16_t power;            // 功率 (W)
    uint32_t energy_l;         // 能量低32位 (Wh * 100)
    uint32_t energy_h;         // 能量高32位
    uint32_t sample_count;     // 采样次数
} PowerData_t;

// ==================== 工具函数 ====================

/**
 * 打包消息头
 */
void pack_header(MessageHeader_t* header, uint8_t type, const char* from, 
                 const char* to, uint32_t seq, uint32_t time, uint16_t payload_len);

/**
 * 验证消息
 */
uint8_t verify_message(uint8_t* data, uint16_t len);

/**
 * 计算CRC16
 */
uint16_t calc_crc16(uint8_t* data, uint16_t len);

/**
 * 读取/写入16位值 (大端序)
 */
#define READ_UINT16(ptr)   (((uint16_t)(ptr)[0] << 8) | (ptr)[1])
#define WRITE_UINT16(ptr, val) do { (ptr)[0] = ((val) >> 8) & 0xFF; (ptr)[1] = (val) & 0xFF; } while(0)

/**
 * 读取/写入32位值 (大端序)
 */
#define READ_UINT32(ptr)   (((uint32_t)(ptr)[0] << 24) | ((uint32_t)(ptr)[1] << 16) | \
                            ((uint32_t)(ptr)[2] << 8) | (ptr)[3])
#define WRITE_UINT32(ptr, val) do { (ptr)[0] = ((val) >> 24) & 0xFF; (ptr)[1] = ((val) >> 16) & 0xFF; \
                                     (ptr)[2] = ((val) >> 8) & 0xFF; (ptr)[3] = (val) & 0xFF; } while(0)

#endif /* __SLAVE_PROTOCOL_H */
