/**
 * RS485通信头文件 (主机)
 */

#ifndef __HOST_RS485_H
#define __HOST_RS485_H

#include <stdint.h>
#include "stm32f4xx_hal.h"
#include "protocol.h"

// ==================== 配置 ====================

#define RS485_RX_BUFFER_SIZE   512
#define RS485_TX_BUFFER_SIZE   512
#define RS485_TIMEOUT          1000
#define RS485_MAX_SLAVES       99

// ==================== 从机状态结构 ====================

typedef struct {
    uint8_t slave_id;
    uint8_t online;
    uint8_t status;
    int16_t blade_angle;
    int16_t axis_angle;
    uint16_t voltage;
    uint16_t current;
    uint16_t power;
    uint8_t error_code;
} SlaveStatus_t;

// ==================== 函数声明 ====================

void rs485_init(UART_HandleTypeDef* huart);
void rs485_send(uint8_t* data, uint16_t len);
uint16_t rs485_receive(uint8_t* buffer, uint16_t max_len);
uint8_t rs485_data_available(void);
void handle_slave_data(uint8_t* data, uint16_t len);
const SlaveStatus_t* get_slave_status(uint8_t slave_id);
uint8_t get_online_slaves(uint8_t* slave_list, uint16_t max_count);
void check_slave_timeout(void);

void RS485_IRQHandler(void);

#endif /* __HOST_RS485_H */
