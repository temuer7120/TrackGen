/**
 * 轨道式风力发电机 - 从机固件主程序
 * 
 * 硬件: STM32F103C8T6
 * 功能: 电机控制 + 发电量统计 + RS485通信
 */

#include "main.h"
#include "protocol.h"
#include "rs485.h"
#include "stepper.h"
#include "power.h"

// ==================== 常量定义 ====================

#define SLAVE_ADDR         (g_slave_id)           // 从机地址
#define ADDR_HOST          "00"                    // 主机地址

// 步进电机配置
#define STEPPER_BLADE_PULSE_PER_REV   (200 * 16)  // 细分后每转脉冲数
#define STEPPER_AXIS_PULSE_PER_REV    (200 * 16)
#define STEPPER_MAX_SPEED             1000         // 脉冲/秒

// 角度转换 (0.1度)
#define ANGLE_TO_STEPPER(angle)       ((angle) * STEPPER_BLADE_PULSE_PER_REV / 3600)
#define STEPPER_TO_ANGLE(pulse)      ((pulse) * 3600 / STEPPER_BLADE_PULSE_PER_REV)

// ==================== 全局变量 ====================

uint8_t g_slave_id = 1;                 // 从机ID (1-99)
uint8_t g_mode = MODE_STOPPED;          // 运行模式
uint32_t g_sequence = 0;                 // 序列号

// 步进电机状态
StepperState_t g_blade_motor;           // 叶面角电机
StepperState_t g_axis_motor;           // 叶轴角电机

// 当前角度 (0.1度)
int16_t g_current_blade_angle = 0;
int16_t g_current_axis_angle = 0;

// 目标角度 (0.1度)
int16_t g_target_blade_angle = 0;
int16_t g_target_axis_angle = 0;

// 发电量统计
PowerData_t g_power_data;

// 跳舞模式
DanceState_t g_dance_state;
uint8_t g_dance_buffer[1024];          // 跳舞数据缓存
uint16_t g_dance_buffer_len = 0;

// ==================== 外设句柄 ====================

UART_HandleTypeDef huart1;              // RS485
TIM_HandleTypeDef htim1;               // 电机PWM
TIM_HandleTypeDef htim2;               // 采样定时器
ADC_HandleTypeDef hadc1;               // ADC采样

// ==================== 初始化函数 ====================

/**
 * 系统时钟初始化
 */
void SystemClock_Config(void)
{
    RCC_OscInitTypeDef RCC_OscInitStruct = {0};
    RCC_ClkInitTypeDef RCC_ClkInitStruct = {0};
    
    RCC_OscInitStruct.OscillatorType = RCC_OSCILLATORTYPE_HSE;
    RCC_OscInitStruct.HSEState = RCC_HSE_ON;
    RCC_OscInitStruct.HSEPredivValue = RCC_HSE_PREDIV_DIV1;
    RCC_OscInitStruct.PLL.PLLState = RCC_PLL_ON;
    RCC_OscInitStruct.PLL.PLLSource = RCC_PLLSOURCE_HSE;
    RCC_OscInitStruct.PLL.PLLMUL = RCC_PLL_MUL9;
    HAL_RCC_OscConfig(&RCC_OscInitStruct);
    
    RCC_ClkInitStruct.ClockType = RCC_CLOCKTYPE_HCLK | RCC_CLOCKTYPE_SYSCLK |
                                   RCC_CLOCKTYPE_PCLK1 | RCC_CLOCKTYPE_PCLK2;
    RCC_ClkInitStruct.SYSCLKSource = RCC_SYSCLKSOURCE_PLLCLK;
    RCC_ClkInitStruct.AHBCLKDivider = RCC_SYSCLK_DIV1;
    RCC_ClkInitStruct.APB1CLKDivider = RCC_HCLK_DIV2;
    RCC_ClkInitStruct.APB2CLKDivider = RCC_HCLK_DIV1;
    HAL_RCC_ClockConfig(&RCC_ClkInitStruct, FLASH_LATENCY_2);
}

/**
 * GPIO初始化
 */
