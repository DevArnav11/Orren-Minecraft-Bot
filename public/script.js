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
    const softwareSelect = document.getElementById('software');
    const modUploadContainer = document.getElementById('modUploadContainer');
    const modFileInput = document.getElementById('modFile');
    const fileNameDisplay = document.querySelector('.file-name');

    if (softwareSelect) {
        softwareSelect.addEventListener('change', () => {
            if (softwareSelect.value === 'fabric' || softwareSelect.value === 'forge') {
                modUploadContainer.style.display = 'flex';
            } else {
                modUploadContainer.style.display = 'none';
            }
        });
    }

    if (modFileInput) {
        modFileInput.addEventListener('change', (e) => {
            const fileName = e.target.files[0]?.name || 'No file chosen';
            fileNameDisplay.textContent = fileName;
        });
    }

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
    const activePage = document.querySelector('.page.active');
    const targetPage = document.getElementById(`${pageId}Page`);
    const targetNav = document.querySelector(`[data-page="${pageId}"]`);
    
    if (activePage === targetPage) return;

    // Update nav items immediately for responsiveness
    navItems.forEach(item => item.classList.remove('active'));
    if (targetNav) targetNav.classList.add('active');

    if (activePage) {
        activePage.classList.remove('active');
        // Small delay to let the transition finish if needed, 
        // though CSS handles the state change.
        setTimeout(() => {
            if (targetPage) targetPage.classList.add('active');
        }, 50);
    } else if (targetPage) {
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
        version: formData.get('version') || '1.21.3',
        software: formData.get('software') || 'vanilla'
    };

    if (config.software !== 'vanilla' && modFileInput.files.length > 0) {
        const reader = new FileReader();
        reader.onload = function(event) {
            config.modData = {
                name: modFileInput.files[0].name,
                content: event.target.result
            };
            socket.emit('connectBot', config);
        };
        reader.readAsArrayBuffer(modFileInput.files[0]);
        isConnecting = true;
        hideError();
        updateUI();
        addConsoleLog('info', `Uploading mod and connecting to ${config.ip}:${config.port}...`);
        return;
    }
    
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

let waypoints = [];
let selectedPlayer = null;
let currentMode = 'idle';
let movementKeys = {
    forward: false,
    back: false,
    left: false,
    right: false,
    jump: false,
    sneak: false
};

document.addEventListener('DOMContentLoaded', () => {
    setupMovementControls();
});

