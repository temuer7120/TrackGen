/**
 * 轨道式风力发电机控制系统 - 通信协议定义
 * 
 * 协议版本: v1.0
 * 文档编号: PROTOCOL-001
 */

// ==================== 消息类型 ====================

/**
 * 消息类型枚举
 */
typedef enum {
    MSG_TYPE_CONTROL = 0x01,      // 控制指令
    MSG_TYPE_STATUS = 0x02,        // 状态上报
    MSG_TYPE_HEARTBEAT = 0x03,    // 心跳
    MSG_TYPE_SYNC_TIME = 0x04,    // 时间同步
    MSG_TYPE_DANCE = 0x05,        // 跳舞指令
    MSG_TYPE_POWER_DATA = 0x06,    // 发电量数据
    MSG_TYPE_OTA = 0x07,          // OTA升级
    MSG_TYPE_ACK = 0x08,          // 确认应答
    MSG_TYPE_NACK = 0x09,         // 否认应答
    MSG_TYPE_ERROR = 0x0A,        // 错误报告
    MSG_TYPE_POSITION = 0x0B,      // 位置同步
} MessageType_e;

// ==================== 控制指令 ====================

/**
 * 控制指令枚举
 */
typedef enum {
    CMD_START = 0x01,             // 启动运行
    CMD_STOP = 0x02,              // 停止运行
    CMD_MAINTENANCE = 0x03,       // 维护模式
    CMD_LOW_POWER = 0x04,         // 低功率运行
    CMD_HIGH_POWER = 0x05,        // 高功率运行
    CMD_DANCE = 0x06,             // 跳舞模式
    CMD_SYNC = 0x07,              // 同步参数
    CMD_RESET = 0x08,             // 复位
} ControlCmd_e;

// ==================== 系统状态 ====================

/**
 * 系统状态枚举
 */
typedef enum {
    STATUS_OFFLINE = 0x00,        // 离线
    STATUS_ONLINE = 0x01,        // 在线
    STATUS_RUNNING = 0x02,        // 运行中
    STATUS_STOPPED = 0x03,        // 已停止
    STATUS_MAINTENANCE = 0x04,   // 维护中
    STATUS_ERROR = 0x05,          // 错误状态
    STATUS_DANCING = 0x06,        // 跳舞模式
} SystemStatus_e;

// ==================== 错误码 ====================

/**
 * 错误码枚举
 */
typedef enum {
    ERR_NONE = 0x00,              // 无错误
    ERR_TIMEOUT = 0x01,           // 超时
    ERR_CRC = 0x02,               // CRC校验错误
    ERR_SEQUENCE = 0x03,          // 序列号错误
    ERR_ENCRYPT = 0x04,           // 加密错误
    ERR_DECRYPT = 0x05,           // 解密错误
    ERR_AUTH = 0x06,              // 认证失败
    ERR_PARAM = 0x07,              // 参数错误
    ERR_MOTOR = 0x08,             // 电机故障
    ERR_POWER = 0x09,             // 电源故障
    ERR_COMM = 0x0A,              // 通信故障
} ErrorCode_e;

// ==================== 消息结构 ====================

/**
 * 消息头结构 (16字节)
 */
typedef struct {
    uint8_t start_code[2];         // 起始码: 0xAA 0x55
    uint8_t protocol_ver;         // 协议版本
    uint8_t msg_type;             // 消息类型
    uint8_t from_id[2];           // 源地址 (ASCII: "00", "01"...)
    uint8_t to_id[2];             // 目标地址 (ASCII: "00", "01"...)
    uint8_t sequence[4];           // 序列号 (4字节)
    uint8_t timestamp[4];         // 时间戳 (4字节, Unix秒)
    uint8_t length[2];            // 数据长度 (2字节)
    uint8_t crc16[2];             // CRC16校验
} __attribute__((packed)) MessageHeader_t;

/**
 * 控制指令数据结构
 */
typedef struct {
    uint8_t cmd;                  // 指令类型
    uint8_t wind_speed[2];        // 风速 (单位: 0.1m/s)
    uint8_t wind_direction[2];    // 风向 (单位: 0.1°)
    uint8_t power_level;          // 功率等级 (0-100)
    uint8_t reserved[8];          // 保留
} __attribute__((packed)) ControlData_t;

/**
 * 跳舞指令数据结构
 */
typedef struct {
    uint8_t dance_id;             // 舞蹈ID
    uint8_t sequence_id;          // 序列ID
    uint8_t start_delay[4];       // 启动延迟 (ms)
    uint8_t repeat;               // 重复次数 (0=无限)
    uint8_t frame_count;          // 帧数量
    uint8_t reserved[5];         // 保留
} __attribute__((packed)) DanceData_t;

/**
 * 跳舞帧数据结构
 */
