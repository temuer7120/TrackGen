/**
 * 从机RS485驱动头文件
 */

#ifndef __SLAVE_RS485_H
#define __SLAVE_RS485_H

#include <stdint.h>
#include "stm32f1xx_hal.h"

// ==================== 配置 ====================

#define RS485_RX_BUFFER_SIZE   256
#define RS485_TX_BUFFER_SIZE   256
#define RS485_TIMEOUT          1000

// ==================== 函数声明 ====================

void rs485_init(UART_HandleTypeDef* huart);
void rs485_send(uint8_t* data, uint16_t len);
uint16_t rs485_receive(uint8_t* buffer, uint16_t max_len);
uint8_t rs485_data_available(void);

void RS485_IRQHandler(void);

#endif /* __SLAVE_RS485_H */
