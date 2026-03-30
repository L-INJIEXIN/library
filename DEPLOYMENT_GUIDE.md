# 图书馆管理系统云端部署指南

## 概述
本文档指导如何将本地图书馆管理系统部署到云端，让任何人都可以通过网址访问。

## 部署方案对比

### 方案一：Vercel（推荐，最简单）
- **优点**: 免费、自动SSL、GitHub自动部署
- **缺点**: 无状态应用（会话可能丢失）
- **适合**: 小型项目、演示用途

### 方案二：Heroku（经典选择）
- **优点**: 稳定、支持多种数据库
- **缺点**: 免费额度有限
- **适合**: 需要持久化存储的项目

### 方案三：云服务器（阿里云/腾讯云）
- **优点**: 完全控制、可扩展性强
- **缺点**: 需要技术维护、成本较高
- **适合**: 生产环境、商业应用

## 快速部署步骤（Vercel方案）

### 1. 准备代码
确保您的代码已经修改为云端适配版本：
- 端口使用 `process.env.PORT`
- 会话配置支持生产环境
- 已创建 `vercel.json` 配置文件

### 2. 创建GitHub仓库
```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/您的用户名/library-system.git
git push -u origin main
```

### 3. 部署到Vercel
1. 访问 [vercel.com](https://vercel.com)
2. 使用GitHub账号登录
3. 点击 "New Project"
4. 导入您的GitHub仓库
5. 保持默认配置，点击 "Deploy"

### 4. 配置环境变量（可选）
在Vercel项目设置中，添加环境变量：
- `SESSION_SECRET`: 随机字符串（增强安全性）
- `NODE_ENV`: `production`

### 5. 访问您的应用
部署完成后，Vercel会提供一个类似 `https://your-app.vercel.app` 的网址

## 详细部署教程

### Heroku部署步骤

1. **安装Heroku CLI**
   ```bash
   # Windows
   winget install Heroku.CLI
   
   # 或下载安装包
   https://devcenter.heroku.com/articles/heroku-cli
   ```

2. **登录Heroku**
   ```bash
   heroku login
   ```

3. **创建Heroku应用**
   ```bash
   heroku create your-library-app-name
   ```

4. **设置环境变量**
   ```bash
   heroku config:set SESSION_SECRET=your-secret-key
   heroku config:set NODE_ENV=production
   ```

5. **部署代码**
   ```bash
   git push heroku main
   ```

### 云服务器部署步骤

1. **购买云服务器**
   - 阿里云ECS：最低配置（1核1G）约30元/月
   - 腾讯云CVM：类似配置

2. **服务器配置**
   ```bash
   # 连接服务器
   ssh root@your-server-ip
   
   # 安装Node.js
   curl -fsSL https://deb.nodesource.com/setup_16.x | sudo -E bash -
   sudo apt-get install -y nodejs
   
   # 安装PM2（进程管理）
   npm install -g pm2
   ```

3. **部署应用**
   ```bash
   # 上传代码到服务器
   scp -r ./* root@your-server-ip:/opt/library-system
   
   # 在服务器上安装依赖
   cd /opt/library-system
   npm install
   
   # 使用PM2启动应用
   pm2 start server.js --name library-system
   pm2 startup
   pm2 save
   ```

4. **配置Nginx反向代理**
   ```nginx
   server {
       listen 80;
       server_name your-domain.com;
       
       location / {
           proxy_pass http://localhost:3000;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection 'upgrade';
           proxy_set_header Host $host;
           proxy_cache_bypass $http_upgrade;
       }
   }
   ```

## 数据库考虑

当前系统使用文件存储用户数据，在云端部署时需要考虑：

### 短期解决方案
- 使用云平台的临时存储（Vercel/Heroku的文件系统是临时的）
- 适合演示和测试用途

### 长期解决方案
1. **MongoDB Atlas**（免费层）
2. **PlanetScale**（MySQL兼容）
3. **Supabase**（PostgreSQL）

## 域名配置（可选）

如果您有自己的域名：

1. **Vercel**: 在项目设置中添加自定义域名
2. **Heroku**: 需要验证域名（付费功能）
3. **云服务器**: 在域名DNS中添加A记录指向服务器IP

## 监控和维护

### 基本监控
- **Vercel**: 内置分析和监控
- **Heroku**: 使用Heroku Metrics
- **云服务器**: 安装监控工具如New Relic

### 日志管理
```bash
# 查看实时日志
pm2 logs library-system

# 查看特定时间的日志
pm2 logs library-system --lines 100
```

## 故障排除

### 常见问题

1. **应用无法启动**
   - 检查端口配置
   - 查看部署日志
   - 验证环境变量

2. **会话不持久**
   - 检查会话配置
   - 考虑使用Redis存储会话

3. **静态文件404**
   - 验证静态文件路径
   - 检查public目录结构

### 调试技巧

```javascript
// 在生产环境中添加调试信息
if (process.env.NODE_ENV === 'production') {
    console.log = function() {}; // 禁用控制台日志
}
```

## 安全建议

1. **环境变量**
   - 不要硬编码敏感信息
   - 使用强密码作为SESSION_SECRET

2. **HTTPS**
   - 确保生产环境启用HTTPS
   - 配置安全头信息

3. **输入验证**
   - 对所有用户输入进行验证
   - 防止SQL注入和XSS攻击

## 成本估算

| 平台 | 免费额度 | 付费起步 | 推荐用途 |
|------|----------|----------|----------|
| Vercel | 100GB带宽/月 | $20/月 | 演示、小型项目 |
| Heroku | 550小时/月 | $7/月 | 中小型应用 |
| 阿里云 | 无 | ~30元/月 | 生产环境 |
| 腾讯云 | 无 | ~30元/月 | 生产环境 |

## 下一步

1. 选择适合您的部署方案
2. 按照对应方案的步骤进行部署
3. 测试所有功能是否正常
4. 考虑数据持久化方案（如需要）

如有问题，请参考对应平台的官方文档或联系技术支持。