void MX_GPIO_Init(void)
{
    GPIO_InitTypeDef GPIO_InitStruct = {0};
    
    /* GPIO Ports Clock Enable */
    __HAL_RCC_GPIOA_CLK_ENABLE();
    __HAL_RCC_GPIOB_CLK_ENABLE();
    __HAL_RCC_GPIOC_CLK_ENABLE();
    
    /* RS485 DE pin */
    GPIO_InitStruct.Pin = RS485_DE_PIN;
    GPIO_InitStruct.Mode = GPIO_MODE_OUTPUT_PP;
    GPIO_InitStruct.Pull = GPIO_NOPULL;
    GPIO_InitStruct.Speed = GPIO_SPEED_FREQ_HIGH;
    HAL_GPIO_Init(RS485_DE_PORT, &GPIO_InitStruct);
    HAL_GPIO_WritePin(RS485_DE_PORT, RS485_DE_PIN, GPIO_PIN_RESET);
    
    /* Stepper motor pins - Blade motor */
    GPIO_InitStruct.Pin = BLADE_PUL_PIN | BLADE_DIR_PIN;
    GPIO_InitStruct.Mode = GPIO_MODE_OUTPUT_PP;
    GPIO_InitStruct.Pull = GPIO_NOPULL;
    GPIO_InitStruct.Speed = GPIO_SPEED_FREQ_HIGH;
    HAL_GPIO_Init(BLADE_PORT, &GPIO_InitStruct);
    
    /* Stepper motor pins - Axis motor */
    GPIO_InitStruct.Pin = AXIS_PUL_PIN | AXIS_DIR_PIN;
    HAL_GPIO_Init(AXIS_PORT, &GPIO_InitStruct);
    
    /* LED pins */
    GPIO_InitStruct.Pin = LED_PIN;
    GPIO_InitStruct.Mode = GPIO_MODE_OUTPUT_PP;
    GPIO_InitStruct.Pull = GPIO_NOPULL;
    GPIO_InitStruct.Speed = GPIO_SPEED_FREQ_LOW;
    HAL_GPIO_Init(LED_PORT, &GPIO_InitStruct);
    
    /* ADC pins */
    GPIO_InitStruct.Pin = V_SENSE_PIN | I_SENSE_PIN;
    GPIO_InitStruct.Mode = GPIO_MODE_ANALOG;
    GPIO_InitStruct.Pull = GPIO_NOPULL;
    HAL_GPIO_Init(ADC_PORT, &GPIO_InitStruct);
}

/**
 * UART初始化 (RS485)
 */
void MX_USART1_UART_Init(void)
{
    huart1.Instance = USART1;
    huart1.Init.BaudRate = 115200;
    huart1.Init.WordLength = UART_WORDLENGTH_8B;
    huart1.Init.StopBits = UART_STOPBITS_1;
    huart1.Init.Parity = UART_PARITY_NONE;
    huart1.Init.Mode = UART_MODE_TX_RX;
    huart1.Init.OverSampling = UART_OVERSAMPLING_16;
    
    if (HAL_UART_Init(&huart1) != HAL_OK)
    {
        Error_Handler();
    }
}

/**
 * 定时器初始化 (PWM)
 */
void MX_TIM1_Init(void)
{
    TIM_ClockConfigTypeDef sClockSourceConfig = {0};
    TIM_MasterConfigTypeDef sMasterConfig = {0};
    TIM_OC_InitTypeDef sConfigOC = {0};
    
    htim1.Instance = TIM1;
    htim1.Init.Prescaler = 72 - 1;         // 1MHz
    htim1.Init.CounterMode = TIM_COUNTERMODE_UP;
    htim1.Init.Period = 1000 - 1;          // 1kHz PWM
    htim1.Init.ClockDivision = TIM_CLOCKDIVISION_DIV1;
    htim1.Init.RepetitionCounter = 0;
    htim1.Init.AutoReloadPreload = TIM_AUTORELOAD_PRELOAD_DISABLE;
    
    if (HAL_TIM_Base_Init(&htim1) != HAL_OK)
    {
        Error_Handler();
    }
    
    sClockSourceConfig.ClockSource = TIM_CLOCKSOURCE_INTERNAL;
    HAL_TIM_ConfigClockSource(&htim1, &sClockSourceConfig);
    
    if (HAL_TIM_PWM_Init(&htim1) != HAL_OK)
    {
        Error_Handler();
    }
    
    sMasterConfig.MasterOutputTrigger = TIM_TRGO_RESET;
    sMasterConfig.MasterSlaveMode = TIM_MASTERSLAVEMODE_DISABLE;
    HAL_TIMEx_MasterConfigSynchronization(&htim1, &sMasterConfig);
    
    /* Configure PWM channels */
    sConfigOC.OCMode = TIM_OCMODE_PWM1;
    sConfigOC.Pulse = 0;
    sConfigOC.OCPolarity = TIM_OCPOLARITY_HIGH;
    sConfigOC.OCFastMode = TIM_OCFAST_DISABLE;
    
    HAL_TIM_PWM_ConfigChannel(&htim1, &sConfigOC, TIM_CHANNEL_1);  // Blade PUL
    HAL_TIM_PWM_ConfigChannel(&htim1, &sConfigOC, TIM_CHANNEL_2);  // Axis PUL
}

