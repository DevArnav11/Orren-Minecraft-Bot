// Socket.IO connection
const socket = io();

// DOM elements
const connectionForm = document.getElementById('connectionForm');
const connectBtn = document.getElementById('connectBtn');
const disconnectBtn = document.getElementById('disconnectBtn');
const connectionError = document.getElementById('connectionError');
const connectionStatus = document.getElementById('connectionStatus');
const chatMessages = document.getElementById('chatMessages');
const consoleLogs = document.getElementById('consoleLogs');
const chatInput = document.getElementById('chatInput');
const sendMessageBtn = document.getElementById('sendMessage');
const chatInputSection = document.getElementById('chatInputSection');
const clearConsoleBtn = document.getElementById('clearConsole');

// State
let isConnected = false;
let isConnecting = false;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
    updateUI();
});

function setupEventListeners() {
    // Form submission
    connectionForm.addEventListener('submit', handleConnect);
    
    // Disconnect button
    disconnectBtn.addEventListener('click', handleDisconnect);
    
    // Chat input
    chatInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });
    
    sendMessageBtn.addEventListener('click', sendMessage);
    
    // Clear console
    clearConsoleBtn.addEventListener('click', clearConsole);
    
    // Socket events
    socket.on('connectionStatus', handleConnectionStatus);
    socket.on('connectionError', handleConnectionError);
    socket.on('chatMessage', handleChatMessage);
    socket.on('consoleLog', handleConsoleLog);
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
        version: formData.get('version') || '1.21.1'
    };
    
    // Validation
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
    
    // Start connection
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
    const statusIndicator = connectionStatus.querySelector('.status-indicator');
    const statusText = connectionStatus.querySelector('.status-text');
    
    // Update connection status
    statusIndicator.className = 'status-indicator';
    if (isConnecting) {
        statusIndicator.classList.add('connecting');
        statusText.textContent = 'Connecting...';
    } else if (isConnected) {
        statusIndicator.classList.add('connected');
        statusText.textContent = 'Connected';
    } else {
        statusIndicator.classList.add('disconnected');
        statusText.textContent = 'Disconnected';
    }
    
    // Update buttons
    connectBtn.disabled = isConnecting || isConnected;
    connectBtn.className = isConnecting ? 'btn btn-primary btn-loading' : 'btn btn-primary';
    
    disconnectBtn.style.display = isConnected ? 'block' : 'none';
    connectBtn.style.display = isConnected ? 'none' : 'block';
    
    // Update chat input
    chatInputSection.style.display = isConnected ? 'block' : 'none';
    
    // Update form inputs
    const inputs = connectionForm.querySelectorAll('input');
    inputs.forEach(input => {
        input.disabled = isConnecting || isConnected;
    });
}

function addChatMessage(data) {
    const messageElement = document.createElement('div');
    messageElement.className = `chat-message ${data.type}`;
    
    const timestamp = data.timestamp || new Date().toLocaleTimeString();
    messageElement.innerHTML = `
        <span class="timestamp">[${timestamp}]</span>
        <span class="message"><strong>${data.username}:</strong> ${escapeHtml(data.message)}</span>
    `;
    
    chatMessages.appendChild(messageElement);
    scrollToBottom(chatMessages);
    
    // Limit chat history
    while (chatMessages.children.length > 100) {
        chatMessages.removeChild(chatMessages.firstChild);
    }
}

function addConsoleLog(type, message) {
    const logElement = document.createElement('div');
    logElement.className = `console-log ${type}`;
    
    const timestamp = new Date().toLocaleTimeString();
    const typeText = type.toUpperCase();
    
    logElement.innerHTML = `
        <span class="timestamp">[${timestamp}]</span>
        <span class="log-type">[${typeText}]</span>
        <span class="message">${escapeHtml(message)}</span>
    `;
    
    consoleLogs.appendChild(logElement);
    scrollToBottom(consoleLogs);
    
    // Limit console history
    while (consoleLogs.children.length > 200) {
        consoleLogs.removeChild(consoleLogs.firstChild);
    }
}

function showError(message) {
    const errorMessageElement = connectionError.querySelector('.error-message');
    errorMessageElement.textContent = message;
    connectionError.style.display = 'flex';
}

function hideError() {
    connectionError.style.display = 'none';
}

function clearConsole() {
    chatMessages.innerHTML = `
        <div class="chat-message system">
            <span class="timestamp">[${new Date().toLocaleTimeString()}]</span>
            <span class="message">Chat cleared</span>
        </div>
    `;
    
    consoleLogs.innerHTML = `
        <div class="console-log info">
            <span class="timestamp">[${new Date().toLocaleTimeString()}]</span>
            <span class="log-type">[INFO]</span>
            <span class="message">Console cleared</span>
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

// Auto-focus chat input when connected
socket.on('connectionStatus', (data) => {
    if (data.isConnected) {
        setTimeout(() => {
            chatInput.focus();
        }, 500);
    }
});