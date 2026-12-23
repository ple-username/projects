const projectNameDisplay = document.getElementById('projectNameDisplay');
const projectDescDisplay = document.getElementById('projectDescDisplay');
const projectStatusBadge = document.getElementById('projectStatusBadge');
const progressText = document.getElementById('progressText');
const progressFill = document.getElementById('progressFill');

const exportJsonBtn = document.getElementById('exportJsonBtn');
const exportMdBtn = document.getElementById('exportMdBtn');
const toggleEditBtn = document.getElementById('toggleEditBtn');
const authBtn = document.getElementById('authBtn');
const loginForm = document.getElementById('loginForm');
const adminPasswordInput = document.getElementById('adminPasswordInput');
const loginError = document.getElementById('loginError');

const projectForm = document.getElementById('projectForm');
const projectNameInput = document.getElementById('projectNameInput');
const projectDescInput = document.getElementById('projectDescInput');
const projectStatusInput = document.getElementById('projectStatusInput');
const projectProgressInput = document.getElementById('projectProgressInput');

const newLogCard = document.getElementById('newLogCard');
const logForm = document.getElementById('logForm');
const logsList = document.getElementById('logsList');

let currentIsAdmin = false;

function updateAdminUI(isAdmin) {
    currentIsAdmin = isAdmin;
    exportJsonBtn.classList.toggle('hidden', !isAdmin);
    exportMdBtn.classList.toggle('hidden', !isAdmin);
    toggleEditBtn.classList.toggle('hidden', !isAdmin);
    newLogCard.classList.toggle('hidden', !isAdmin);
    authBtn.textContent = isAdmin ? 'Đăng xuất' : 'Đăng nhập Admin';

    if (isAdmin) {
        loginForm.classList.add('hidden');
        loginError.classList.add('hidden');
    } else {
        projectForm.classList.add('hidden');
    }
}

authBtn.addEventListener('click', async () => {
    if (currentIsAdmin) {
        await fetch('/api/logout', { method: 'POST' });
        await loadData();
    } else {
        loginForm.classList.toggle('hidden');
        loginError.classList.add('hidden');
        adminPasswordInput.focus();
    }
});

loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: adminPasswordInput.value })
    });

    if (!res.ok) {
        const err = await res.json();
        loginError.textContent = err.error || 'Đăng nhập thất bại.';
        loginError.classList.remove('hidden');
        return;
    }

    adminPasswordInput.value = '';
    loginForm.classList.add('hidden');
    await loadData();
});

toggleEditBtn.addEventListener('click', () => {
    projectForm.classList.toggle('hidden');
});

async function loadData() {
    const res = await fetch('/api/data');
    const data = await res.json();
    updateAdminUI(Boolean(data.isAdmin));
    renderProject(data.project);
    renderLogs(data.logs);
}

function renderProject(p) {
    projectNameDisplay.textContent = p.name;
    projectDescDisplay.textContent = p.description;
    projectStatusBadge.textContent = p.status;
    projectStatusBadge.className = 'badge';
    if (p.status === 'Hoàn thành') projectStatusBadge.classList.add('status-done');
    if (p.status === 'Tạm dừng') projectStatusBadge.classList.add('status-pause');

    progressText.textContent = `${p.progress}%`;
    progressFill.style.width = `${p.progress}%`;

    projectNameInput.value = p.name;
    projectDescInput.value = p.description;
    projectStatusInput.value = p.status;
    projectProgressInput.value = p.progress;
}