/**
 * ADC初始化
 */
void MX_ADC1_Init(void)
{
    ADC_ChannelConfTypeDef sConfig = {0};
    
    hadc1.Instance = ADC1;
    hadc1.Init.ScanConvMode = ADC_SCAN_ENABLE;
    hadc1.Init.ContinuousConvMode = ENABLE;
    hadc1.Init.DiscontinuousConvMode = DISABLE;
    hadc1.Init.ExternalTrigConv = ADC_SOFTWARE_START;
    hadc1.Init.DataAlign = ADC_DATAALIGN_RIGHT;
    hadc1.Init.NbrOfConversion = 2;
    
    if (HAL_ADC_Init(&hadc1) != HAL_OK)
    {
        Error_Handler();
    }
    
    /* Configure ADC channels */
    sConfig.Channel = V_SENSE_CHANNEL;
    sConfig.Rank = ADC_REGULAR_RANK_1;
    sConfig.SamplingTime = ADC_SAMPLETIME_55CYCLES_5;
    HAL_ADC_ConfigChannel(&hadc1, &sConfig);
    
    sConfig.Channel = I_SENSE_CHANNEL;
    sConfig.Rank = ADC_REGULAR_RANK_2;
    sConfig.SamplingTime = ADC_SAMPLETIME_55CYCLES_5;
    HAL_ADC_ConfigChannel(&hadc1, &sConfig);
}

// ==================== 步进电机控制 ====================

/**
 * 初始化步进电机
 */
void stepper_init(void)
{
    stepper_reset(&g_blade_motor);
    stepper_reset(&g_axis_motor);
    
    MX_TIM1_Init();
    HAL_TIM_PWM_Start(&htim1, TIM_CHANNEL_1);
    HAL_TIM_PWM_Start(&htim1, TIM_CHANNEL_2);
}

/**
 * 设置叶面角
 */
void set_blade_angle(int16_t angle_01deg)
{
    g_target_blade_angle = angle_01deg;
}

/**
 * 设置叶轴角
 */
void set_axis_angle(int16_t angle_01deg)
{
    g_target_axis_angle = angle_01deg;
}

/**
 * 更新步进电机
 */
void stepper_update(void)
{
    int32_t blade_diff = g_target_blade_angle - g_current_blade_angle;
    int32_t axis_diff = g_target_axis_angle - g_current_axis_angle;
    
    /* 叶面角电机控制 */
    if (blade_diff > 1)
    {
        g_blade_motor.direction = DIRECTION_CW;
        HAL_GPIO_WritePin(BLADE_DIR_PORT, BLADE_DIR_PIN, GPIO_PIN_SET);
        stepper_step(&g_blade_motor);
        g_current_blade_angle++;
    }
    else if (blade_diff < -1)
    {
        g_blade_motor.direction = DIRECTION_CCW;
        HAL_GPIO_WritePin(BLADE_DIR_PORT, BLADE_DIR_PIN, GPIO_PIN_RESET);
        stepper_step(&g_blade_motor);
        g_current_blade_angle--;
    }
    
    /* 叶轴角电机控制 */
    if (axis_diff > 1)
    {
        g_axis_motor.direction = DIRECTION_CW;
        HAL_GPIO_WritePin(AXIS_DIR_PORT, AXIS_DIR_PIN, GPIO_PIN_SET);
        stepper_step(&g_axis_motor);
        g_current_axis_angle++;
    }
    else if (axis_diff < -1)
    {
        g_axis_motor.direction = DIRECTION_CCW;
        HAL_GPIO_WritePin(AXIS_DIR_PORT, AXIS_DIR_PIN, GPIO_PIN_RESET);
        stepper_step(&g_axis_motor);
        g_current_axis_angle--;
    }
}

