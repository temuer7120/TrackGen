/**
 * 轨道式风力发电机 - 主机固件主程序
 * 
 * 硬件: STM32F407VET6
 * 功能: 通信网关 + 本地控制 + MPU6050定位
 */

#include "main.h"
#include "protocol.h"
#include "lora.h"
#include "rs485.h"
#include "mpu6050.h"
#include "crypto.h"
#include "dance.h"

// ==================== 全局变量 ====================

SystemState_t g_system_state;

uint32_t g_sequence = 0;
uint32_t g_last_heartbeat = 0;
uint8_t g_blade_count = DEFAULT_BLADE_COUNT;

// ==================== 外设句柄 ====================

UART_HandleTypeDef huart1;  // LoRa
UART_HandleTypeDef huart2;  // RS485
UART_HandleTypeDef huart3;  // Debug
I2C_HandleTypeDef hi2c1;    // MPU6050
SPI_HandleTypeDef hspi1;     // 扩展

// ==================== 定时器 ====================

TIM_HandleTypeDef htim6;     // 系统定时器
TIM_HandleTypeDef htim7;     // 电机定时器

// ==================== DMA ====================

DMA_HandleTypeDef hdma_usart1_rx;
DMA_HandleTypeDef hdma_usart1_tx;
DMA_HandleTypeDef hdma_usart2_rx;
DMA_HandleTypeDef hdma_usart2_tx;

// ==================== 初始化函数 ====================

/**
 * 系统时钟初始化
 */
void SystemClock_Config(void)
{
    RCC_OscInitTypeDef RCC_OscInitStruct = {0};
    RCC_ClkInitTypeDef RCC_ClkInitStruct = {0};
    
    /** 启用HSE振荡器 */
    RCC_OscInitStruct.OscillatorType = RCC_OSCILLATORTYPE_HSE;
    RCC_OscInitStruct.HSEState = RCC_HSE_ON;
    RCC_OscInitStruct.PLL.PLLState = RCC_PLL_ON;
    RCC_OscInitStruct.PLL.PLLSource = RCC_PLLSOURCE_HSE;
    RCC_OscInitStruct.PLL.PLLM = 8;
    RCC_OscInitStruct.PLL.PLLN = 336;
    RCC_OscInitStruct.PLL.PLLP = RCC_PLLP_DIV2;
    RCC_OscInitStruct.PLL.PLLQ = 7;
    HAL_RCC_OscConfig(&RCC_OscInitStruct);
    
    /** 选择PLL作为系统时钟源 */
    RCC_ClkInitStruct.ClockType = RCC_CLOCKTYPE_HCLK | RCC_CLOCKTYPE_SYSCLK |
                                   RCC_CLOCKTYPE_PCLK1 | RCC_CLOCKTYPE_PCLK2;
    RCC_ClkInitStruct.SYSCLKSource = RCC_SYSCLKSOURCE_PLLCLK;
    RCC_ClkInitStruct.AHBCLKDivider = RCC_SYSCLK_DIV1;
    RCC_ClkInitStruct.APB1CLKDivider = RCC_HCLK_DIV4;
    RCC_ClkInitStruct.APB2CLKDivider = RCC_HCLK_DIV2;
    HAL_RCC_ClockConfig(&RCC_ClkInitStruct, FLASH_LATENCY_5);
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
    __HAL_RCC_GPIOD_CLK_ENABLE();
    __HAL_RCC_GPIOE_CLK_ENABLE();
    
    /* Configure RS485 DE pin */
    GPIO_InitStruct.Pin = RS485_DE_PIN;
    GPIO_InitStruct.Mode = GPIO_MODE_OUTPUT_PP;
    GPIO_InitStruct.Pull = GPIO_NOPULL;
    GPIO_InitStruct.Speed = GPIO_SPEED_FREQ_HIGH;
    HAL_GPIO_Init(RS485_DE_PORT, &GPIO_InitStruct);
    HAL_GPIO_WritePin(RS485_DE_PORT, RS485_DE_PIN, GPIO_PIN_RESET);
    
    /* Configure LED pins */
    GPIO_InitStruct.Pin = LED_GREEN_PIN | LED_RED_PIN;
    GPIO_InitStruct.Mode = GPIO_MODE_OUTPUT_PP;
    GPIO_InitStruct.Pull = GPIO_NOPULL;
    GPIO_InitStruct.Speed = GPIO_SPEED_FREQ_LOW;
    HAL_GPIO_Init(LED_PORT, &GPIO_InitStruct);
    
    /* Configure MPU6050 interrupt pin */
    GPIO_InitStruct.Pin = MPU6050_INT_PIN;
    GPIO_InitStruct.Mode = GPIO_MODE_IT_FALLING;
    GPIO_InitStruct.Pull = GPIO_PULLUP;
    HAL_GPIO_Init(MPU6050_INT_PORT, &GPIO_InitStruct);
}

