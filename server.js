const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const session = require('express-session');

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123'; // Đổi bằng biến môi trường khi chạy thật
const SESSION_SECRET = process.env.SESSION_SECRET || 'doi-chuoi-bi-mat-nay-khi-deploy';

const DATA_FILE = path.join(__dirname, 'data.json');
const UPLOAD_DIR = path.join(__dirname, 'uploads');

if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, UPLOAD_DIR),
    filename: (req, file, cb) => {
        const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
        cb(null, `${Date.now()}-${safeName}`);
    }
});

// Giới hạn 10MB/file
const upload = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 }
});

app.use(express.json());
app.use(session({
    secret: SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000
    }
}));

app.use(express.static(path.join(__dirname, 'public')));

const defaultData = {
    project: {
        name: "Project Riêng Của Tôi",
        status: "Đang làm",
        progress: 20,
        description: "Nơi ghi lại các mốc phát triển, sửa lỗi và ý tưởng mới."
    },
    logs: [
        {
            id: 1,
            type: "Ghi chú",
            title: "Khởi tạo trang cập nhật tiến độ",
            content: "Đã dựng xong trang web bằng HTML, CSS, JS và Node.js lưu trữ qua JSON.",
            date: new Date().toLocaleString('vi-VN'),
            isPublic: true,
            attachment: null,
            comments: [
                {
                    id: 101,
                    author: "Hệ thống",
                    text: "Người ngoài có thể xem bài công khai, tải file và để lại bình luận tại đây.",
                    date: new Date().toLocaleString('vi-VN')
                }
            ]
        }
    ]
};

function readData() {
    if (!fs.existsSync(DATA_FILE)) {
        fs.writeFileSync(DATA_FILE, JSON.stringify(defaultData, null, 2), 'utf-8');
        return defaultData;
    }
    const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
    // Đảm bảo dữ liệu cũ tương thích khi nâng cấp
    data.logs = (data.logs || []).map(log => ({
        ...log,
        isPublic: typeof log.isPublic === 'boolean' ? log.isPublic : true,
        comments: Array.isArray(log.comments) ? log.comments : []
    }));
    return data;
}

function writeData(data) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

function isAdmin(req) {
    return Boolean(req.session && req.session.isAdmin);
}

function requireAdmin(req, res, next) {
    if (!isAdmin(req)) {
        return res.status(401).json({ error: "Chỉ chủ project mới có quyền thực hiện thao tác này." });
    }
    next();
}

// --- API xác thực Admin ---
app.get('/api/me', (req, res) => {
    res.json({ isAdmin: isAdmin(req) });
});

app.post('/api/login', (req, res) => {
    const { password } = req.body || {};
    if (password === ADMIN_PASSWORD) {
        req.session.isAdmin = true;
        return res.json({ success: true, isAdmin: true });
    }
    return res.status(401).json({ error: "Mật khẩu không đúng." });
});

app.post('/api/logout', (req, res) => {
    req.session.destroy(() => {
        res.json({ success: true, isAdmin: false });
    });
});

// --- API lấy dữ liệu ---
app.get('/api/data', (req, res) => {
    const data = readData();
    const admin = isAdmin(req);
    const visibleLogs = admin ? data.logs : data.logs.filter(log => log.isPublic);

    res.json({
        isAdmin: admin,
        project: data.project,
        logs: visibleLogs
    });
});

// --- API chỉ dành cho Admin ---
app.put('/api/project', requireAdmin, (req, res) => {
    const data = readData();
    const { name, status, progress, description } = req.body;

    if (name !== undefined) data.project.name = name.trim();
    if (status !== undefined) data.project.status = status;
    if (progress !== undefined) data.project.progress = Math.min(100, Math.max(0, Number(progress)));
    if (description !== undefined) data.project.description = description.trim();

    writeData(data);
    res.json(data.project);
});

app.post('/api/logs', requireAdmin, upload.single('file'), (req, res) => {
    const data = readData();
    const { type, title, content, isPublic } = req.body;
    if (!title || !content) {
        return res.status(400).json({ error: "Cần nhập tiêu đề và nội dung!" });
    }

    const newLog = {
        id: Date.now(),
        type: type || "Ghi chú",
        title: title.trim(),
        content: content.trim(),
        date: new Date().toLocaleString('vi-VN'),
        isPublic: isPublic === 'true' || isPublic === true,
        attachment: req.file ? {
            storedName: req.file.filename,
            originalName: req.file.originalname,
            size: req.file.size
        } : null,
        comments: []
    };

    data.logs.unshift(newLog);
    writeData(data);
    res.status(201).json(newLog);
});