/**
 * 单步脉冲
 */
void stepper_step(StepperState_t* motor)
{
    static uint16_t pulse_counter = 0;
    
    if (pulse_counter >= motor->speed)
    {
        // 产生脉冲
        if (motor == &g_blade_motor)
        {
            HAL_TIM_PWM_Start(&htim1, TIM_CHANNEL_1);
        }
        else
        {
            HAL_TIM_PWM_Start(&htim1, TIM_CHANNEL_2);
        }
        pulse_counter = 0;
    }
    pulse_counter++;
}

// ==================== 发电量统计 ====================

/**
 * 初始化发电量统计
 */
void power_init(void)
{
    MX_ADC1_Init();
    HAL_ADC_Start(&hadc1);
}

/**
 * 更新发电量数据
 */
void power_update(void)
{
    static uint32_t sample_count = 0;
    static uint32_t last_sample_time = 0;
    uint32_t current_time = HAL_GetTick();
    
    if (current_time - last_sample_time >= 100)  // 100ms采样
    {
        /* 读取ADC */
        uint16_t v_adc = HAL_ADC_GetValue(&hadc1);
        uint16_t i_adc = HAL_ADC_GetValue(&hadc1);
        
        /* 转换电压电流 (假设12位ADC, 3.3V参考) */
        float voltage = (v_adc * 3.3f / 4095.0f) * V_DIVIDER_RATIO;
        float current = (i_adc * 3.3f / 4095.0f) / CURRENT_SENSE_RATIO;
        
        /* 计算功率 */
        float power = voltage * current;
        
        /* 累加能量 */
        float dt = (current_time - last_sample_time) / 1000.0f;  // 秒
        g_power_data.energy_wh += power * dt / 3600.0f;          // Wh
        
        /* 更新瞬时值 */
        g_power_data.voltage = (uint16_t)(voltage * 10);  // 0.1V
        g_power_data.current = (uint16_t)(current * 10); // 0.1A
        g_power_data.power = (uint16_t)(power);          // W
        
        sample_count++;
        last_sample_time = current_time;
    }
}

/**
 * 获取发电量数据
 */
void get_power_data(PowerData_t* data)
{
    memcpy(data, &g_power_data, sizeof(PowerData_t));
}

/**
 * 重置发电量统计
 */
void reset_power_data(void)
{
    memset(&g_power_data, 0, sizeof(PowerData_t));
}

// ==================== 跳舞模式 ====================

/**
 * 存储跳舞数据
 */
void store_dance_data(uint8_t* data, uint16_t len)
{
    if (len < sizeof(g_dance_buffer))
    {
        memcpy(g_dance_buffer, data, len);
        g_dance_buffer_len = len;
    }
}

/**
 * 更新跳舞状态
 */
void dance_update(void)
{
    if (g_dance_state.is_playing && g_dance_state.current_frame < g_dance_state.total_frames)
    {
        uint32_t current_time = HAL_GetTick();
        
        if (current_time - g_dance_state.frame_start_time >= g_dance_state.current_duration)
        {
            /* 切换到下一帧 */
            g_dance_state.current_frame++;
            g_dance_state.frame_start_time = current_time;
            
            if (g_dance_state.current_frame < g_dance_state.total_frames)
            {
                /* 解析并设置下一帧目标角度 */
                DanceFrame_t* frame = (DanceFrame_t*)(g_dance_buffer + 
                    sizeof(DanceHeader_t) + 
                    g_dance_state.current_frame * sizeof(DanceFrameHeader_t));
                
                /* 查找本从机对应的角度数据 */
                for (int i = 0; i < frame->blade_count; i++)
                {
                    BladeAngle_t* blade = (BladeAngle_t*)(frame + sizeof(DanceFrameHeader_t) + i * sizeof(BladeAngle_t));
                    if (blade->blade_id == g_slave_id)
                    {
                        set_blade_angle(blade->blade_angle);
                        set_axis_angle(blade->axis_angle);
                        break;
                    }
                }
                
                g_dance_state.current_duration = frame->duration_ms;
            }
        }
        
        /* 检查是否需要重复 */
        if (g_dance_state.current_frame >= g_dance_state.total_frames)
        {
            if (g_dance_state.repeat > 0)
            {
                g_dance_state.repeat--;
                g_dance_state.current_frame = 0;
                g_dance_state.frame_start_time = HAL_GetTick();
            }
            else if (g_dance_state.repeat == 0)  // 无限循环
            {
                g_dance_state.current_frame = 0;
                g_dance_state.frame_start_time = HAL_GetTick();
            }
            else
            {
                g_dance_state.is_playing = 0;
                g_mode = MODE_STOPPED;
            }
        }
    }
}