function renderLogs(logs) {
    logsList.innerHTML = '';
    if (logs.length === 0) {
        logsList.innerHTML = '<p style="color:#94a3b8;">Chưa có bản cập nhật công khai nào.</p>';
        return;
    }

    logs.forEach(log => {
        const el = document.createElement('div');
        el.className = 'log-item';
        if (log.type === 'Sửa lỗi') el.classList.add('type-fix');
        if (log.type === 'Ghi chú') el.classList.add('type-note');

        const header = document.createElement('div');
        header.className = 'log-header';

        const meta = document.createElement('div');
        meta.className = 'log-meta';
        meta.innerHTML = `<span class="log-tag"></span><span>•</span><span class="log-date"></span>`;
        meta.querySelector('.log-tag').textContent = log.type;
        meta.querySelector('.log-date').textContent = log.date;

        if (!log.isPublic) {
            const priv = document.createElement('span');
            priv.className = 'private-pill';
            priv.textContent = 'Riêng tư';
            meta.appendChild(priv);
        }

        header.appendChild(meta);

        if (currentIsAdmin) {
            const delBtn = document.createElement('button');
            delBtn.className = 'btn-delete';
            delBtn.textContent = 'Xóa';
            delBtn.addEventListener('click', async () => {
                await fetch(`/api/logs/${log.id}`, { method: 'DELETE' });
                loadData();
            });
            header.appendChild(delBtn);
        }

        const titleEl = document.createElement('div');
        titleEl.className = 'log-title';
        titleEl.textContent = log.title;

        const contentEl = document.createElement('div');
        contentEl.className = 'log-content';
        contentEl.textContent = log.content;

        el.appendChild(header);
        el.appendChild(titleEl);
        el.appendChild(contentEl);

        if (log.attachment) {
            const link = document.createElement('a');
            link.className = 'attachment-link';
            link.href = `/api/files/${encodeURIComponent(log.attachment.storedName)}`;
            link.textContent = `Tải file: ${log.attachment.originalName}`;
            el.appendChild(link);
        }

        // Khu vực bình luận cho người ngoài & admin
        const commentsSection = document.createElement('div');
        commentsSection.className = 'comments-section';

        const comments = Array.isArray(log.comments) ? log.comments : [];
        const commentsTitle = document.createElement('div');
        commentsTitle.className = 'comments-title';
        commentsTitle.textContent = `Bình luận (${comments.length})`;
        commentsSection.appendChild(commentsTitle);

        const commentsList = document.createElement('div');
        commentsList.className = 'comments-list';

        comments.forEach(c => {
            const cItem = document.createElement('div');
            cItem.className = 'comment-item';

            const cHeader = document.createElement('div');
            cHeader.className = 'comment-header';

            const cLeft = document.createElement('div');
            const cAuthor = document.createElement('span');
            cAuthor.className = 'comment-author';
            cAuthor.textContent = c.author;
            const cDate = document.createElement('span');
            cDate.className = 'comment-date';
            cDate.textContent = ` • ${c.date}`;
            cLeft.appendChild(cAuthor);
            cLeft.appendChild(cDate);
            cHeader.appendChild(cLeft);

            if (currentIsAdmin) {
                const cDel = document.createElement('button');
                cDel.className = 'btn-delete';
                cDel.textContent = 'Xóa';
                cDel.addEventListener('click', async () => {
                    await fetch(`/api/logs/${log.id}/comments/${c.id}`, { method: 'DELETE' });
                    loadData();
                });
                cHeader.appendChild(cDel);
            }

            const cText = document.createElement('div');
            cText.className = 'comment-text';
            cText.textContent = c.text;

            cItem.appendChild(cHeader);
            cItem.appendChild(cText);
            commentsList.appendChild(cItem);
        });

        commentsSection.appendChild(commentsList);

        const commentForm = document.createElement('form');
        commentForm.className = 'comment-form';
        commentForm.innerHTML = `
            <div class="row">
                <input type="text" class="comment-author-input" placeholder="Tên của bạn..." maxlength="60" required style="flex: 0 0 170px;">
                <input type="text" class="comment-text-input" placeholder="Viết bình luận..." maxlength="1000" required>
                <button type="submit" class="btn-small">Gửi</button>
            </div>
        `;

        commentForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const author = commentForm.querySelector('.comment-author-input').value;
            const text = commentForm.querySelector('.comment-text-input').value;
            const res = await fetch(`/api/logs/${log.id}/comments`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ author, text })
            });
            if (res.ok) {
                loadData();
            }
        });

        commentsSection.appendChild(commentForm);
        el.appendChild(commentsSection);

        logsList.appendChild(el);
    });
}

projectForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const res = await fetch('/api/project', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            name: projectNameInput.value,
            description: projectDescInput.value,
            status: projectStatusInput.value,
            progress: Number(projectProgressInput.value)
        })
    });
    if (res.ok) {
        projectForm.classList.add('hidden');
        loadData();
    }
});

logForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append('type', document.getElementById('logType').value);
    formData.append('title', document.getElementById('logTitle').value);
    formData.append('content', document.getElementById('logContent').value);
    formData.append('isPublic', document.getElementById('logIsPublic').checked ? 'true' : 'false');

    const fileInput = document.getElementById('logFile');
    if (fileInput.files[0]) {
        formData.append('file', fileInput.files[0]);
    }

    const res = await fetch('/api/logs', {
        method: 'POST',
        body: formData
    });

    if (res.ok) {
        logForm.reset();
        document.getElementById('logIsPublic').checked = true;
        loadData();
    }
});

loadData();