app.delete('/api/logs/:id', requireAdmin, (req, res) => {
    const data = readData();
    const id = Number(req.params.id);
    const target = data.logs.find(log => log.id === id);

    if (target && target.attachment) {
        const filePath = path.join(UPLOAD_DIR, path.basename(target.attachment.storedName));
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }

    data.logs = data.logs.filter(log => log.id !== id);
    writeData(data);
    res.json({ success: true });
});

app.delete('/api/logs/:logId/comments/:commentId', requireAdmin, (req, res) => {
    const data = readData();
    const log = data.logs.find(l => l.id === Number(req.params.logId));
    if (!log) return res.status(404).json({ error: "Không tìm thấy bản cập nhật." });

    const commentId = Number(req.params.commentId);
    log.comments = (log.comments || []).filter(c => c.id !== commentId);
    writeData(data);
    res.json({ success: true });
});

// --- API bình luận (người ngoài được phép bình luận trên bài công khai) ---
app.post('/api/logs/:id/comments', (req, res) => {
    const data = readData();
    const log = data.logs.find(l => l.id === Number(req.params.id));

    if (!log) {
        return res.status(404).json({ error: "Không tìm thấy bản cập nhật." });
    }
    if (!log.isPublic && !isAdmin(req)) {
        return res.status(403).json({ error: "Không thể bình luận bài riêng tư." });
    }

    const author = String(req.body.author || '').trim().slice(0, 60);
    const text = String(req.body.text || '').trim().slice(0, 1000);

    if (!author || !text) {
        return res.status(400).json({ error: "Vui lòng nhập tên và nội dung bình luận." });
    }

    const newComment = {
        id: Date.now(),
        author,
        text,
        date: new Date().toLocaleString('vi-VN')
    };

    log.comments = log.comments || [];
    log.comments.push(newComment);
    writeData(data);
    res.status(201).json(newComment);
});

// --- API tải file đính kèm (người ngoài chỉ tải được file của bài công khai) ---
app.get('/api/files/:storedName', (req, res) => {
    const fileName = path.basename(req.params.storedName);
    const filePath = path.join(UPLOAD_DIR, fileName);
    if (!fs.existsSync(filePath)) {
        return res.status(404).json({ error: "Không tìm thấy file." });
    }

    const data = readData();
    const matched = data.logs.find(l => l.attachment && l.attachment.storedName === fileName);
    if (matched && !matched.isPublic && !isAdmin(req)) {
        return res.status(403).json({ error: "File này thuộc bản cập nhật riêng tư." });
    }

    const downloadName = matched ? matched.attachment.originalName : fileName;
    res.download(filePath, downloadName);
});

// --- API xuất toàn bộ dữ liệu (chỉ Admin) ---
app.get('/api/export/json', requireAdmin, (req, res) => {
    const data = readData();
    res.setHeader('Content-Disposition', 'attachment; filename="project-progress.json"');
    res.type('application/json').send(JSON.stringify(data, null, 2));
});

app.get('/api/export/markdown', requireAdmin, (req, res) => {
    const { project, logs } = readData();
    const lines = [
        `# ${project.name}`,
        `- Trạng thái: ${project.status}`,
        `- Tiến độ: ${project.progress}%`,
        `- Mô tả: ${project.description}`,
        '',
        '## Lịch sử cập nhật',
        ...logs.map(l => [
            `### [${l.type}] ${l.title} (${l.date})`,
            l.content,
            l.attachment ? `- File đính kèm: ${l.attachment.originalName}` : '',
            ''
        ].filter(Boolean).join('
'))
    ];

    res.setHeader('Content-Disposition', 'attachment; filename="devlog.md"');
    res.type('text/markdown; charset=utf-8').send(lines.join('
'));
});

app.listen(PORT, () => {
    console.log(`Server đang chạy tại: http://localhost:${PORT}`);
    console.log(`Mật khẩu Admin hiện tại: ${ADMIN_PASSWORD === 'admin123' ? 'admin123 (nên đổi bằng biến môi trường ADMIN_PASSWORD)' : '[đã đặt qua ADMIN_PASSWORD]'}`);
});
