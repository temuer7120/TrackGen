/**
 * LoRa通信模块
 */

#include "lora.h"
#include "host_main.h"

// ==================== 全局变量 ====================

static UART_HandleTypeDef* g_lora_uart;
static uint8_t g_lora_rx_buffer[LORA_RX_BUFFER_SIZE];
static uint16_t g_lora_rx_head = 0;
static uint16_t g_lora_rx_tail = 0;
static int8_t g_signal_strength = -100;

// ==================== 初始化 ====================

void lora_init(UART_HandleTypeDef* huart)
{
    g_lora_uart = huart;
    
    /* LoRa复位 */
    HAL_GPIO_WritePin(LORA_RESET_PORT, LORA_RESET_PIN, GPIO_PIN_RESET);
    HAL_Delay(10);
    HAL_GPIO_WritePin(LORA_RESET_PORT, LORA_RESET_PIN, GPIO_PIN_SET);
    HAL_Delay(100);
    
    /* 初始化LoRa模块 */
    lora_send_command("AT\r\n");
    HAL_Delay(100);
    
    /* 设置工作模式 */
    lora_send_command("AT+MODE=0\r\n");  // 透传模式
    HAL_Delay(100);
    
    /* 设置空中速率 */
    lora_send_command("AT+DR=5\r\n");   // 21.9kbps
    HAL_Delay(100);
    
    /* 设置功率 */
    lora_send_command("AT+PW=14\r\n");  // 14dBm
    HAL_Delay(100);
    
    /* 启用接收中断 */
    __HAL_UART_ENABLE_IT(huart, UART_IT_RXNE);
}

// ==================== 发送命令 ====================

void lora_send_command(const char* cmd)
{
    HAL_UART_Transmit(g_lora_uart, (uint8_t*)cmd, strlen(cmd), 100);
}

// ==================== 发送数据 ====================

void lora_send(uint8_t* data, uint16_t len)
{
    HAL_UART_Transmit(g_lora_uart, data, len, 1000);
}

// ==================== 接收数据 ====================

uint16_t lora_receive(uint8_t* buffer, uint16_t max_len)
{
    uint16_t count = 0;
    
    /* 禁用中断读取 */
    __HAL_UART_DISABLE_IT(g_lora_uart, UART_IT_RXNE);
    
    while (g_lora_rx_head != g_lora_rx_tail && count < max_len)
    {
        buffer[count++] = g_lora_rx_buffer[g_lora_rx_tail];
        g_lora_rx_tail = (g_lora_rx_tail + 1) % LORA_RX_BUFFER_SIZE;
    }
    
    __HAL_UART_ENABLE_IT(g_lora_uart, UART_IT_RXNE);
    
    return count;
}

// ==================== 状态检查 ====================

uint8_t lora_data_available(void)
{
    return g_lora_rx_head != g_lora_rx_tail;
}

// ==================== 信号强度 ====================

uint8_t get_signal_strength(void)
{
    /* 读取RSSI */
    lora_send_command("AT+RSSI?\r\n");
    HAL_Delay(50);
    
    /* 返回信号强度 (简化实现) */
    return (uint8_t)(-g_signal_strength);
}

// ==================== 中断处理 ====================

void LORA_IRQHandler(void)
{
    if (__HAL_UART_GET_FLAG(g_lora_uart, UART_FLAG_RXNE))
    {
        uint8_t data = (uint8_t)(g_lora_uart->DR & 0xFF);
        
        uint16_t next_head = (g_lora_rx_head + 1) % LORA_RX_BUFFER_SIZE;
        if (next_head != g_lora_rx_tail)
        {
            g_lora_rx_buffer[g_lora_rx_head] = data;
            g_lora_rx_head = next_head;
        }
    }
}
