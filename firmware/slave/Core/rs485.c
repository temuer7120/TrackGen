/**
 * RS485通信驱动
 */

#include "rs485.h"
#include "slave_main.h"

// ==================== 全局变量 ====================

static UART_HandleTypeDef* g_rs485_uart;
static uint8_t g_rs485_rx_buffer[RS485_RX_BUFFER_SIZE];
static uint16_t g_rs485_rx_head = 0;
static uint16_t g_rs485_rx_tail = 0;
static uint8_t g_rs485_tx_buffer[RS485_TX_BUFFER_SIZE];

// ==================== 初始化 ====================

void rs485_init(UART_HandleTypeDef* huart)
{
    g_rs485_uart = huart;
    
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
    
    /* 复制数据 */
    memcpy(g_rs485_tx_buffer, data, len);
    
    /* 发送 */
    HAL_UART_Transmit(g_rs485_uart, g_rs485_tx_buffer, len, RS485_TIMEOUT);
}

// ==================== 接收 ====================

uint16_t rs485_receive(uint8_t* buffer, uint16_t max_len)
{
    uint16_t count = 0;
    
    /* 禁用中断读取 */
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

// ==================== 中断处理 ====================

void RS485_IRQHandler(void)
{
    /* 接收中断 */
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
    
    /* 空闲中断 */
    if (__HAL_UART_GET_FLAG(g_rs485_uart, UART_FLAG_IDLE))
    {
        /* 清除空闲标志 */
        __HAL_UART_CLEAR_IDLEFLAG(g_rs485_uart);
    }
}
