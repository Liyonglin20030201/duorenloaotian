const WebSocket = require('ws');
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 8080;

const server = http.createServer((req, res) => {
    let filePath = '.' + req.url;
    if (filePath === './') {
        filePath = './public/index.html';
    }

    const extname = String(path.extname(filePath)).toLowerCase();
    const mimeTypes = {
        '.html': 'text/html',
        '.js': 'text/javascript',
        '.css': 'text/css',
        '.json': 'application/json',
        '.png': 'image/png',
        '.jpg': 'image/jpg',
        '.gif': 'image/gif',
        '.svg': 'image/svg+xml'
    };

    const contentType = mimeTypes[extname] || 'application/octet-stream';

    fs.readFile(filePath, (error, content) => {
        if (error) {
            if (error.code === 'ENOENT') {
                res.writeHead(404);
                res.end('File not found');
            } else {
                res.writeHead(500);
                res.end('Server Error: ' + error.code);
            }
        } else {
            res.writeHead(200, { 'Content-Type': contentType });
            res.end(content, 'utf-8');
        }
    });
});

const wss = new WebSocket.Server({ server });

const users = new Map();
const publicMessages = [];
const privateMessages = new Map();
const THREE_DAYS = 3 * 24 * 60 * 60 * 1000;

const avatars = [
    '😊', '😎', '🤖', '👽', '🦊', '🐱', '🐶', '🐼',
    '🦄', '🐲', '🦁', '🐯', '🐨', '🐸', '🐵', '🦉'
];

function cleanupOldMessages() {
    const now = Date.now();
    
    for (let i = publicMessages.length - 1; i >= 0; i--) {
        if (now - publicMessages[i].timestamp > THREE_DAYS) {
            publicMessages.splice(0, i + 1);
            break;
        }
    }

    for (const [key, messages] of privateMessages) {
        for (let i = messages.length - 1; i >= 0; i--) {
            if (now - messages[i].timestamp > THREE_DAYS) {
                messages.splice(0, i + 1);
                break;
            }
        }
    }
}

function getPrivateChatId(userId1, userId2) {
    const ids = [userId1, userId2].sort();
    return `${ids[0]}_${ids[1]}`;
}

function broadcastToAll(message, excludeIds = []) {
    const messageString = JSON.stringify(message);
    wss.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN && !excludeIds.includes(client.userId)) {
            client.send(messageString);
        }
    });
}

function sendToUser(userId, message) {
    const messageString = JSON.stringify(message);
    wss.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN && client.userId === userId) {
            client.send(messageString);
        }
    });
}

function getUserList() {
    const userList = [];
    users.forEach((user, userId) => {
        userList.push({
            id: userId,
            nickname: user.nickname,
            avatar: user.avatar
        });
    });
    return userList;
}

wss.on('connection', (ws) => {
    let userId = null;

    ws.on('message', (data) => {
        try {
            const message = JSON.parse(data);
            cleanupOldMessages();

            switch (message.type) {
                case 'login':
                    const avatarIndex = parseInt(message.avatarIndex, 10);
                    userId = Date.now().toString() + Math.random().toString(36).substr(2, 9);
                    ws.userId = userId;
                    
                    users.set(userId, {
                        nickname: message.nickname || '匿名用户',
                        avatar: avatars[avatarIndex % avatars.length]
                    });

                    ws.send(JSON.stringify({
                        type: 'login_success',
                        data: {
                            userId: userId,
                            nickname: message.nickname,
                            avatar: avatars[avatarIndex % avatars.length],
                            users: getUserList(),
                            messages: publicMessages
                        }
                    }));

                    broadcastToAll({
                        type: 'user_join',
                        data: {
                            id: userId,
                            nickname: message.nickname,
                            avatar: avatars[avatarIndex % avatars.length]
                        }
                    }, [userId]);
                    break;

                case 'public_message':
                    const user = users.get(userId);
                    const publicMsg = {
                        id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
                        type: 'public_message',
                        userId: userId,
                        nickname: user ? user.nickname : '未知用户',
                        avatar: user ? user.avatar : '😊',
                        content: message.content,
                        timestamp: Date.now()
                    };
                    publicMessages.push(publicMsg);
                    broadcastToAll({
                        type: 'new_message',
                        data: publicMsg
                    });
                    break;

                case 'private_message':
                    const sender = users.get(userId);
                    const receiver = users.get(message.toUserId);
                    
                    if (receiver) {
                        const privateMsg = {
                            id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
                            type: 'private_message',
                            fromUserId: userId,
                            toUserId: message.toUserId,
                            fromNickname: sender ? sender.nickname : '未知用户',
                            toNickname: receiver ? receiver.nickname : '未知用户',
                            fromAvatar: sender ? sender.avatar : '😊',
                            toAvatar: receiver ? receiver.avatar : '😊',
                            content: message.content,
                            timestamp: Date.now()
                        };

                        const chatId = getPrivateChatId(userId, message.toUserId);
                        if (!privateMessages.has(chatId)) {
                            privateMessages.set(chatId, []);
                        }
                        privateMessages.get(chatId).push(privateMsg);

                        sendToUser(userId, {
                            type: 'private_message',
                            data: privateMsg
                        });
                        sendToUser(message.toUserId, {
                            type: 'private_message',
                            data: privateMsg
                        });
                    }
                    break;

                case 'get_private_history':
                    const historyChatId = getPrivateChatId(userId, message.withUserId);
                    const historyMessages = privateMessages.get(historyChatId) || [];
                    ws.send(JSON.stringify({
                        type: 'private_history',
                        data: {
                            withUserId: message.withUserId,
                            messages: historyMessages
                        }
                    }));
                    break;
            }
        } catch (error) {
            console.error('Error parsing message:', error);
        }
    });

    ws.on('close', () => {
        if (userId && users.has(userId)) {
            const userData = users.get(userId);
            users.delete(userId);

            broadcastToAll({
                type: 'user_leave',
                data: {
                    id: userId,
                    nickname: userData.nickname
                }
            });
        }
    });

    ws.on('error', (error) => {
        console.error('WebSocket error:', error);
    });
});

server.listen(PORT, () => {
    console.log(`服务器运行在 http://localhost:${PORT}`);
    console.log(`WebSocket 服务运行在 ws://localhost:${PORT}`);
});