function setupMovementControls() {
    const wasdButtons = document.querySelectorAll('.control-key');
    wasdButtons.forEach(button => {
        button.addEventListener('mousedown', () => handleMovementKey(button.dataset.key, true));
        button.addEventListener('mouseup', () => handleMovementKey(button.dataset.key, false));
        button.addEventListener('mouseleave', () => handleMovementKey(button.dataset.key, false));
    });
    
    const sprintToggle = document.getElementById('sprintToggle');
    if (sprintToggle) {
        sprintToggle.addEventListener('change', (e) => {
            socket.emit('movement', { action: 'sprint', enabled: e.target.checked });
        });
    }
    
    const stopBtn = document.getElementById('stopMovement');
    if (stopBtn) {
        stopBtn.addEventListener('click', () => {
            socket.emit('movement', { action: 'stop' });
            Object.keys(movementKeys).forEach(key => movementKeys[key] = false);
            wasdButtons.forEach(btn => btn.classList.remove('active'));
        });
    }
    
    const hotbarSlots = document.querySelectorAll('.hotbar-slot');
    hotbarSlots.forEach(slot => {
        slot.addEventListener('click', () => {
            hotbarSlots.forEach(s => s.classList.remove('active'));
            slot.classList.add('active');
            socket.emit('movement', { action: 'selectSlot', slot: parseInt(slot.dataset.slot) });
        });
    });
    
    const dropBtn = document.getElementById('dropItem');
    if (dropBtn) {
        dropBtn.addEventListener('click', () => {
            socket.emit('movement', { action: 'drop' });
        });
    }
    
    const goToWaypointBtn = document.getElementById('goToWaypoint');
    if (goToWaypointBtn) {
        goToWaypointBtn.addEventListener('click', () => {
            const x = parseFloat(document.getElementById('waypointX').value);
            const y = parseFloat(document.getElementById('waypointY').value);
            const z = parseFloat(document.getElementById('waypointZ').value);
            
            if (!isNaN(x) && !isNaN(y) && !isNaN(z)) {
                socket.emit('movement', { action: 'goto', x, y, z });
            }
        });
    }
    
    const saveWaypointBtn = document.getElementById('saveWaypoint');
    if (saveWaypointBtn) {
        saveWaypointBtn.addEventListener('click', () => {
            const x = parseFloat(document.getElementById('coordX').textContent);
            const y = parseFloat(document.getElementById('coordY').textContent);
            const z = parseFloat(document.getElementById('coordZ').textContent);
            
            if (!isNaN(x) && !isNaN(y) && !isNaN(z)) {
                const waypoint = { x, y, z, name: `Waypoint ${waypoints.length + 1}` };
                waypoints.push(waypoint);
                addWaypointCard(waypoint);
            }
        });
    }
    
    const pathfindingToggle = document.getElementById('pathfindingToggle');
    if (pathfindingToggle) {
        pathfindingToggle.addEventListener('change', (e) => {
            socket.emit('movement', { action: 'pathfinding', enabled: e.target.checked });
        });
    }
    
    const followNearestBtn = document.getElementById('followNearest');
    if (followNearestBtn) {
        followNearestBtn.addEventListener('click', () => {
            socket.emit('movement', { action: 'followNearest' });
            updateModeStatus('following', 'Following nearest player');
        });
    }
    
    const guardSpotBtn = document.getElementById('guardSpot');
    if (guardSpotBtn) {
        guardSpotBtn.addEventListener('click', () => {
            socket.emit('movement', { action: 'guard' });
            updateModeStatus('guarding', 'Guarding current spot');
        });
    }
    
    const cancelModeBtn = document.getElementById('cancelMode');
    if (cancelModeBtn) {
        cancelModeBtn.addEventListener('click', () => {
            socket.emit('movement', { action: 'cancelMode' });
            updateModeStatus('idle', 'Idle');
            selectedPlayer = null;
            // Removed updatePlayerList([]) to keep the list visible
        });
    }
    
    const macroHome = document.getElementById('macroHome');
    if (macroHome) {
        macroHome.addEventListener('click', () => {
            socket.emit('movement', { action: 'macro', type: 'home' });
        });
    }
    
    const macroCircle = document.getElementById('macroCircle');
    if (macroCircle) {
        macroCircle.addEventListener('click', () => {
            socket.emit('movement', { action: 'macro', type: 'circle' });
        });
    }
    
    const macroMine = document.getElementById('macroMine');
    if (macroMine) {
        macroMine.addEventListener('click', () => {
            socket.emit('movement', { action: 'macro', type: 'mine' });
        });
    }
    
    const autoMineToggle = document.getElementById('autoMineToggle');
    if (autoMineToggle) {
        autoMineToggle.addEventListener('change', (e) => {
            socket.emit('movement', { action: 'autoMine', enabled: e.target.checked });
        });
    }
    
    const autoFishToggle = document.getElementById('autoFishToggle');
    if (autoFishToggle) {
        autoFishToggle.addEventListener('change', (e) => {
            socket.emit('movement', { action: 'autoFish', enabled: e.target.checked });
        });
    }
}

function handleMovementKey(key, pressed) {
    if (key && key !== 'undefined') {
        movementKeys[key] = pressed;
        
        const keyElement = document.querySelector(`[data-key="${key}"]`);
        if (keyElement) {
            if (pressed) {
                keyElement.classList.add('active');
            } else {
                keyElement.classList.remove('active');
            }
        }
        
        socket.emit('movement', { action: 'control', controls: movementKeys });
    }
}

