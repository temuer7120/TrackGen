# 主机固件 Makefile
# 目标: STM32F407

PROJECT_NAME = host_firmware
TARGET = STM32F407

# 工具链
PREFIX = arm-none-eabi-
CC = $(PREFIX)gcc
AS = $(PREFIX)gcc -x assembler-with-cpp
CP = $(PREFIX)objcopy
SZ = $(PREFIX)size

# 目录
BUILD_DIR = build
CORE_DIR = Core
INC_DIR = Inc

# 源文件
C_SOURCES =  \
$(CORE_DIR)/main.c \
$(CORE_DIR)/protocol.c \
$(CORE_DIR)/lora.c \
$(CORE_DIR)/rs485.c \
$(CORE_DIR)/mpu6050.c \
$(CORE_DIR)/crypto.c \
$(CORE_DIR)/dance.c

ASM_SOURCES =  \
startup_stm32f407xx.s

# 包含路径
C_INCLUDES =  \
-I$(INC_DIR)

# 定义
DEFS =  \
-DUSE_HAL_DRIVER \
-DSTM32F407xx

# 编译选项
MCU = -mcpu=cortex-m4 -mthumb -mfloat-abi=hard -mfpu=fpv4-sp-d16 -u _write_float

AS_DEFS =  \
- DUSE_HAL_DRIVER \
- DSTM32F407xx

C_DEFS =  \
- DUSE_HAL_DRIVER \
- DSTM32F407xx

# 编译选项
ASFLAGS = $(MCU) $(AS_DEFS) -I../Inc -Wall -fdata-sections -ffunction-sections

CFLAGS = $(MCU) $(C_DEFS) $(C_INCLUDES) -Wall -fdata-sections -ffunction-sections -fsingle-precision-constant -fno-builtin

OPT = -O2
CFLAGS += $(OPT)

# 链接选项
LDSCRIPT = STM32F407VETx_FLASH.ld
LIBS = -lc -lm -lnosys
LIBDIR =
LDFLAGS = $(MCU) -specs=nano.specs -T$(LDSCRIPT) $(LIBDIR) $(LIBS) -Wl,-Map=$(BUILD_DIR)/$(PROJECT_NAME).map,--cref -Wl,--gc-sections

# 目标
all: $(BUILD_DIR)/$(PROJECT_NAME).elf

# 创建构建目录
$(BUILD_DIR):
	mkdir -p $@

# 编译规则
$(BUILD_DIR)/%.o: %.c Makefile | $(BUILD_DIR)
	$(CC) -c $(CFLAGS) -Wa,-a,-ad,-alms=$(BUILD_DIR)/$(PROJECT_NAME).lst $< -o $@

$(BUILD_DIR)/%.o: %.s Makefile | $(BUILD_DIR)
	$(AS) -c $(CFLAGS) $(ASFLAGS) $< -o $@

$(BUILD_DIR)/$(PROJECT_NAME).elf: $(OBJECTS) Makefile
	$(CC) $(OBJECTS) $(LDFLAGS) -o $@
	$(SZ) $@

# HEX文件
$(BUILD_DIR)/$(PROJECT_NAME).hex: $(BUILD_DIR)/$(PROJECT_NAME).elf
	$(CP) -O ihex $< $@

# 二进制文件
$(BUILD_DIR)/$(PROJECT_NAME).bin: $(BUILD_DIR)/$(PROJECT_NAME).elf
	$(CP) -O binary $< $@

# 清理
clean:
	rm -fR $(BUILD_DIR)

# 烧录 (使用ST-Link)
flash: $(BUILD_DIR)/$(PROJECT_NAME).elf
	st-flash write $(BUILD_DIR)/$(PROJECT_NAME).bin 0x8000000

# 调试
debug: $(BUILD_DIR)/$(PROJECT_NAME).elf
	openocd -f interface/stlink.cfg -f target/stm32f4.cfg -c "program $(BUILD_DIR)/$(PROJECT_NAME).elf verify reset exit"

.PHONY: all clean flash debug