/**
 * UART初始化 (LoRa)
 */
void MX_USART1_UART_Init(void)
{
    huart1.Instance = USART1;
    huart1.Init.BaudRate = 9600;
    huart1.Init.WordLength = UART_WORDLENGTH_8B;
    huart1.Init.StopBits = UART_STOPBITS_1;
    huart1.Init.Parity = UART_PARITY_NONE;
    huart1.Init.Mode = UART_MODE_TX_RX;
    huart1.Init.HwFlowCtl = UART_HWCONTROL_NONE;
    huart1.Init.OverSampling = UART_OVERSAMPLING_16;
    
    if (HAL_UART_Init(&huart1) != HAL_OK)
    {
        Error_Handler();
    }
}

/**
 * UART初始化 (RS485)
 */
void MX_USART2_UART_Init(void)
{
    huart2.Instance = USART2;
    huart2.Init.BaudRate = 115200;
    huart2.Init.WordLength = UART_WORDLENGTH_8B;
    huart2.Init.StopBits = UART_STOPBITS_1;
    huart2.Init.Parity = UART_PARITY_NONE;
    huart2.Init.Mode = UART_MODE_TX_RX;
    huart2.Init.HwFlowCtl = UART_HWCONTROL_NONE;
    huart2.Init.OverSampling = UART_OVERSAMPLING_16;
    
    if (HAL_UART_Init(&huart2) != HAL_OK)
    {
        Error_Handler();
    }
}

/**
 * I2C初始化 (MPU6050)
 */
void MX_I2C1_Init(void)
{
    hi2c1.Instance = I2C1;
    hi2c1.Init.ClockSpeed = 400000;
    hi2c1.Init.DutyCycle = I2C_DUTYCYCLE_2;
    hi2c1.Init.OwnAddress1 = 0;
    hi2c1.Init.AddressingMode = I2C_ADDRESSINGMODE_7BIT;
    hi2c1.Init.DualAddressMode = I2C_DUALADDRESSMODE_DISABLE;
    hi2c1.Init.OwnAddress2 = 0;
    hi2c1.Init.GeneralCallMode = I2C_GENERALCALLMODE_DISABLE;
    hi2c1.Init.NoStretchMode = I2C_NOSTRETCH_DISABLE;
    
    if (HAL_I2C_Init(&hi2c1) != HAL_OK)
    {
        Error_Handler();
    }
}

/**
 * DMA初始化
 */
void MX_DMA_Init(void)
{
    /* DMA controller clock enable */
    __HAL_RCC_DMA2_CLK_ENABLE();
    __HAL_RCC_DMA1_CLK_ENABLE();
    
    /* DMA interrupt init */
    /* DMA1_Stream5_IRQn interrupt configuration */
    HAL_NVIC_SetPriority(DMA1_Stream5_IRQn, 0, 0);
    HAL_NVIC_EnableIRQ(DMA1_Stream5_IRQn);
    /* DMA2_Stream2_IRQn interrupt configuration */
    HAL_NVIC_SetPriority(DMA2_Stream2_IRQn, 0, 0);
    HAL_NVIC_EnableIRQ(DMA2_Stream2_IRQn);
}

/**
 * 定时器初始化
 */
