const avatars = [
    '😊', '😎', '🤖', '👽', '🦊', '🐱', '🐶', '🐼',
    '🦄', '🐲', '🦁', '🐯', '🐨', '🐸', '🐵', '🦉'
];

const emojis = [
    '😀', '😃', '😄', '😁', '😆', '😅', '🤣', '😂',
    '🙂', '😊', '😇', '🥰', '😍', '🤩', '😘', '😗',
    '😚', '😋', '😛', '😜', '🤪', '😝', '🤑', '🤗',
    '🤭', '🤫', '🤔', '🤐', '🤨', '😐', '😑', '😶',
    '😏', '😒', '🙄', '😬', '🤥', '😌', '😔', '😪',
    '🤤', '😴', '😷', '🤒', '🤕', '🤢', '🤮', '🤧',
    '🥵', '🥶', '🥴', '😵', '🤯', '🤠', '🥳', '😎',
    '🤓', '🧐', '😕', '😟', '🙁', '😮', '😯', '😲',
    '😳', '🥺', '😦', '😧', '😨', '😰', '😥', '😢',
    '😭', '😱', '😖', '😣', '😞', '😓', '😩', '😫',
    '😤', '😡', '😠', '🤬', '😈', '👿', '💀', '☠️',
    '💩', '👻', '👽', '👾', '🤖', '😺', '😸', '😹',
    '😻', '😼', '😽', '🙀', '😿', '😾', '👋', '🤚',
    '🖐', '✋', '🖖', '👌', '🤌', '🤏', '✌️', '🤞',
    '🤟', '🤘', '🤙', '👈', '👉', '👆', '🖕', '👇',
    '👍', '👎', '✊', '👊', '🤛', '🤜', '👏', '🙌',
    '👐', '🤲', '🙏', '💅', '🤝', '❤️', '🧡', '💛',
    '💚', '💙', '💜', '🖤', '🤍', '💔', '💣', '💫'
];

let ws = null;
let currentUserId = null;
let currentUserNickname = '';
let currentUserAvatar = '';
let selectedAvatarIndex = 0;
let privateChatWindows = new Map();
let currentEmojiTarget = null;

document.addEventListener('DOMContentLoaded', () => {
    initAvatarGrid();
    initEmojiGrid();
    bindEvents();
});

function initAvatarGrid() {
    const grid = document.getElementById('avatarGrid');
    grid.innerHTML = '';
    
    avatars.forEach((avatar, index) => {
        const option = document.createElement('div');
        option.className = 'avatar-option' + (index === 0 ? ' selected' : '');
        option.textContent = avatar;
        option.dataset.index = index;
        option.addEventListener('click', () => selectAvatar(index));
        grid.appendChild(option);
    });
}

function selectAvatar(index) {
    selectedAvatarIndex = index;
    document.querySelectorAll('.avatar-option').forEach((option, i) => {
        option.classList.toggle('selected', i === index);
    });
}

function initEmojiGrid() {
    const grid = document.getElementById('emojiGrid');
    grid.innerHTML = '';
    
    emojis.forEach(emoji => {
        const item = document.createElement('div');
        item.className = 'emoji-item';
        item.textContent = emoji;
        item.addEventListener('click', () => insertEmoji(emoji));
        grid.appendChild(item);
    });
}

function bindEvents() {
    document.getElementById('loginBtn').addEventListener('click', handleLogin);
    document.getElementById('nickname').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleLogin();
    });

    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    document.getElementById('publicEmojiBtn').addEventListener('click', (e) => {
        e.stopPropagation();
        toggleEmojiPicker('public');
    });

    document.getElementById('publicSendBtn').addEventListener('click', sendPublicMessage);
    document.getElementById('publicInput').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') sendPublicMessage();
    });

    document.addEventListener('click', (e) => {
        const picker = document.getElementById('emojiPicker');
        if (!picker.contains(e.target) && !e.target.classList.contains('emoji-btn')) {
            picker.classList.add('hidden');
        }
    });
}

function handleLogin() {
    const nickname = document.getElementById('nickname').value.trim();
    if (!nickname) {
        alert('请输入昵称');
        return;
    }
    if (nickname.length > 20) {
        alert('昵称不能超过20个字符');
        return;
    }

    connectWebSocket(nickname);
}