socket.on('botPosition', (data) => {
    const coordX = document.getElementById('coordX');
    const coordY = document.getElementById('coordY');
    const coordZ = document.getElementById('coordZ');
    
    if (coordX) coordX.textContent = data.x.toFixed(2);
    if (coordY) coordY.textContent = data.y.toFixed(2);
    if (coordZ) coordZ.textContent = data.z.toFixed(2);
    
    if (data.yaw !== undefined) {
        updateCompass(data.yaw);
    }
});

function updateCompass(yaw) {
    const needle = document.getElementById('compassNeedle');
    const directionText = document.getElementById('directionText');
    
    if (needle) {
        const degrees = (yaw * 180 / Math.PI) % 360;
        needle.style.transform = `translate(-50%, -100%) rotate(${degrees}deg)`;
    }
    
    if (directionText) {
        const normalizedYaw = ((yaw * 180 / Math.PI) % 360 + 360) % 360;
        let direction = 'North';
        
        if (normalizedYaw >= 315 || normalizedYaw < 45) direction = 'North';
        else if (normalizedYaw >= 45 && normalizedYaw < 135) direction = 'East';
        else if (normalizedYaw >= 135 && normalizedYaw < 225) direction = 'South';
        else if (normalizedYaw >= 225 && normalizedYaw < 315) direction = 'West';
        
        directionText.textContent = direction;
    }
}

socket.on('nearbyPlayers', (players) => {
    updatePlayerList(players);
});

function updatePlayerList(players) {
    const playerList = document.getElementById('playerList');
    if (!playerList) return;
    
    if (players.length === 0) {
        playerList.innerHTML = '<div class="no-players">No players detected</div>';
        return;
    }
    
    playerList.innerHTML = '';
    players.forEach(player => {
        const playerItem = document.createElement('div');
        playerItem.className = 'player-item';
        if (selectedPlayer === player.username) {
            playerItem.classList.add('selected');
        }
        
        playerItem.innerHTML = `
            <span class="player-name">${escapeHtml(player.username)}</span>
            <span class="player-distance">${player.distance.toFixed(1)}m</span>
        `;
        
        playerItem.addEventListener('click', () => {
            selectedPlayer = player.username;
            socket.emit('movement', { action: 'followPlayer', username: player.username });
            updateModeStatus('following', `Following ${player.username}`);
            updatePlayerList(players);
        });
        
        playerList.appendChild(playerItem);
    });
}

function addWaypointCard(waypoint) {
    const waypointsList = document.getElementById('waypointsList');
    if (!waypointsList) return;
    
    const card = document.createElement('div');
    card.className = 'waypoint-card';
    card.innerHTML = `
        <div class="waypoint-info">${waypoint.name}: (${waypoint.x.toFixed(1)}, ${waypoint.y.toFixed(1)}, ${waypoint.z.toFixed(1)})</div>
        <div class="waypoint-actions">
            <button class="waypoint-btn go-btn">Go</button>
            <button class="waypoint-btn delete-btn">Delete</button>
        </div>
    `;
    
    card.querySelector('.go-btn').addEventListener('click', () => {
        socket.emit('movement', { action: 'goto', x: waypoint.x, y: waypoint.y, z: waypoint.z });
    });
    
    card.querySelector('.delete-btn').addEventListener('click', () => {
        waypoints = waypoints.filter(w => w !== waypoint);
        card.remove();
    });
    
    waypointsList.appendChild(card);
}

function updateModeStatus(mode, text) {
    currentMode = mode;
    const modeStatus = document.getElementById('modeStatus');
    const cancelBtn = document.getElementById('cancelMode');
    
    if (modeStatus) {
        modeStatus.style.display = mode === 'idle' ? 'none' : 'flex';
        const statusText = modeStatus.querySelector('.status-text');
        if (statusText) {
            statusText.textContent = text;
        }
    }
    
    if (cancelBtn) {
        cancelBtn.style.display = mode === 'idle' ? 'none' : 'block';
    }
}