typedef struct {
    uint8_t frame_id;             // 帧ID
    uint8_t duration[2];          // 持续时间 (ms)
    uint8_t easing;               // 缓动函数 (0=linear, 1=ease-in, 2=ease-out, 3=ease-in-out)
    uint8_t blade_count;          // 叶片数量
    // 后续为每个叶片的角度数据
} __attribute__((packed)) DanceFrame_t;

/**
 * 状态上报数据结构
 */
typedef struct {
    uint8_t status;               // 系统状态
    uint8_t position[4];          // 当前位置 (mm)
    uint8_t blade_angle[2];       // 叶面角 (0.1°)
    uint8_t axis_angle[2];        // 叶轴角 (0.1°)
    uint8_t voltage[2];           // 电压 (0.1V)
    uint8_t current[2];           // 电流 (0.1A)
    uint8_t power[2];            // 瞬时功率 (W)
    uint8_t error_code;           // 错误码
    uint8_t reserved[4];         // 保留
} __attribute__((packed)) StatusData_t;

/**
 * 心跳数据结构
 */
typedef struct {
    uint8_t status;               // 设备状态
    uint8_t battery;              // 电池电量 (%)
    uint8_t signal;               // 信号强度 (0-100)
    uint8_t temperature[2];       // 温度 (0.1°C)
    uint8_t uptime[4];           // 运行时间 (秒)
} __attribute__((packed)) HeartbeatData_t;

// ==================== 宏定义 ====================

// 协议常量
#define PROTOCOL_VERSION         0x10        // v1.0
#define START_CODE_HIGH          0xAA
#define START_CODE_LOW           0x55
#define MAX_BLADE_COUNT          100         // 最大叶片数
#define FRAME_MAX_BLADES         50          // 每帧最大叶片数
#define HEARTBEAT_INTERVAL_MS    5000        // 心跳间隔 5秒
#define HEARTBEAT_TIMEOUT_MS     30000       // 心跳超时 30秒

// 地址定义
#define ADDR_SERVER              "FF"        // 服务器地址
#define ADDR_BROADCAST           "00"        // 广播地址
#define ADDR_HOST                "00"        // 主机地址

// 缓动函数
#define EASING_LINEAR            0
#define EASING_EASE_IN           1
#define EASING_EASE_OUT          2
#define EASING_EASE_IN_OUT       3

// ==================== 加密定义 ====================

/**
 * 加密配置
 */
#define CRYPTO_ALGORITHM         AES_128_CBC
#define CRYPTO_KEY_LENGTH        16          // 128位
#define CRYPTO_IV_LENGTH         16
#define CRYPTO_MAC_LENGTH        16          // HMAC-MD5

/**
 * 安全时间窗口 (秒)
 */
#define TIME_WINDOW_SEC          30

// ==================== 消息打包/解包函数 ====================

/**
 * 打包消息头
 * @param header 消息头指针
 * @param type 消息类型
 * @param from 源地址
 * @param to 目标地址
 * @param seq 序列号
 * @param timestamp 时间戳
 * @param data_len 数据长度
 */
void protocol_pack_header(MessageHeader_t* header, 
                          MessageType_e type,
                          const char* from,
                          const char* to,
                          uint32_t seq,
                          uint32_t timestamp,
                          uint16_t data_len);

/**
 * 解包消息头
 * @param data 原始数据
 * @param header 消息头指针
 * @return 0成功, -1失败
 */
int protocol_unpack_header(const uint8_t* data, MessageHeader_t* header);

/**
 * 计算CRC16
 * @param data 数据
 * @param len 长度
 * @return CRC16值
 */
uint16_t protocol_calc_crc16(const uint8_t* data, uint16_t len);

/**
 * 计算HMAC-MD5
 * @param data 数据
 * @param len 长度
 * @param key 密钥
 * @param mac 输出MAC
 */
void protocol_calc_hmac_md5(const uint8_t* data, uint16_t len, 
                             const uint8_t* key, uint8_t* mac);

// ==================== 协议常量字符串 ====================

#ifdef PROTOCOL_STRING

const char* MSG_TYPE_STR[] = {
    "RESERVED",
    "CONTROL",
    "STATUS",
    "HEARTBEAT",
    "SYNC_TIME",
    "DANCE",
    "POWER_DATA",
    "OTA",
    "ACK",
    "NACK",
    "ERROR",
    "POSITION"
};

const char* CMD_STR[] = {
    "RESERVED",
    "START",
    "STOP",
    "MAINTENANCE",
    "LOW_POWER",
    "HIGH_POWER",
    "DANCE",
    "SYNC",
    "RESET"
};

const char* STATUS_STR[] = {
    "OFFLINE",
    "ONLINE",
    "RUNNING",
    "STOPPED",
    "MAINTENANCE",
    "ERROR",
    "DANCING"
};

const char* ERROR_STR[] = {
    "NONE",
    "TIMEOUT",
    "CRC",
    "SEQUENCE",
    "ENCRYPT",
    "DECRYPT",
    "AUTH",
    "PARAM",
    "MOTOR",
    "POWER",
    "COMM"
};

#endif // PROTOCOL_STRING
