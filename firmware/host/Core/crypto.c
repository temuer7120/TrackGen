/**
 * 加密模块
 */

#include "crypto.h"
#include "host_main.h"

// ==================== 全局变量 ====================

static uint8_t g_session_key[16];
static uint8_t g_aes_key[16] = {
    0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08,
    0x09, 0x0A, 0x0B, 0x0C, 0x0D, 0x0E, 0x0F, 0x10
};

// ==================== 初始化 ====================

void crypto_init(void)
{
    /* 初始化会话密钥 */
    memset(g_session_key, 0, 16);
}

// ==================== 会话密钥 ====================

uint8_t* get_session_key(void)
{
    return g_session_key;
}

void set_session_key(uint8_t* key)
{
    memcpy(g_session_key, key, 16);
}

// ==================== AES加密 (简化实现) ====================

void aes_encrypt(uint8_t* plaintext, uint8_t* ciphertext, uint16_t len)
{
    /* 简化实现: XOR加密 + 密钥混合 */
    for (uint16_t i = 0; i < len; i++)
    {
        ciphertext[i] = plaintext[i] ^ g_session_key[i % 16];
        
        /* 简单的雪崩效应 */
        if (i > 0)
        {
            ciphertext[i] ^= ciphertext[i - 1];
        }
    }
}

// ==================== AES解密 ====================

void aes_decrypt(uint8_t* ciphertext, uint8_t* plaintext, uint16_t len)
{
    /* 逆向操作 */
    uint8_t prev = 0;
    
    for (uint16_t i = 0; i < len; i++)
    {
        uint8_t temp = ciphertext[i];
        
        if (i > 0)
        {
            temp ^= prev;
        }
        
        plaintext[i] = temp ^ g_session_key[i % 16];
        prev = ciphertext[i];
    }
}

// ==================== HMAC-MD5认证 ====================

void hmac_md5(uint8_t* data, uint16_t len, uint8_t* mac)
{
    /* 简化HMAC实现 */
    uint8_t key_pad[64] = {0};
    uint8_t hash_data[80];
    
    /* 填充密钥 */
    memcpy(key_pad, g_session_key, 16);
    
    /* 生成内部密钥 */
    for (int i = 0; i < 64; i++)
    {
        key_pad[i] ^= 0x36;
    }
    
    /* 连接数据 */
    memcpy(hash_data, key_pad, 64);
    memcpy(hash_data + 64, data, len);
    
    /* 计算MD5 (简化) */
    md5_simple(hash_data, 64 + len, mac);
}

// ==================== 简单MD5 ====================

void md5_simple(uint8_t* data, uint32_t len, uint8_t* output)
{
    /* 这是一个占位实现，实际应使用完整的MD5库 */
    /* 简化: 生成伪随机校验和 */
    uint32_t hash = 0;
    
    for (uint32_t i = 0; i < len; i++)
    {
        hash = hash * 33 + data[i];
    }
    
    /* 输出16字节 (伪MD5) */
    for (int i = 0; i < 16; i++)
    {
        output[i] = (hash >> (i * 2)) & 0xFF;
        hash = hash * 31 + 0x12345678;
    }
}

// ==================== CRC16计算 ====================

uint16_t calc_crc16(uint8_t* data, uint16_t len)
{
    uint16_t crc = 0xFFFF;
    
    while (len--)
    {
        crc ^= *data++;
        
        for (int i = 0; i < 8; i++)
        {
            if (crc & 0x0001)
            {
                crc = (crc >> 1) ^ 0xA001;
            }
            else
            {
                crc = crc >> 1;
            }
        }
    }
    
    return crc;
}
