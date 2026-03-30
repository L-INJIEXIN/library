const express = require('express');
const bcrypt = require('bcryptjs');
const session = require('express-session');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// 中间件设置
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// 会话管理
app.use(session({
    secret: process.env.SESSION_SECRET || 'library-system-secret-key',
    resave: false,
    saveUninitialized: false,
    cookie: { 
        maxAge: 24 * 60 * 60 * 1000, // 24小时
        secure: process.env.NODE_ENV === 'production', // 生产环境启用HTTPS
        httpOnly: true,
        sameSite: 'lax'
    }
}));

// 用户数据文件路径
const USERS_FILE = path.join(__dirname, 'data', 'users.json');

// 确保数据目录存在
if (!fs.existsSync(path.dirname(USERS_FILE))) {
    fs.mkdirSync(path.dirname(USERS_FILE), { recursive: true });
}

// 初始化用户数据文件
if (!fs.existsSync(USERS_FILE)) {
    fs.writeFileSync(USERS_FILE, JSON.stringify([], null, 2));
}

// 读取用户数据
function readUsers() {
    try {
        const data = fs.readFileSync(USERS_FILE, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        console.error('读取用户数据失败:', error);
        return [];
    }
}

// 保存用户数据
function saveUsers(users) {
    try {
        fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2));
        return true;
    } catch (error) {
        console.error('保存用户数据失败:', error);
        return false;
    }
}

// 检查用户是否已登录的中间件
function requireLogin(req, res, next) {
    if (req.session.user) {
        next();
    } else {
        res.status(401).json({ 
            success: false, 
            message: '请先登录' 
        });
    }
}

// API路由

// 用户注册
app.post('/api/register', async (req, res) => {
    try {
        const { username, password, email } = req.body;
        
        // 验证输入
        if (!username || !password || !email) {
            return res.status(400).json({
                success: false,
                message: '用户名、密码和邮箱不能为空'
            });
        }
        
        if (username.length < 3) {
            return res.status(400).json({
                success: false,
                message: '用户名至少3个字符'
            });
        }
        
        if (password.length < 6) {
            return res.status(400).json({
                success: false,
                message: '密码至少6个字符'
            });
        }
        
        // 检查用户是否已存在
        const users = readUsers();
        const existingUser = users.find(user => 
            user.username === username || user.email === email
        );
        
        if (existingUser) {
            return res.status(400).json({
                success: false,
                message: '用户名或邮箱已存在'
            });
        }
        
        // 加密密码
        const hashedPassword = await bcrypt.hash(password, 10);
        
        // 创建新用户
        const newUser = {
            id: Date.now().toString(),
            username,
            password: hashedPassword,
            email,
            createdAt: new Date().toISOString(),
            role: 'user' // 默认用户角色
        };
        
        users.push(newUser);
        
        if (saveUsers(users)) {
            res.json({
                success: true,
                message: '注册成功',
                user: {
                    id: newUser.id,
                    username: newUser.username,
                    email: newUser.email
                }
            });
        } else {
            res.status(500).json({
                success: false,
                message: '注册失败，请稍后重试'
            });
        }
        
    } catch (error) {
        console.error('注册错误:', error);
        res.status(500).json({
            success: false,
            message: '服务器错误，请稍后重试'
        });
    }
});

// 用户登录
app.post('/api/login', async (req, res) => {
    try {
        const { username, password, rememberMe } = req.body;
        
        // 验证输入
        if (!username || !password) {
            return res.status(400).json({
                success: false,
                message: '用户名和密码不能为空'
            });
        }
        
        // 查找用户
        const users = readUsers();
        const user = users.find(u => u.username === username);
        
        if (!user) {
            return res.status(400).json({
                success: false,
                message: '用户名或密码错误'
            });
        }
        
        // 验证密码
        const isValidPassword = await bcrypt.compare(password, user.password);
        
        if (!isValidPassword) {
            return res.status(400).json({
                success: false,
                message: '用户名或密码错误'
            });
        }
        
        // 设置会话
        req.session.user = {
            id: user.id,
            username: user.username,
            email: user.email,
            role: user.role
        };
        
        // 如果选择"记住我"，延长会话时间
        if (rememberMe) {
            req.session.cookie.maxAge = 30 * 24 * 60 * 60 * 1000; // 30天
        }
        
        res.json({
            success: true,
            message: '登录成功',
            user: req.session.user
        });
        
    } catch (error) {
        console.error('登录错误:', error);
        res.status(500).json({
            success: false,
            message: '服务器错误，请稍后重试'
        });
    }
});

// 用户退出
app.post('/api/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            console.error('退出登录错误:', err);
            return res.status(500).json({
                success: false,
                message: '退出失败'
            });
        }
        
        res.json({
            success: true,
            message: '已退出登录'
        });
    });
});

// 获取当前用户信息
app.get('/api/user', requireLogin, (req, res) => {
    res.json({
        success: true,
        user: req.session.user
    });
});

// 检查登录状态
app.get('/api/check-auth', (req, res) => {
    if (req.session.user) {
        res.json({
            success: true,
            isLoggedIn: true,
            user: req.session.user
        });
    } else {
        res.json({
            success: true,
            isLoggedIn: false
        });
    }
});

// 页面路由

// 登录页面
app.get('/login', (req, res) => {
    if (req.session.user) {
        return res.redirect('/dashboard');
    }
    res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

// 注册页面
app.get('/register', (req, res) => {
    if (req.session.user) {
        return res.redirect('/dashboard');
    }
    res.sendFile(path.join(__dirname, 'public', 'register.html'));
});

// 仪表板页面（需要登录）
app.get('/dashboard', (req, res) => {
    if (!req.session.user) {
        return res.redirect('/login');
    }
    res.sendFile(path.join(__dirname, 'public', 'dashboard.html'));
});

// 根路径重定向到登录页
app.get('/', (req, res) => {
    if (req.session.user) {
        res.redirect('/dashboard');
    } else {
        res.redirect('/login');
    }
});

// 启动服务器
app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 图书馆管理系统服务器已启动`);
    console.log(`📱 本机访问: http://localhost:${PORT}`);
    console.log(`📱 局域网访问: http://192.168.58.9:${PORT}`);
    console.log(`🌐 所有网络接口已监听`);
    console.log(`🔐 登录页面: http://localhost:${PORT}/login`);
    console.log(`📝 注册页面: http://localhost:${PORT}/register`);
    console.log(`🏠 仪表板: http://localhost:${PORT}/dashboard`);
});

// 优雅关闭
process.on('SIGINT', () => {
    console.log('\n👋 服务器正在关闭...');
    process.exit(0);
});