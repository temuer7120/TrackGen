# 轨道式风力发电机控制系统 - 阿里云部署指南

## 一、服务器准备

### 1.1 购买阿里云服务器
```
推荐配置:
- 实例: ECS u1 (2核2G) 或以上
- 系统: Ubuntu 22.04 LTS / CentOS 8
- 带宽: 5Mbps 或以上
- 存储: 40GB SSD
```

### 1.2 域名配置 (TrackGen.top)
```
1. 登录阿里云域名控制台
2. 进入域名解析设置
3. 添加记录:
   - 记录类型: A
   - 主机记录: @
   - 记录值: [你的服务器公网IP]
   - TTL: 600

4. 如需www子域名:
   - 记录类型: CNAME
   - 主机记录: www
   - 记录值: @ 或你的域名
```

---

## 二、服务器环境配置

### 2.1 连接服务器
```bash
ssh root@你的服务器IP
```

### 2.2 安装基础软件
```bash
# Ubuntu 22.04
apt update && apt upgrade -y
apt install -y curl wget git nginx certbot python3-certbot-nginx

# 安装 Node.js 18.x
curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
apt install -y nodejs

# 验证安装
node -v  # 应该显示 v18.x.x
npm -v
```

### 2.3 安装 PM2 (进程管理器)
```bash
npm install -g pm2
```

---

## 三、项目部署

### 3.1 创建项目目录
```bash
mkdir -p /var/www/trackgen
cd /var/www/trackgen
```

### 3.2 上传代码
有三种方式：

**方式1: Git 拉取 (如果代码在 GitHub/GitLab)**
```bash
git clone https://github.com/你的用户名/trackgen.git .
```

**方式2: SCP 上传 (本地 → 服务器)**
```bash
# 在本地执行
scp -r ./src root@服务器IP:/var/www/trackgen/
scp -r ./public root@服务器IP:/var/www/trackgen/
scp package.json next.config.ts tsconfig.json .coze root@服务器IP:/var/www/trackgen/
```

**方式3: 打包后上传**
```bash
# 本地打包
tar -czvf trackgen.tar.gz src public package.json next.config.ts tsconfig.json .coze
# 上传到服务器后解压
tar -xzvf trackgen.tar.gz
```

### 3.3 安装依赖
```bash
cd /var/www/trackgen
npm install
```

### 3.4 构建项目
```bash
npm run build
```

---

## 四、Nginx 配置

### 4.1 创建 Nginx 配置文件
```bash
nano /etc/nginx/sites-available/trackgen
```

### 4.2 配置文件内容
```nginx
server {
    listen 80;
    server_name trackgen.top www.trackgen.top;

    # 前端静态文件
    root /var/www/trackgen/.next;
    index index.html;

    # Next.js API 代理
    location /api {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    # WebSocket 代理 (如果用到)
    location /ws {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }

    # 静态资源缓存
    location /_next/static {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    # Next.js 服务端渲染
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

### 4.3 启用站点
```bash
ln -s /etc/nginx/sites-available/trackgen /etc/nginx/sites-enabled/
nginx -t  # 测试配置
systemctl reload nginx
```

---

## 五、SSL 证书 (HTTPS)

### 5.1 申请 Let's Encrypt 免费证书
```bash
certbot --nginx -d trackgen.top -d www.trackgen.top
```

### 5.2 自动续期设置
```bash
certbot renew --dry-run  # 测试续期
# 自动续期已配置在 /etc/cron.d/certbot
```

---

## 六、PM2 进程管理

### 6.1 创建 PM2 配置文件
```bash
nano /var/www/trackgen/ecosystem.config.js
```

### 6.2 配置文件内容
```javascript
module.exports = {
  apps: [{
    name: 'trackgen',
    script: 'node_modules/next/dist/bin/next',
    args: 'start -p 3000',
    cwd: '/var/www/trackgen',
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: '1G',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    error_file: '/var/log/trackgen-error.log',
    out_file: '/var/log/trackgen-out.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss'
  }]
}
```

### 6.3 启动服务
```bash
cd /var/www/trackgen
pm2 start ecosystem.config.js
pm2 save
pm2 startup  # 设置开机自启
```

---

## 七、模拟器部署 (可选)

如果你还想部署模拟器:

### 7.1 创建模拟器目录
```bash
mkdir -p /var/www/trackgen-simulator
```

### 7.2 部署模拟器
```bash
cd /var/www/trackgen-simulator
# 上传 simulator 目录内容
cp -r /path/to/simulator/* .
npm install
```

### 7.3 模拟器 Nginx 配置
```bash
nano /etc/nginx/sites-available/trackgen-simulator
```

```nginx
server {
    listen 80;
    server_name sim.trackgen.top;

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    location /ws {
        proxy_pass http://127.0.0.1:8080;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

### 7.4 启动模拟器
```bash
pm2 start server.js --name simulator
pm2 save
```

---

## 八、域名解析配置

在阿里云DNS控制台添加:

```
主机记录    记录类型    记录值           TTL
@          A          你的服务器IP     600
www        CNAME      trackgen.top     600
sim        CNAME      trackgen.top     600  (如需模拟器子域名)
```

---

## 九、防火墙配置

```bash
# 开放端口
ufw allow 22    # SSH
ufw allow 80    # HTTP
ufw allow 443   # HTTPS
ufw enable
```

阿里云安全组也要开放 80/443 端口!

---

## 十、常用命令

```bash
# 查看服务状态
pm2 status
pm2 logs trackgen

# 重启服务
pm2 restart trackgen

# 查看 Nginx 状态
systemctl status nginx

# 查看错误日志
tail -f /var/log/trackgen-error.log
tail -f /var/log/nginx/error.log

# SSL 证书续期
certbot renew
```

---

## 十一、完整部署脚本

创建一个一键部署脚本:
```bash
nano /var/www/trackgen/deploy.sh
```

```bash
#!/bin/bash
set -e

echo "开始部署 TrackGen..."

cd /var/www/trackgen

# 拉取最新代码
git pull

# 安装依赖
npm install

# 构建
npm run build

# 重启服务
pm2 restart trackgen

echo "部署完成!"
```

```bash
chmod +x /var/www/trackgen/deploy.sh
```

---

## 十二、访问地址

部署成功后访问:
- **主系统**: https://trackgen.top
- **模拟器**: https://sim.trackgen.top (如配置)