function connectWebSocket(nickname) {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}`;
    
    ws = new WebSocket(wsUrl);

    ws.onopen = () => {
        ws.send(JSON.stringify({
            type: 'login',
            nickname: nickname,
            avatarIndex: selectedAvatarIndex
        }));
    };

    ws.onmessage = (event) => {
        const message = JSON.parse(event.data);
        handleServerMessage(message);
    };

    ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        alert('连接服务器失败，请刷新页面重试');
    };

    ws.onclose = () => {
        console.log('WebSocket connection closed');
    };
}

function handleServerMessage(message) {
    switch (message.type) {
        case 'login_success':
            currentUserId = message.data.userId;
            currentUserNickname = message.data.nickname;
            currentUserAvatar = message.data.avatar;
            
            updateUserInfo();
            updateUserList(message.data.users);
            loadPublicMessages(message.data.messages);
            showChatPage();
            break;

        case 'user_join':
            addUserToList(message.data);
            addSystemMessage(`${message.data.nickname} 进入了聊天室`);
            break;

        case 'user_leave':
            removeUserFromList(message.data.id);
            addSystemMessage(`${message.data.nickname} 离开了聊天室`);
            break;

        case 'new_message':
            if (message.data.type === 'public_message') {
                addPublicMessage(message.data);
            }
            break;

        case 'private_message':
            handlePrivateMessage(message.data);
            break;

        case 'private_history':
            loadPrivateHistory(message.data);
            break;
    }
}

function updateUserInfo() {
    document.getElementById('currentAvatar').textContent = currentUserAvatar;
    document.getElementById('currentNickname').textContent = currentUserNickname;
}

function updateUserList(users) {
    const userList = document.getElementById('userList');
    userList.innerHTML = '';
    
    users.forEach(user => {
        addUserToList(user);
    });

    document.getElementById('onlineCount').textContent = users.length;
}

function addUserToList(user) {
    const userList = document.getElementById('userList');
    const existingItem = userList.querySelector(`[data-user-id="${user.id}"]`);
    if (existingItem) return;

    const item = document.createElement('div');
    item.className = 'user-item' + (user.id === currentUserId ? ' self' : '');
    item.dataset.userId = user.id;
    
    item.innerHTML = `
        <span class="avatar">${user.avatar}</span>
        <span class="user-name">${user.nickname}</span>
    `;

    if (user.id !== currentUserId) {
        item.addEventListener('click', () => openPrivateChat(user.id, user.nickname, user.avatar));
    }

    userList.appendChild(item);
    
    const currentCount = parseInt(document.getElementById('onlineCount').textContent);
    document.getElementById('onlineCount').textContent = currentCount + 1;
}

function removeUserFromList(userId) {
    const item = document.querySelector(`[data-user-id="${userId}"]`);
    if (item) {
        item.remove();
        const currentCount = parseInt(document.getElementById('onlineCount').textContent);
        document.getElementById('onlineCount').textContent = currentCount - 1;
    }
}

function showChatPage() {
    document.getElementById('loginPage').classList.add('hidden');
    document.getElementById('chatPage').classList.remove('hidden');
}

function switchTab(tab) {
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tab);
    });

    document.getElementById('publicPanel').classList.toggle('hidden', tab !== 'public');
    document.getElementById('privatePanel').classList.toggle('hidden', tab !== 'private');
}

function loadPublicMessages(messages) {
    messages.forEach(msg => {
        addPublicMessage(msg, true);
    });
}

function addPublicMessage(message, isHistory = false) {
    const container = document.getElementById('publicMessages');
    const msgEl = createMessageElement(message);
    container.appendChild(msgEl);
    
    if (!isHistory) {
        container.scrollTop = container.scrollHeight;
    }
}

function createMessageElement(message) {
    const isSelf = message.userId === currentUserId;
    const div = document.createElement('div');
    div.className = 'message' + (isSelf ? ' self' : '');
    
    const time = formatTime(message.timestamp);
    
    div.innerHTML = `
        <span class="avatar">${message.avatar}</span>
        <div class="message-content">
            <div class="sender-info">${isSelf ? '我' : message.nickname}</div>
            <div class="bubble">${escapeHtml(message.content)}</div>
            <div class="time">${time}</div>
        </div>
    `;
    
    return div;
}

function addSystemMessage(text) {
    const container = document.getElementById('publicMessages');
    const div = document.createElement('div');
    div.className = 'system-message';
    div.innerHTML = `<span>${escapeHtml(text)}</span>`;
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
}

function sendPublicMessage() {
    const input = document.getElementById('publicInput');
    const content = input.value.trim();
    
    if (!content) return;
    if (content.length > 500) {
        alert('消息不能超过500个字符');
        return;
    }

    ws.send(JSON.stringify({
        type: 'public_message',
        content: content
    }));

    input.value = '';
}

function toggleEmojiPicker(target) {
    const picker = document.getElementById('emojiPicker');
    currentEmojiTarget = target;
    
    if (picker.classList.contains('hidden')) {
        picker.classList.remove('hidden');
    } else {
        picker.classList.add('hidden');
    }
}

function insertEmoji(emoji) {
    const picker = document.getElementById('emojiPicker');
    
    if (currentEmojiTarget === 'public') {
        const input = document.getElementById('publicInput');
        input.value += emoji;
        input.focus();
    } else if (currentEmojiTarget && currentEmojiTarget.startsWith('private_')) {
        const userId = currentEmojiTarget.replace('private_', '');
        const input = document.querySelector(`[data-private-input="${userId}"]`);
        if (input) {
            input.value += emoji;
            input.focus();
        }
    }

    picker.classList.add('hidden');
}

function openPrivateChat(userId, nickname, avatar) {
    if (privateChatWindows.has(userId)) {
        return;
    }

    const container = document.getElementById('privateChatsContainer');
    
    const noChatEl = container.querySelector('.no-private-chat');
    if (noChatEl) {
        noChatEl.remove();
    }

    const windowEl = document.createElement('div');
    windowEl.className = 'private-chat-window';
    windowEl.dataset.userId = userId;
    
    windowEl.innerHTML = `
        <div class="private-chat-header">
            <div class="chat-title">
                <span class="avatar">${avatar}</span>
                <span class="title-text">${escapeHtml(nickname)}</span>
            </div>
            <button class="close-btn" data-close-user="${userId}">×</button>
        </div>
        <div class="private-messages" data-private-messages="${userId}"></div>
        <div class="private-input-area">
            <button class="emoji-btn" data-emoji-target="private_${userId}">😊</button>
            <div class="input-wrapper">
                <input type="text" data-private-input="${userId}" placeholder="输入消息..." maxlength="500">
                <button class="send-btn" data-send-to="${userId}">发送</button>
            </div>
        </div>
    `;

    container.appendChild(windowEl);
    privateChatWindows.set(userId, { nickname, avatar, element: windowEl });

    windowEl.querySelector('.close-btn').addEventListener('click', () => closePrivateChat(userId));
    windowEl.querySelector('[data-emoji-target]').addEventListener('click', (e) => {
        e.stopPropagation();
        currentEmojiTarget = `private_${userId}`;
        const picker = document.getElementById('emojiPicker');
        picker.classList.remove('hidden');
    });
    windowEl.querySelector('[data-send-to]').addEventListener('click', () => sendPrivateMessage(userId));
    windowEl.querySelector(`[data-private-input="${userId}"]`).addEventListener('keypress', (e) => {
        if (e.key === 'Enter') sendPrivateMessage(userId);
    });

    ws.send(JSON.stringify({
        type: 'get_private_history',
        withUserId: userId
    }));

    switchTab('private');
}

function closePrivateChat(userId) {
    const windowData = privateChatWindows.get(userId);
    if (windowData) {
        windowData.element.remove();
        privateChatWindows.delete(userId);
    }

    const container = document.getElementById('privateChatsContainer');
    if (privateChatWindows.size === 0) {
        container.innerHTML = `
            <div class="no-private-chat">
                <p>点击左侧用户头像开始私聊</p>
            </div>
        `;
    }
}

function sendPrivateMessage(toUserId) {
    const input = document.querySelector(`[data-private-input="${toUserId}"]`);
    const content = input.value.trim();
    
    if (!content) return;
    if (content.length > 500) {
        alert('消息不能超过500个字符');
        return;
    }

    ws.send(JSON.stringify({
        type: 'private_message',
        toUserId: toUserId,
        content: content
    }));

    input.value = '';
}

function handlePrivateMessage(message) {
    let chatUserId = null;
    
    if (message.fromUserId === currentUserId) {
        chatUserId = message.toUserId;
    } else {
        chatUserId = message.fromUserId;
    }

    if (!privateChatWindows.has(chatUserId)) {
        const userItem = document.querySelector(`[data-user-id="${chatUserId}"]`);
        if (userItem) {
            const avatar = message.fromUserId === currentUserId ? message.fromAvatar : message.toAvatar;
            const nickname = message.fromUserId === currentUserId ? message.toNickname : message.fromNickname;
            openPrivateChat(chatUserId, nickname, avatar);
        } else {
            return;
        }
    }

    addPrivateMessage(chatUserId, message);
}

function loadPrivateHistory(data) {
    const userId = data.withUserId;
    const windowData = privateChatWindows.get(userId);
    if (!windowData) return;

    const messagesContainer = windowData.element.querySelector(`[data-private-messages="${userId}"]`);
    messagesContainer.innerHTML = '';

    data.messages.forEach(msg => {
        addPrivateMessage(userId, msg, true);
    });
}

function addPrivateMessage(userId, message, isHistory = false) {
    const windowData = privateChatWindows.get(userId);
    if (!windowData) return;

    const messagesContainer = windowData.element.querySelector(`[data-private-messages="${userId}"]`);
    
    const isSelf = message.fromUserId === currentUserId;
    const div = document.createElement('div');
    div.className = 'message' + (isSelf ? ' self' : '');
    
    const avatar = isSelf ? currentUserAvatar : message.fromAvatar;
    const nickname = isSelf ? '我' : message.fromNickname;
    const time = formatTime(message.timestamp);
    
    div.innerHTML = `
        <span class="avatar">${avatar}</span>
        <div class="message-content">
            <div class="sender-info">${escapeHtml(nickname)}</div>
            <div class="bubble">${escapeHtml(message.content)}</div>
            <div class="time">${time}</div>
        </div>
    `;
    
    messagesContainer.appendChild(div);
    
    if (!isHistory) {
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }
}

function formatTime(timestamp) {
    const date = new Date(timestamp);
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();
    
    if (isToday) {
        return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    } else {
        const yesterday = new Date(now);
        yesterday.setDate(yesterday.getDate() - 1);
        const isYesterday = date.toDateString() === yesterday.toDateString();
        
        if (isYesterday) {
            return '昨天 ' + date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
        } else {
            return date.toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' }) + ' ' +
                   date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
        }
    }
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
