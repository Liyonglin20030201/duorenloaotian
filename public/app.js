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

const MAX_PRIVATE_CHATS = 5;

let ws = null;
let currentUserId = null;
let currentUserNickname = '';
let currentUserAvatar = '';
let selectedAvatarIndex = 0;
let privateChatWindows = new Map();
let activePrivateChatId = null;
let unreadCounts = new Map();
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

    const sidebarToggle = document.getElementById('sidebarToggle');
    const sidebarClose = document.getElementById('sidebarClose');
    const sidebarOverlay = document.getElementById('sidebarOverlay');
    
    if (sidebarToggle) {
        sidebarToggle.addEventListener('click', openSidebar);
    }
    if (sidebarClose) {
        sidebarClose.addEventListener('click', closeSidebar);
    }
    if (sidebarOverlay) {
        sidebarOverlay.addEventListener('click', closeSidebar);
    }

    document.addEventListener('click', (e) => {
        const picker = document.getElementById('emojiPicker');
        if (!picker.contains(e.target) && !e.target.classList.contains('emoji-btn')) {
            picker.classList.add('hidden');
        }
    });
}

function openSidebar() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');
    if (sidebar) sidebar.classList.add('active');
    if (overlay) overlay.classList.add('active');
}

function closeSidebar() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');
    if (sidebar) sidebar.classList.remove('active');
    if (overlay) overlay.classList.remove('active');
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
        <div class="user-avatar-wrapper">
            <span class="avatar">${user.avatar}</span>
            <span class="user-unread-badge hidden" data-unread="${user.id}">0</span>
        </div>
        <span class="user-name">${user.nickname}</span>
    `;

    if (user.id !== currentUserId) {
        item.addEventListener('click', () => {
            closeSidebar();
            openPrivateChat(user.id, user.nickname, user.avatar);
        });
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

    const headerTitle = document.getElementById('headerTitle');
    if (headerTitle) {
        if (tab === 'public') {
            headerTitle.textContent = '🌐 公共频道';
        } else if (tab === 'private') {
            if (activePrivateChatId) {
                const chatData = privateChatWindows.get(activePrivateChatId);
                if (chatData) {
                    headerTitle.textContent = chatData.avatar + ' ' + chatData.nickname;
                }
            } else {
                headerTitle.textContent = '💬 私聊';
            }
        }
    }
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

function toggleEmojiPicker(target, inputElement = null) {
    const picker = document.getElementById('emojiPicker');
    currentEmojiTarget = target;
    
    if (picker.classList.contains('hidden')) {
        picker.classList.remove('hidden');
        
        const targetInput = inputElement || (target === 'public' ? document.getElementById('publicInput') : null);
        
        if (targetInput) {
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    positionEmojiPicker(targetInput);
                });
            });
        }
    } else {
        picker.classList.add('hidden');
    }
}

function positionEmojiPicker(inputElement) {
    const picker = document.getElementById('emojiPicker');
    if (!inputElement || !picker) return;

    const rect = inputElement.getBoundingClientRect();
    const pickerHeight = picker.offsetHeight || 250;
    const pickerWidth = picker.offsetWidth || 320;
    
    let top = rect.top - pickerHeight - 10;
    let left = rect.left;
    
    if (top < 10) {
        top = rect.bottom + 10;
    }
    
    if (left + pickerWidth > window.innerWidth) {
        left = window.innerWidth - pickerWidth - 10;
    }
    if (left < 10) {
        left = 10;
    }

    picker.style.position = 'fixed';
    picker.style.top = top + 'px';
    picker.style.left = left + 'px';
    picker.style.bottom = 'auto';
    picker.style.transform = 'none';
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

function openPrivateChat(userId, nickname, avatar, isUserInitiated = true) {
    closeSidebar();

    if (privateChatWindows.has(userId)) {
        setActivePrivateChat(userId);
        switchTab('private');
        if (isUserInitiated) {
            clearUnreadCount(userId);
        }
        return;
    }

    if (privateChatWindows.size >= MAX_PRIVATE_CHATS) {
        const firstUserId = privateChatWindows.keys().next().value;
        closePrivateChat(firstUserId, false);
    }

    const container = document.getElementById('privateChatsContainer');
    const tabsContainer = document.getElementById('privateChatsTabs');
    
    const noChatEl = container.querySelector('.no-private-chat');
    if (noChatEl) {
        noChatEl.remove();
    }

    const tabEl = document.createElement('div');
    tabEl.className = 'private-chat-tab';
    tabEl.dataset.userId = userId;
    tabEl.innerHTML = `
        <span class="tab-avatar">${avatar}</span>
        <span class="tab-name">${escapeHtml(nickname)}</span>
        <span class="tab-unread hidden" data-tab-unread="${userId}">0</span>
        <button class="tab-close" data-tab-close="${userId}">×</button>
    `;

    const windowEl = document.createElement('div');
    windowEl.className = 'private-chat-window';
    windowEl.dataset.userId = userId;
    
    windowEl.innerHTML = `
        <div class="private-messages" data-private-messages="${userId}"></div>
        <div class="private-input-area">
            <button class="emoji-btn" data-emoji-target="private_${userId}">😊</button>
            <div class="input-wrapper">
                <input type="text" data-private-input="${userId}" placeholder="输入消息..." maxlength="500">
                <button class="send-btn" data-send-to="${userId}">发送</button>
            </div>
        </div>
    `;

    tabsContainer.appendChild(tabEl);
    container.appendChild(windowEl);
    privateChatWindows.set(userId, { 
        nickname, 
        avatar, 
        element: windowEl, 
        tabElement: tabEl,
        openTime: Date.now()
    });

    tabsContainer.classList.remove('hidden');

    tabEl.addEventListener('click', (e) => {
        if (!e.target.classList.contains('tab-close')) {
            setActivePrivateChat(userId);
            switchTab('private');
            clearUnreadCount(userId);
        }
    });

    tabEl.querySelector('.tab-close').addEventListener('click', (e) => {
        e.stopPropagation();
        closePrivateChat(userId, true);
    });

    windowEl.querySelector('[data-emoji-target]').addEventListener('click', (e) => {
        e.stopPropagation();
        currentEmojiTarget = `private_${userId}`;
        const picker = document.getElementById('emojiPicker');
        picker.classList.remove('hidden');
        positionEmojiPicker(windowEl.querySelector(`[data-private-input="${userId}"]`));
    });

    windowEl.querySelector('[data-send-to]').addEventListener('click', () => sendPrivateMessage(userId));
    windowEl.querySelector(`[data-private-input="${userId}"]`).addEventListener('keypress', (e) => {
        if (e.key === 'Enter') sendPrivateMessage(userId);
    });

    windowEl.addEventListener('click', () => {
        clearUnreadCount(userId);
    });

    const existingUnread = unreadCounts.get(userId) || 0;
    if (existingUnread > 0) {
        const tabBadgeEl = tabEl.querySelector(`[data-tab-unread="${userId}"]`);
        if (tabBadgeEl) {
            tabBadgeEl.textContent = existingUnread > 99 ? '99+' : existingUnread;
            tabBadgeEl.classList.remove('hidden');
        }
        const userBadgeEl = document.querySelector(`[data-unread="${userId}"]`);
        if (userBadgeEl) {
            userBadgeEl.textContent = existingUnread > 99 ? '99+' : existingUnread;
            userBadgeEl.classList.remove('hidden');
        }
    }

    ws.send(JSON.stringify({
        type: 'get_private_history',
        withUserId: userId
    }));

    setActivePrivateChat(userId);
    switchTab('private');

    if (isUserInitiated) {
        clearUnreadCount(userId);
    }
}

function setActivePrivateChat(userId) {
    privateChatWindows.forEach((data, id) => {
        data.element.classList.toggle('active', id === userId);
        data.tabElement.classList.toggle('active', id === userId);
    });
    activePrivateChatId = userId;

    const headerTitle = document.getElementById('headerTitle');
    if (headerTitle) {
        const chatData = privateChatWindows.get(userId);
        if (chatData) {
            headerTitle.textContent = chatData.avatar + ' ' + chatData.nickname;
        }
    }
}

function clearUnreadCount(userId) {
    unreadCounts.set(userId, 0);
    
    const badgeEl = document.querySelector(`[data-unread="${userId}"]`);
    if (badgeEl) {
        badgeEl.textContent = '0';
        badgeEl.classList.add('hidden');
    }

    const tabBadgeEl = document.querySelector(`[data-tab-unread="${userId}"]`);
    if (tabBadgeEl) {
        tabBadgeEl.textContent = '0';
        tabBadgeEl.classList.add('hidden');
    }

    const privateTabBtn = document.querySelector('[data-tab="private"]');
    if (privateTabBtn) {
        updatePrivateTabBadge();
    }
}

function incrementUnreadCount(userId) {
    const current = unreadCounts.get(userId) || 0;
    const newCount = current + 1;
    unreadCounts.set(userId, newCount);

    const badgeEl = document.querySelector(`[data-unread="${userId}"]`);
    if (badgeEl) {
        badgeEl.textContent = newCount > 99 ? '99+' : newCount;
        badgeEl.classList.remove('hidden');
    }

    const tabBadgeEl = document.querySelector(`[data-tab-unread="${userId}"]`);
    if (tabBadgeEl) {
        tabBadgeEl.textContent = newCount > 99 ? '99+' : newCount;
        tabBadgeEl.classList.remove('hidden');
    }

    updatePrivateTabBadge();
}

function updatePrivateTabBadge() {
    const privateBtn = document.querySelector('[data-tab="private"]');
    if (!privateBtn) return;

    let existingBadge = privateBtn.querySelector('.tab-btn-unread');
    const totalUnread = Array.from(unreadCounts.values()).reduce((sum, count) => sum + count, 0);

    if (totalUnread > 0) {
        if (!existingBadge) {
            existingBadge = document.createElement('span');
            existingBadge.className = 'tab-btn-unread';
            privateBtn.appendChild(existingBadge);
        }
        existingBadge.textContent = totalUnread > 99 ? '99+' : totalUnread;
        existingBadge.classList.remove('hidden');
    } else {
        if (existingBadge) {
            existingBadge.classList.add('hidden');
        }
    }
}

function closePrivateChat(userId, focusNext = true) {
    const windowData = privateChatWindows.get(userId);
    if (windowData) {
        windowData.element.remove();
        windowData.tabElement.remove();
        privateChatWindows.delete(userId);
        unreadCounts.delete(userId);
    }

    const tabsContainer = document.getElementById('privateChatsTabs');
    const container = document.getElementById('privateChatsContainer');
    
    if (privateChatWindows.size === 0) {
        tabsContainer.classList.add('hidden');
        container.innerHTML = `
            <div class="no-private-chat">
                <p>点击左侧用户头像开始私聊</p>
            </div>
        `;
        activePrivateChatId = null;
    } else if (focusNext) {
        const nextUserId = privateChatWindows.keys().next().value;
        setActivePrivateChat(nextUserId);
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
    const isFromOthers = message.fromUserId !== currentUserId;
    
    if (message.fromUserId === currentUserId) {
        chatUserId = message.toUserId;
    } else {
        chatUserId = message.fromUserId;
    }

    if (!privateChatWindows.has(chatUserId)) {
        const userItem = document.querySelector(`[data-user-id="${chatUserId}"]`);
        if (userItem) {
            if (isFromOthers) {
                incrementUnreadCount(chatUserId);
            }
            const avatar = message.fromUserId === currentUserId ? message.fromAvatar : message.toAvatar;
            const nickname = message.fromUserId === currentUserId ? message.toNickname : message.fromNickname;
            openPrivateChat(chatUserId, nickname, avatar, false);
        } else {
            return;
        }
    } else {
        if (isFromOthers) {
            const isActiveChat = activePrivateChatId === chatUserId;
            const isPrivateTabActive = document.querySelector('[data-tab="private"]').classList.contains('active');
            
            if (!isActiveChat || !isPrivateTabActive) {
                incrementUnreadCount(chatUserId);
            }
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