void MX_TIM6_Init(void)
{
    TIM_MasterConfigTypeDef sMasterConfig = {0};
    
    htim6.Instance = TIM6;
    htim6.Init.Prescaler = 8400 - 1;  // 10ms
    htim6.Init.CounterMode = TIM_COUNTERMODE_UP;
    htim6.Init.Period = 100 - 1;
    htim6.Init.AutoReloadPreload = TIM_AUTORELOAD_PRELOAD_ENABLE;
    
    if (HAL_TIM_Base_Init(&htim6) != HAL_OK)
    {
        Error_Handler();
    }
    
    sMasterConfig.MasterOutputTrigger = TIM_TRGO_RESET;
    sMasterConfig.MasterSlaveMode = TIM_MASTERSLAVEMODE_DISABLE;
    HAL_TIMEx_MasterConfigSynchronization(&htim6, &sMasterConfig);
}

// ==================== 协议处理 ====================

/**
 * 处理服务器指令
 */
void handle_server_command(uint8_t* data, uint16_t len)
{
    MessageHeader_t* header = (MessageHeader_t*)data;
    uint8_t* payload = data + sizeof(MessageHeader_t);
    
    switch (header->msg_type)
    {
        case MSG_TYPE_CONTROL:
            handle_control_command(payload);
            break;
            
        case MSG_TYPE_SYNC_TIME:
            handle_time_sync(payload);
            break;
            
        case MSG_TYPE_DANCE:
            handle_dance_command(payload, len - sizeof(MessageHeader_t));
            break;
            
        default:
            send_nack(header->sequence, ERR_PARAM);
            break;
    }
}

/**
 * 处理控制命令
 */
void handle_control_command(uint8_t* payload)
{
    ControlData_t* cmd = (ControlData_t*)payload;
    
    switch (cmd->cmd)
    {
        case CMD_START:
            g_system_state.mode = MODE_RUNNING;
            g_system_state.wind_speed = READ_UINT16(cmd->wind_speed);
            g_system_state.wind_direction = READ_UINT16(cmd->wind_direction);
            g_system_state.power_level = cmd->power_level;
            
            // 广播启动指令到所有从机
            broadcast_to_slaves(CMD_START, payload, sizeof(ControlData_t));
            
            // 发送确认
            send_ack(g_sequence);
            break;
            
        case CMD_STOP:
            g_system_state.mode = MODE_STOPPED;
            broadcast_to_slaves(CMD_STOP, payload, sizeof(ControlData_t));
            send_ack(g_sequence);
            break;
            
        case CMD_MAINTENANCE:
            g_system_state.mode = MODE_MAINTENANCE;
            broadcast_to_slaves(CMD_MAINTENANCE, payload, sizeof(ControlData_t));
            send_ack(g_sequence);
            break;
            
        case CMD_LOW_POWER:
            g_system_state.power_level = cmd->power_level;
            broadcast_to_slaves(CMD_LOW_POWER, payload, sizeof(ControlData_t));
            send_ack(g_sequence);
            break;
            
        case CMD_HIGH_POWER:
            g_system_state.power_level = cmd->power_level;
            broadcast_to_slaves(CMD_HIGH_POWER, payload, sizeof(ControlData_t));
            send_ack(g_sequence);
            break;
            
        default:
            break;
    }
}

/**
 * 处理跳舞指令
 */
void handle_dance_command(uint8_t* payload, uint16_t len)
{
    DanceData_t* dance = (DanceData_t*)payload;
    
    g_system_state.mode = MODE_DANCING;
    g_system_state.dance_id = dance->dance_id;
    g_system_state.sequence_id = dance->sequence_id;
    
    // 启动延迟计时
    uint32_t delay_ms = READ_UINT32(dance->start_delay);
    start_dance_timer(delay_ms);
    
    // 存储跳舞数据到本地
    if (len > sizeof(DanceData_t))
    {
        store_dance_data(payload + sizeof(DanceData_t), len - sizeof(DanceData_t));
    }
    
    send_ack(g_sequence);
}

/**
 * 处理时间同步
 */
void handle_time_sync(uint8_t* payload)
{
    uint32_t server_time = READ_UINT32(payload);
    uint32_t local_time = HAL_GetTick() / 1000;
    int32_t offset = server_time - local_time;
    
    // 更新时间偏移
    g_system_state.time_offset = offset;
    
    send_ack(g_sequence);
}