/**
 * 开始跳舞
 */
void start_dance(uint8_t dance_id, uint32_t start_delay_ms)
{
    /* 解析跳舞数据 */
    DanceHeader_t* header = (DanceHeader_t*)g_dance_buffer;
    
    g_dance_state.is_playing = 1;
    g_dance_state.current_frame = 0;
    g_dance_state.total_frames = header->frame_count;
    g_dance_state.repeat = header->repeat;
    g_dance_state.frame_start_time = HAL_GetTick() + start_delay_ms;
    g_dance_state.current_duration = 0;
}

/**
 * 停止跳舞
 */
void stop_dance(void)
{
    g_dance_state.is_playing = 0;
}

// ==================== 通信处理 ====================

/**
 * 发送状态到主机
 */
void send_status_to_host(void)
{
    uint8_t buffer[sizeof(MessageHeader_t) + sizeof(StatusData_t)];
    MessageHeader_t* header = (MessageHeader_t*)buffer;
    StatusData_t* status = (StatusData_t*)(buffer + sizeof(MessageHeader_t));
    
    pack_header(header, MSG_TYPE_STATUS, SLAVE_ADDR, ADDR_HOST, g_sequence++, 
                 HAL_GetTick() / 1000, sizeof(StatusData_t));
    
    status->status = g_mode;
    WRITE_UINT32(status->position, 0);  // 从机不自主定位
    WRITE_UINT16(status->blade_angle, g_current_blade_angle);
    WRITE_UINT16(status->axis_angle, g_current_axis_angle);
    WRITE_UINT16(status->voltage, g_power_data.voltage);
    WRITE_UINT16(status->current, g_power_data.current);
    WRITE_UINT16(status->power, g_power_data.power);
    status->error_code = 0;
    
    /* 添加CRC */
    uint16_t crc = calc_crc16(buffer, sizeof(MessageHeader_t) + sizeof(StatusData_t));
    buffer[sizeof(MessageHeader_t) + sizeof(StatusData_t)] = crc >> 8;
    buffer[sizeof(MessageHeader_t) + sizeof(StatusData_t) + 1] = crc & 0xFF;
    
    rs485_send(buffer, sizeof(buffer) + 2);
}

/**
 * 发送发电量数据
 */
void send_power_to_host(void)
{
    uint8_t buffer[sizeof(MessageHeader_t) + sizeof(PowerData_t)];
    MessageHeader_t* header = (MessageHeader_t*)buffer;
    
    pack_header(header, MSG_TYPE_POWER_DATA, SLAVE_ADDR, ADDR_HOST, g_sequence++,
                 HAL_GetTick() / 1000, sizeof(PowerData_t));
    
    PowerData_t* power = (PowerData_t*)(buffer + sizeof(MessageHeader_t));
    get_power_data(power);
    
    uint16_t crc = calc_crc16(buffer, sizeof(MessageHeader_t) + sizeof(PowerData_t));
    buffer[sizeof(MessageHeader_t) + sizeof(PowerData_t)] = crc >> 8;
    buffer[sizeof(MessageHeader_t) + sizeof(PowerData_t) + 1] = crc & 0xFF;
    
    rs485_send(buffer, sizeof(buffer) + 2);
}

/**
 * 处理主机指令
 */
void handle_host_command(uint8_t* data, uint16_t len)
{
    MessageHeader_t* header = (MessageHeader_t*)data;
    uint8_t* payload = data + sizeof(MessageHeader_t);
    
    /* 检查目标地址 */
    if (header->to_id[0] != SLAVE_ADDR[0] || header->to_id[1] != SLAVE_ADDR[1])
    {
        if (!(header->to_id[0] == '0' && header->to_id[1] == '0'))  // 不是广播
        {
            return;
        }
    }
    
    switch (header->msg_type)
    {
        case MSG_TYPE_CONTROL:
            handle_control(payload);
            break;
            
        case MSG_TYPE_DANCE:
            handle_dance(payload, len - sizeof(MessageHeader_t));
            break;
            
        default:
            break;
    }
}

