/**
 * 加密模块头文件
 */

#ifndef __CRYPTO_H
#define __CRYPTO_H

#include <stdint.h>

// ==================== 函数声明 ====================

void crypto_init(void);
uint8_t* get_session_key(void);
void set_session_key(uint8_t* key);

void aes_encrypt(uint8_t* plaintext, uint8_t* ciphertext, uint16_t len);
void aes_decrypt(uint8_t* ciphertext, uint8_t* plaintext, uint16_t len);

void hmac_md5(uint8_t* data, uint16_t len, uint8_t* mac);
void md5_simple(uint8_t* data, uint32_t len, uint8_t* output);

uint16_t calc_crc16(uint8_t* data, uint16_t len);

#endif /* __CRYPTO_H */