// ==================== 通信函数 ====================

/**
 * 发送确认
 */
void send_ack(uint32_t seq)
{
    uint8_t buffer[sizeof(MessageHeader_t) + 4];
    MessageHeader_t* header = (MessageHeader_t*)buffer;
    
    pack_header(header, MSG_TYPE_ACK, ADDR_SERVER, ADDR_HOST, seq, HAL_GetTick() / 1000, 4);
    
    uint8_t ack_data[4] = {0};
    buffer[sizeof(MessageHeader_t)] = ERR_NONE;
    
    uint16_t crc = calc_crc16(buffer, sizeof(MessageHeader_t) + 1);
    buffer[sizeof(MessageHeader_t) + 2] = crc >> 8;
    buffer[sizeof(MessageHeader_t) + 3] = crc & 0xFF;
    
    lora_send(buffer, sizeof(buffer));
}

/**
 * 发送否认
 */
void send_nack(uint32_t seq, uint8_t error)
{
    uint8_t buffer[sizeof(MessageHeader_t) + 4];
    MessageHeader_t* header = (MessageHeader_t*)buffer;
    
    pack_header(header, MSG_TYPE_NACK, ADDR_SERVER, ADDR_HOST, seq, HAL_GetTick() / 1000, 4);
    
    buffer[sizeof(MessageHeader_t)] = error;
    
    uint16_t crc = calc_crc16(buffer, sizeof(MessageHeader_t) + 1);
    buffer[sizeof(MessageHeader_t) + 2] = crc >> 8;
    buffer[sizeof(MessageHeader_t) + 3] = crc & 0xFF;
    
    lora_send(buffer, sizeof(buffer));
}

/**
 * 广播到所有从机
 */
void broadcast_to_slaves(uint8_t cmd, uint8_t* data, uint16_t len)
{
    // 设置RS485为发送模式
    HAL_GPIO_WritePin(RS485_DE_PORT, RS485_DE_PIN, GPIO_PIN_SET);
    
    uint8_t buffer[sizeof(MessageHeader_t) + len];
    MessageHeader_t* header = (MessageHeader_t*)buffer;
    
    pack_header(header, MSG_TYPE_CONTROL, ADDR_HOST, ADDR_BROADCAST, g_sequence++, HAL_GetTick() / 1000, len);
    memcpy(buffer + sizeof(MessageHeader_t), data, len);
    
    // 计算并添加CRC
    uint16_t crc = calc_crc16(buffer, sizeof(MessageHeader_t) + len);
    buffer[sizeof(MessageHeader_t) + len] = crc >> 8;
    buffer[sizeof(MessageHeader_t) + len + 1] = crc & 0xFF;
    
    rs485_send(buffer, sizeof(buffer) + 2);
    
    // 切换回接收模式
    HAL_GPIO_WritePin(RS485_DE_PORT, RS485_DE_PIN, GPIO_PIN_RESET);
}

/**
 * 发送心跳到服务器
 */
void send_heartbeat(void)
{
    uint8_t buffer[sizeof(MessageHeader_t) + sizeof(HeartbeatData_t)];
    MessageHeader_t* header = (MessageHeader_t*)buffer;
    HeartbeatData_t* hb = (HeartbeatData_t*)(buffer + sizeof(MessageHeader_t));
    
    pack_header(header, MSG_TYPE_HEARTBEAT, ADDR_HOST, ADDR_SERVER, g_sequence++, HAL_GetTick() / 1000, sizeof(HeartbeatData_t));
    
    hb->status = g_system_state.mode;
    hb->battery = get_battery_level();
    hb->signal = get_signal_strength();
    WRITE_UINT16(hb->temperature, get_temperature());
    WRITE_UINT32(hb->uptime, HAL_GetTick() / 1000);
    
    uint16_t crc = calc_crc16(buffer, sizeof(MessageHeader_t) + sizeof(HeartbeatData_t));
    buffer[sizeof(MessageHeader_t) + sizeof(HeartbeatData_t)] = crc >> 8;
    buffer[sizeof(MessageHeader_t) + sizeof(HeartbeatData_t) + 1] = crc & 0xFF;
    
    lora_send(buffer, sizeof(buffer) + 2);
}