/**
 * 处理控制命令
 */
void handle_control(uint8_t* payload)
{
    ControlData_t* cmd = (ControlData_t*)payload;
    
    switch (cmd->cmd)
    {
        case CMD_START:
            g_mode = MODE_RUNNING;
            break;
            
        case CMD_STOP:
            g_mode = MODE_STOPPED;
            stop_dance();
            set_blade_angle(0);
            set_axis_angle(0);
            break;
            
        case CMD_MAINTENANCE:
            g_mode = MODE_MAINTENANCE;
            break;
            
        case CMD_LOW_POWER:
            g_mode = MODE_RUNNING;
            /* 设置低功率参数 */
            break;
            
        case CMD_HIGH_POWER:
            g_mode = MODE_RUNNING;
            /* 设置高功率参数 */
            break;
    }
}

/**
 * 处理跳舞数据
 */
void handle_dance(uint8_t* payload, uint16_t len)
{
    DanceData_t* dance = (DanceData_t*)payload;
    
    if (len > sizeof(DanceData_t))
    {
        store_dance_data(payload + sizeof(DanceData_t), len - sizeof(DanceData_t));
        start_dance(dance->dance_id, READ_UINT32(dance->start_delay));
        g_mode = MODE_DANCING;
    }
}

// ==================== 主循环 ====================

int main(void)
{
    HAL_Init();
    SystemClock_Config();
    
    MX_GPIO_Init();
    MX_USART1_UART_Init();
    
    /* 从机地址初始化 (可通过拨码开关设置) */
    g_slave_id = read_slave_id();
    
    /* 初始化模块 */
    rs485_init(&huart1);
    stepper_init();
    power_init();
    
    printf("[Slave %02d] 系统初始化完成\r\n", g_slave_id);
    
    while (1)
    {
        /* 处理RS485接收数据 */
        if (rs485_data_available())
        {
            uint8_t buffer[256];
            uint16_t len = rs485_receive(buffer, sizeof(buffer));
            
            if (verify_message(buffer, len))
            {
                handle_host_command(buffer, len);
            }
        }
        
        /* 根据模式更新 */
        switch (g_mode)
        {
            case MODE_RUNNING:
                /* 正常运行，根据接收到的角度指令控制 */
                stepper_update();
                power_update();
                break;
                
            case MODE_DANCING:
                /* 跳舞模式 */
                stepper_update();
                power_update();
                dance_update();
                break;
                
            case MODE_MAINTENANCE:
                /* 维护模式，响应手动控制 */
                stepper_update();
                break;
                
            default:
                break;
        }
        
        /* 定期发送状态 (1秒) */
        static uint32_t last_status_time = 0;
        if (HAL_GetTick() - last_status_time >= 1000)
        {
            send_status_to_host();
            last_status_time = HAL_GetTick();
        }
        
        /* 定期发送发电量 (10秒) */
        static uint32_t last_power_time = 0;
        if (HAL_GetTick() - last_power_time >= 10000)
        {
            send_power_to_host();
            last_power_time = HAL_GetTick();
        }
        
        HAL_Delay(1);
    }
}

// ==================== 中断处理 ====================

/**
 * 错误处理
 */
void Error_Handler(void)
{
    while (1)
    {
        LED_ERROR_ON();
    }
}

/**
 * 读取从机ID (可通过GPIO读取拨码开关)
 */
uint8_t read_slave_id(void)
{
    /* 简单的ID读取，实际可通过拨码开关 */
    uint8_t id = 1;
    
    /* 读取GPIO状态确定ID */
    if (HAL_GPIO_ReadPin(ID_BIT0_PORT, ID_BIT0_PIN) == GPIO_PIN_SET) id |= 0x01;
    if (HAL_GPIO_ReadPin(ID_BIT1_PORT, ID_BIT1_PIN) == GPIO_PIN_SET) id |= 0x02;
    if (HAL_GPIO_ReadPin(ID_BIT2_PORT, ID_BIT2_PIN) == GPIO_PIN_SET) id |= 0x04;
    if (HAL_GPIO_ReadPin(ID_BIT3_PORT, ID_BIT3_PIN) == GPIO_PIN_SET) id |= 0x08;
    
    return id;
}
