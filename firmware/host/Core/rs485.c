/**
 * RS485通信驱动 (主机)
 */

#include "rs485.h"
#include "host_main.h"

// ==================== 全局变量 ====================

static UART_HandleTypeDef* g_rs485_uart;
static uint8_t g_rs485_rx_buffer[RS485_RX_BUFFER_SIZE];
static uint16_t g_rs485_rx_head = 0;
static uint16_t g_rs485_rx_tail = 0;
static uint8_t g_rs485_tx_buffer[RS485_TX_BUFFER_SIZE];

// ==================== 从机状态缓存 ====================

static SlaveStatus_t g_slave_status[RS485_MAX_SLAVES];
static uint32_t g_last_slave_update[RS485_MAX_SLAVES];

// ==================== 初始化 ====================

void rs485_init(UART_HandleTypeDef* huart)
{
    g_rs485_uart = huart;
    
    /* 初始化从机状态 */
    for (int i = 0; i < RS485_MAX_SLAVES; i++)
    {
        g_slave_status[i].slave_id = i + 1;
        g_slave_status[i].online = 0;
        g_slave_status[i].blade_angle = 0;
        g_slave_status[i].axis_angle = 0;
        g_slave_status[i].power = 0;
    }
    
    /* 启用接收中断 */
    __HAL_UART_ENABLE_IT(huart, UART_IT_RXNE);
    
    /* 启用空闲中断 */
    __HAL_UART_ENABLE_IT(huart, UART_IT_IDLE);
}

// ==================== 发送 ====================

void rs485_send(uint8_t* data, uint16_t len)
{
    if (len > RS485_TX_BUFFER_SIZE)
    {
        len = RS485_TX_BUFFER_SIZE;
    }
    
    memcpy(g_rs485_tx_buffer, data, len);
    
    HAL_UART_Transmit(g_rs485_uart, g_rs485_tx_buffer, len, RS485_TIMEOUT);
}

// ==================== 接收 ====================

uint16_t rs485_receive(uint8_t* buffer, uint16_t max_len)
{
    uint16_t count = 0;
    
    __HAL_UART_DISABLE_IT(g_rs485_uart, UART_IT_RXNE);
    
    while (g_rs485_rx_head != g_rs485_rx_tail && count < max_len)
    {
        buffer[count++] = g_rs485_rx_buffer[g_rs485_rx_tail];
        g_rs485_rx_tail = (g_rs485_rx_tail + 1) % RS485_RX_BUFFER_SIZE;
    }
    
    __HAL_UART_ENABLE_IT(g_rs485_uart, UART_IT_RXNE);
    
    return count;
}

// ==================== 状态检查 ====================

uint8_t rs485_data_available(void)
{
    return g_rs485_rx_head != g_rs485_rx_tail;
}

// ==================== 处理从机数据 ====================

void handle_slave_data(uint8_t* data, uint16_t len)
{
    MessageHeader_t* header = (MessageHeader_t*)data;
    
    if (!verify_message(data, len))
    {
        return;
    }
    
    /* 解析从机ID */
    uint8_t slave_id = (header->from_id[0] - '0') * 10 + (header->from_id[1] - '0');
    
    if (slave_id < 1 || slave_id > RS485_MAX_SLAVES)
    {
        return;
    }
    
    uint8_t* payload = data + sizeof(MessageHeader_t);
    
    switch (header->msg_type)
    {
        case MSG_TYPE_STATUS:
        {
            StatusData_t* status = (StatusData_t*)payload;
            
            g_slave_status[slave_id - 1].online = 1;
            g_slave_status[slave_id - 1].status = status->status;
            g_slave_status[slave_id - 1].blade_angle = (int16_t)READ_UINT16(status->blade_angle);
            g_slave_status[slave_id - 1].axis_angle = (int16_t)READ_UINT16(status->axis_angle);
            g_slave_status[slave_id - 1].voltage = READ_UINT16(status->voltage);
            g_slave_status[slave_id - 1].current = READ_UINT16(status->current);
            g_slave_status[slave_id - 1].power = READ_UINT16(status->power);
            g_slave_status[slave_id - 1].error_code = status->error_code;
            g_last_slave_update[slave_id - 1] = HAL_GetTick();
            
            break;
        }
        
        case MSG_TYPE_POWER_DATA:
        {
            PowerData_t* power = (PowerData_t*)payload;
            
            g_slave_status[slave_id - 1].voltage = READ_UINT16(power->voltage);
            g_slave_status[slave_id - 1].current = READ_UINT16(power->current);
            g_slave_status[slave_id - 1].power = READ_UINT16(power->power);
            break;
        }
    }
}

// ==================== 获取从机状态 ====================

const SlaveStatus_t* get_slave_status(uint8_t slave_id)
{
    if (slave_id < 1 || slave_id > RS485_MAX_SLAVES)
    {
        return 0;
    }
    
    return &g_slave_status[slave_id - 1];
}

// ==================== 获取在线从机列表 ====================

uint8_t get_online_slaves(uint8_t* slave_list, uint16_t max_count)
{
    uint8_t count = 0;
    uint32_t now = HAL_GetTick();
    
    for (int i = 0; i < RS485_MAX_SLAVES && count < max_count; i++)
    {
        /* 检查是否超时 (30秒) */
        if (g_slave_status[i].online && 
            (now - g_last_slave_update[i]) < 30000)
        {
            slave_list[count++] = i + 1;
        }
        else
        {
            g_slave_status[i].online = 0;
        }
    }
    
    return count;
}

// ==================== 检查从机超时 ====================

void check_slave_timeout(void)
{
    uint32_t now = HAL_GetTick();
    
    for (int i = 0; i < RS485_MAX_SLAVES; i++)
    {
        if (g_slave_status[i].online && 
            (now - g_last_slave_update[i]) > 30000)
        {
            g_slave_status[i].online = 0;
            printf("[RS485] 从机 %02d 超时离线\r\n", i + 1);
        }
    }
}

// ==================== 中断处理 ====================

void RS485_IRQHandler(void)
{
    if (__HAL_UART_GET_FLAG(g_rs485_uart, UART_FLAG_RXNE))
    {
        uint8_t data = (uint8_t)(g_rs485_uart->DR & 0xFF);
        
        uint16_t next_head = (g_rs485_rx_head + 1) % RS485_RX_BUFFER_SIZE;
        if (next_head != g_rs485_rx_tail)
        {
            g_rs485_rx_buffer[g_rs485_rx_head] = data;
            g_rs485_rx_head = next_head;
        }
    }
    
    if (__HAL_UART_GET_FLAG(g_rs485_uart, UART_FLAG_IDLE))
    {
        __HAL_UART_CLEAR_IDLEFLAG(g_rs485_uart);
    }
}
