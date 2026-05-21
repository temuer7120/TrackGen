/**
 * LoRa通信头文件
 */

#ifndef __LORA_H
#define __LORA_H

#include <stdint.h>
#include <string.h>
#include "stm32f4xx_hal.h"

// ==================== 配置 ====================

#define LORA_RX_BUFFER_SIZE   512
#define LORA_TX_BUFFER_SIZE   512

// ==================== 函数声明 ====================

void lora_init(UART_HandleTypeDef* huart);
void lora_send_command(const char* cmd);
void lora_send(uint8_t* data, uint16_t len);
uint16_t lora_receive(uint8_t* buffer, uint16_t max_len);
uint8_t lora_data_available(void);
uint8_t get_signal_strength(void);

void LORA_IRQHandler(void);

#endif /* __LORA_H */
