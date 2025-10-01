const socket = io();

const navItems = document.querySelectorAll('.nav-item');
const pages = document.querySelectorAll('.page');
const connectionForm = document.getElementById('connectionForm');
const connectBtn = document.getElementById('connectBtn');
const disconnectBtn = document.getElementById('disconnectBtn');
const connectionError = document.getElementById('connectionError');
const chatMessages = document.getElementById('chatMessages');
const consoleLogs = document.getElementById('consoleLogs');
const chatInput = document.getElementById('chatInput');
const sendMessageBtn = document.getElementById('sendMessage');
const chatInputSection = document.getElementById('chatInputSection');
const clearChatBtn = document.getElementById('clearChat');
const clearConsoleBtn = document.getElementById('clearConsole');
const autoScrollToggle = document.getElementById('autoScrollToggle');

const statusIndicators = document.querySelectorAll('.status-indicator');
const statusTexts = document.querySelectorAll('.status-text');

let isConnected = false;
let isConnecting = false;
let currentFilter = 'all';

document.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
    updateUI();
});

function setupEventListeners() {
    navItems.forEach(item => {
        item.addEventListener('click', () => {
            const targetPage = item.getAttribute('data-page');
            switchPage(targetPage);
        });
    });
    
    connectionForm.addEventListener('submit', handleConnect);
    disconnectBtn.addEventListener('click', handleDisconnect);
    
    chatInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });
    
    sendMessageBtn.addEventListener('click', sendMessage);
    
    if (clearChatBtn) {
        clearChatBtn.addEventListener('click', clearChat);
    }
    
    if (clearConsoleBtn) {
        clearConsoleBtn.addEventListener('click', clearConsole);
    }
    
    const consoleTabs = document.querySelectorAll('.console-tab');
    consoleTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            consoleTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            currentFilter = tab.getAttribute('data-filter');
            filterChatMessages();
        });
    });
    
    socket.on('connectionStatus', handleConnectionStatus);
    socket.on('connectionError', handleConnectionError);
    socket.on('chatMessage', handleChatMessage);
    socket.on('consoleLog', handleConsoleLog);
}

function switchPage(pageId) {
    navItems.forEach(item => item.classList.remove('active'));
    pages.forEach(page => page.classList.remove('active'));
    
    const targetNav = document.querySelector(`[data-page="${pageId}"]`);
    const targetPage = document.getElementById(`${pageId}Page`);
    
    if (targetNav && targetPage) {
        targetNav.classList.add('active');
        targetPage.classList.add('active');
    }
}

function handleConnect(e) {
    e.preventDefault();
    
    if (isConnecting) return;
    
    const formData = new FormData(connectionForm);
    const config = {
        ip: formData.get('serverIp').trim(),
        port: parseInt(formData.get('serverPort')),
        username: formData.get('username').trim(),
        password: formData.get('password').trim(),
        version: formData.get('version') || '1.21.3'
    };
    
    if (!config.ip || !config.port || !config.username) {
        showError('Please fill in all required fields');
        return;
    }
    
    if (config.port < 1 || config.port > 65535) {
        showError('Port must be between 1 and 65535');
        return;
    }
    
    if (config.username.length < 3 || config.username.length > 16) {
        showError('Username must be between 3 and 16 characters');
        return;
    }
    
    isConnecting = true;
    hideError();
    updateUI();
    addConsoleLog('info', `Attempting to connect to ${config.ip}:${config.port} as ${config.username}...`);
    
    socket.emit('connectBot', config);
}

function handleDisconnect() {
    if (!isConnected) return;
    
    socket.emit('disconnectBot');
    addConsoleLog('info', 'Disconnecting from server...');
}

function sendMessage() {
    const message = chatInput.value.trim();
    if (!message || !isConnected) return;
    
    socket.emit('sendMessage', message);
    chatInput.value = '';
}

function handleConnectionStatus(data) {
    isConnected = data.isConnected;
    isConnecting = false;
    updateUI();
    
    if (data.isConnected) {
        addConsoleLog('success', `Successfully connected to server!`);
        hideError();
    }
}

function handleConnectionError(error) {
    isConnecting = false;
    isConnected = false;
    updateUI();
    showError(error);
    addConsoleLog('error', `Connection failed: ${error}`);
}

function handleChatMessage(data) {
    addChatMessage(data);
}