/**
 * 发送状态到服务器
 */
void send_status_to_server(void)
{
    uint8_t buffer[sizeof(MessageHeader_t) + sizeof(StatusData_t)];
    MessageHeader_t* header = (MessageHeader_t*)buffer;
    StatusData_t* status = (StatusData_t*)(buffer + sizeof(MessageHeader_t));
    
    pack_header(header, MSG_TYPE_STATUS, ADDR_HOST, ADDR_SERVER, g_sequence++, HAL_GetTick() / 1000, sizeof(StatusData_t));
    
    status->status = g_system_state.mode;
    WRITE_UINT32(status->position, mpu6050_get_position());
    WRITE_UINT16(status->blade_angle, get_blade_angle());
    WRITE_UINT16(status->axis_angle, get_axis_angle());
    WRITE_UINT16(status->voltage, get_voltage());
    WRITE_UINT16(status->current, get_current());
    WRITE_UINT16(status->power, get_power());
    status->error_code = get_error_code();
    
    uint16_t crc = calc_crc16(buffer, sizeof(MessageHeader_t) + sizeof(StatusData_t));
    buffer[sizeof(MessageHeader_t) + sizeof(StatusData_t)] = crc >> 8;
    buffer[sizeof(MessageHeader_t) + sizeof(StatusData_t) + 1] = crc & 0xFF;
    
    lora_send(buffer, sizeof(buffer) + 2);
}

// ==================== 主循环 ====================

int main(void)
{
    HAL_Init();
    SystemClock_Config();
    
    MX_GPIO_Init();
    MX_DMA_Init();
    MX_USART1_UART_Init();  // LoRa
    MX_USART2_UART_Init();  // RS485
    MX_I2C1_Init();         // MPU6050
    MX_TIM6_Init();
    
    /* Initialize LoRa module */
    lora_init(&huart1);
    
    /* Initialize MPU6050 */
    mpu6050_init(&hi2c1);
    
    /* Initialize crypto */
    crypto_init();
    
    /* Initialize dance engine */
    dance_init();
    
    /* Start system timer */
    HAL_TIM_Base_Start_IT(&htim6);
    
    printf("[Host] 系统初始化完成\r\n");
    
    while (1)
    {
        /* Process LoRa received data */
        if (lora_data_available())
        {
            uint8_t buffer[256];
            uint16_t len = lora_receive(buffer, sizeof(buffer));
            
            if (verify_message(buffer, len))
            {
                handle_server_command(buffer, len);
            }
        }
        
        /* Process RS485 received data from slaves */
        if (rs485_data_available())
        {
            uint8_t buffer[256];
            uint16_t len = rs485_receive(buffer, sizeof(buffer));
            handle_slave_data(buffer, len);
        }
        
        /* Update MPU6050 position */
        mpu6050_update();
        
        /* Update system state based on mode */
        switch (g_system_state.mode)
        {
            case MODE_RUNNING:
                calculate_blade_angles();
                break;
                
            case MODE_DANCING:
                dance_update();
                break;
                
            default:
                break;
        }
        
        HAL_Delay(10);
    }
}

// ==================== 中断处理 ====================

/**
 * 定时器6中断 (系统定时)
 */
void TIM6_DAC_IRQHandler(void)
{
    HAL_TIM_IRQHandler(&htim6);
}

/**
 * 定时器周期回调
 */
void HAL_TIM_PeriodElapsedCallback(TIM_HandleTypeDef* htim)
{
    if (htim == &htim6)
    {
        static uint16_t heartbeat_counter = 0;
        static uint16_t status_counter = 0;
        
        heartbeat_counter++;
        status_counter++;
        
        /* 5秒心跳 */
        if (heartbeat_counter >= 500)
        {
            send_heartbeat();
            heartbeat_counter = 0;
        }
        
        /* 1秒状态上报 */
        if (status_counter >= 100)
        {
            send_status_to_server();
            status_counter = 0;
        }
        
        /* LED指示 */
        LED_TOGGLE();
    }
}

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