function handleConsoleLog(data) {
    addConsoleLog(data.type, data.message);
}

function updateUI() {
    statusIndicators.forEach(indicator => {
        indicator.className = 'status-indicator';
        if (isConnecting) {
            indicator.classList.add('connecting');
        } else if (isConnected) {
            indicator.classList.add('connected');
        } else {
            indicator.classList.add('disconnected');
        }
    });
    
    statusTexts.forEach(text => {
        if (isConnecting) {
            text.textContent = 'Connecting...';
        } else if (isConnected) {
            text.textContent = 'Connected';
        } else {
            text.textContent = 'Disconnected';
        }
    });
    
    connectBtn.disabled = isConnecting || isConnected;
    connectBtn.className = isConnecting ? 'btn btn-connect btn-loading' : 'btn btn-connect';
    
    disconnectBtn.style.display = isConnected ? 'flex' : 'none';
    connectBtn.style.display = isConnected ? 'none' : 'flex';
    
    chatInputSection.style.display = isConnected ? 'block' : 'none';
    
    const inputs = connectionForm.querySelectorAll('input, select');
    inputs.forEach(input => {
        input.disabled = isConnecting || isConnected;
    });
}

function addChatMessage(data) {
    const messageElement = document.createElement('div');
    messageElement.className = `terminal-line ${data.type}`;
    messageElement.setAttribute('data-type', data.type);
    
    const timestamp = data.timestamp || new Date().toLocaleTimeString();
    
    let prompt = '$';
    if (data.type === 'incoming') {
        prompt = '<';
    } else if (data.type === 'outgoing') {
        prompt = '>';
    }
    
    messageElement.innerHTML = `
        <span class="line-prompt">${prompt}</span>
        <span class="line-content"><strong>${escapeHtml(data.username)}:</strong> ${escapeHtml(data.message)}</span>
    `;
    
    chatMessages.appendChild(messageElement);
    scrollToBottom(chatMessages);
    
    while (chatMessages.children.length > 100) {
        chatMessages.removeChild(chatMessages.firstChild);
    }
    
    filterChatMessages();
}

function addConsoleLog(type, message) {
    const logElement = document.createElement('div');
    logElement.className = `terminal-line ${type}`;
    
    const timestamp = new Date().toLocaleTimeString();
    const typeText = type.toUpperCase();
    
    logElement.innerHTML = `
        <span class="timestamp">[${timestamp}]</span>
        <span class="log-level">[${typeText}]</span>
        <span class="line-content">${escapeHtml(message)}</span>
    `;
    
    consoleLogs.appendChild(logElement);
    
    if (autoScrollToggle && autoScrollToggle.checked) {
        scrollToBottom(consoleLogs);
    }
    
    while (consoleLogs.children.length > 200) {
        consoleLogs.removeChild(consoleLogs.firstChild);
    }
}

function filterChatMessages() {
    const messages = chatMessages.querySelectorAll('.terminal-line');
    messages.forEach(msg => {
        const type = msg.getAttribute('data-type');
        if (currentFilter === 'all') {
            msg.style.display = 'flex';
        } else if (currentFilter === 'chat') {
            msg.style.display = (type === 'incoming' || type === 'system') ? 'flex' : 'none';
        } else if (currentFilter === 'commands') {
            msg.style.display = type === 'outgoing' ? 'flex' : 'none';
        }
    });
}

function showError(message) {
    const errorMessageElement = connectionError.querySelector('.error-message');
    errorMessageElement.textContent = message;
    connectionError.style.display = 'flex';
}

function hideError() {
    connectionError.style.display = 'none';
}

function clearChat() {
    chatMessages.innerHTML = `
        <div class="terminal-line system">
            <span class="line-prompt">$</span>
            <span class="line-content">Chat cleared at ${new Date().toLocaleTimeString()}</span>
        </div>
    `;
}

function clearConsole() {
    consoleLogs.innerHTML = `
        <div class="terminal-line info">
            <span class="timestamp">[${new Date().toLocaleTimeString()}]</span>
            <span class="log-level">[INFO]</span>
            <span class="line-content">Console cleared</span>
        </div>
    `;
}

function scrollToBottom(element) {
    element.scrollTop = element.scrollHeight;
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

socket.on('connectionStatus', (data) => {
    if (data.isConnected) {
        setTimeout(() => {
            if (chatInput) {
                chatInput.focus();
            }
        }, 500);
    }
});
