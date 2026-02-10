const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');
const cors = require('cors');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

const fs = require('fs');

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Store bot instance and connection status
let botInstance = null;
let isConnected = false;
let connectionConfig = null;
let connectionTimeout = null;

// Serve main page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);
  
  // Send current connection status
  socket.emit('connectionStatus', { isConnected, config: connectionConfig });
  
  // Handle bot connection request
  socket.on('connectBot', (config) => {
    console.log('Connecting bot with config:', config);
    
    if (config.modData) {
      try {
        const modBuffer = Buffer.from(config.modData.content);
        const modPath = path.join(__dirname, 'mods', config.modData.name);
        fs.writeFileSync(modPath, modBuffer);
        console.log(`Saved mod to ${modPath}`);
        delete config.modData; // Clean up before passing to bot
      } catch (err) {
        console.error('Error saving mod:', err);
        socket.emit('consoleLog', { type: 'error', message: `Failed to save mod: ${err.message}` });
      }
    }

    connectionConfig = config;
    
    try {
      // Disconnect existing bot if any
      if (botInstance) {
        botInstance.quit();
        botInstance = null;
        isConnected = false;
      }
      
      // Clear any existing timeout
      if (connectionTimeout) {
        clearTimeout(connectionTimeout);
      }
      
      // Set connection timeout (30 seconds)
      connectionTimeout = setTimeout(() => {
        if (!isConnected && botInstance) {
          console.log('Connection timeout');
          io.emit('connectionError', 'Connection timeout. Server may be offline or not responding.');
          io.emit('connectionStatus', { isConnected: false, config: null });
          if (botInstance) {
            botInstance.quit();
            botInstance = null;
          }
        }
      }, 30000);
      
      // Create new bot with provided config
      botInstance = createMinecraftBot(config, socket);
      
    } catch (error) {
      console.error('Error connecting bot:', error);
      socket.emit('connectionError', error.message);
    }
  });
  
  // Handle disconnect bot request
  socket.on('disconnectBot', () => {
    if (botInstance) {
      botInstance.quit();
      botInstance = null;
      isConnected = false;
      connectionConfig = null;
      io.emit('connectionStatus', { isConnected: false, config: null });
      io.emit('consoleLog', { type: 'info', message: 'Bot disconnected by user' });
    }
  });
  
  // Handle chat message from user
  socket.on('sendMessage', (message) => {
    console.log('Received sendMessage event:', message);
    console.log('Bot connected status:', isConnected);
    console.log('Bot instance exists:', !!botInstance);
    
    if (botInstance && isConnected) {
      try {
        console.log('Attempting to send message to Minecraft server:', message);
        
        if (typeof botInstance.chat !== 'function') {
          console.error('Bot.chat is not a function!');
          socket.emit('consoleLog', { type: 'error', message: 'Bot chat method is not available' });
          return;
        }
        
        const result = botInstance.chat(message);
        console.log('Chat method returned:', result);
        
        io.emit('chatMessage', { 
          username: connectionConfig.username, 
          message: message, 
          type: 'outgoing' 
        });
        io.emit('consoleLog', { 
          type: 'info', 
          message: `> ${message}` 
        });
        console.log('Message sent to bot.chat() successfully');
      } catch (err) {
        console.error('Error sending message:', err);
        io.emit('consoleLog', { type: 'error', message: `Failed to send message: ${err.message}` });
      }
    } else {
      console.log('Cannot send message - bot not connected');
      socket.emit('connectionError', 'Bot is not connected to server');
    }
  });
  
  socket.on('movement', (data) => {
    if (!botInstance || !isConnected) {
      socket.emit('consoleLog', { type: 'error', message: 'Bot is not connected' });
      return;
    }
    
    handleMovementCommand(data, socket);
  });
  
  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

// Function to create Minecraft bot
function createMinecraftBot(config, socket) {
  const mineflayer = require('mineflayer');
  const pathfinder = require('mineflayer-pathfinder').pathfinder;
  const { Movements } = require('mineflayer-pathfinder');
  
  console.log('Creating bot with config:', config);
  
  const bot = mineflayer.createBot({
    username: config.username,
    password: config.password || '',
    auth: config.auth || 'offline',
    host: config.ip,
    port: config.port,
    version: config.version || '1.21.3',
    hideErrors: true
  });
  
  bot.loadPlugin(pathfinder);
  
  // Bot event handlers
  bot.once('spawn', () => {
    isConnected = true;
    console.log('Bot connected successfully');
    
    // Clear connection timeout
    if (connectionTimeout) {
      clearTimeout(connectionTimeout);
      connectionTimeout = null;
    }
    
    const mcData = require('minecraft-data')(bot.version);
    const movements = new Movements(bot, mcData);
    
    movements.canDig = false;
    movements.allow1by1towers = false;
    movements.allowFreeMotion = true;
    movements.allowParkour = true;
    movements.allowSprinting = true;
    movements.scafoldingBlocks = [];
    
    bot.pathfinder.setMovements(movements);
    
    io.emit('connectionStatus', { isConnected: true, config: connectionConfig });
    io.emit('consoleLog', { 
      type: 'success', 
      message: `Bot '${config.username}' joined server ${config.ip}:${config.port}` 
    });
    
    startPositionTracking(bot);
  });
  
  bot.on('chat', (username, message) => {
    console.log(`<${username}> ${message}`);
    io.emit('chatMessage', { 
      username: username, 
      message: message, 
      type: 'incoming',
      timestamp: new Date().toLocaleTimeString()
    });
    io.emit('consoleLog', { 
      type: 'chat', 
      message: `<${username}> ${message}` 
    });
  });
  
  bot.on('message', (jsonMsg) => {
    console.log('Server message received:', jsonMsg.toString());
  });
  
  bot._client.on('chat', (packet) => {
    console.log('Raw chat packet received:', packet);
  });
  
  bot.on('death', () => {
    const deathMsg = `Bot died and respawned at ${bot.entity.position}`;
    console.log(deathMsg);
    io.emit('consoleLog', { type: 'warning', message: deathMsg });
  });
  
  bot.on('kicked', (reason) => {
    let reasonText = reason;
    try {
      const parsed = JSON.parse(reason);
      reasonText = parsed.text || (parsed.extra && parsed.extra[0].text) || reason;
      reasonText = reasonText.replace(/§./g, '');
    } catch (e) {
      // Use reason as is if parsing fails
    }
    
    const kickMsg = `Bot was kicked: ${reasonText}`;
    console.log(kickMsg);
    isConnected = false;
    io.emit('connectionStatus', { isConnected: false, config: null });
    io.emit('consoleLog', { type: 'error', message: kickMsg });
  });
  
  bot.on('error', (err) => {
    const errorMsg = `Bot error: ${err.message}`;
    console.error(errorMsg);
    io.emit('consoleLog', { type: 'error', message: errorMsg });
    
    if (err.message.includes('getaddrinfo ENOTFOUND') || err.message.includes('connect ECONNREFUSED')) {
      isConnected = false;
      io.emit('connectionStatus', { isConnected: false, config: null });
      io.emit('connectionError', 'Unable to connect to server. Check IP and port.');
    } else if (err.message.includes('ECONNRESET')) {
      isConnected = false;
      io.emit('connectionStatus', { isConnected: false, config: null });
      io.emit('connectionError', 'Connection reset by server. Server may be offline or unreachable.');
    } else if (err.message.includes('Deserialization error') || err.message.includes('Read error')) {
      io.emit('consoleLog', { type: 'warning', message: 'Protocol parsing error - version mismatch detected. Bot may behave unexpectedly.' });
    } else {
      isConnected = false;
      io.emit('connectionStatus', { isConnected: false, config: null });
      io.emit('connectionError', `Connection failed: ${err.message}`);
    }
  });
  
  bot.on('end', () => {
    const endMsg = 'Connection to server ended';
    console.log(endMsg);
    isConnected = false;
    io.emit('connectionStatus', { isConnected: false, config: null });
    io.emit('consoleLog', { type: 'info', message: endMsg });
  });
  
  return bot;
}

let positionInterval = null;
let followTarget = null;
let guardPosition = null;

function handleMovementCommand(data, socket) {
  const bot = botInstance;
  if (!bot) return;
  
  try {
    switch (data.action) {
      case 'control':
        bot.setControlState('forward', data.controls.forward);
        bot.setControlState('back', data.controls.back);
        bot.setControlState('left', data.controls.left);
        bot.setControlState('right', data.controls.right);
        bot.setControlState('jump', data.controls.jump);
        bot.setControlState('sneak', data.controls.sneak);
        
        const isMoving = data.controls.forward || data.controls.back || data.controls.left || data.controls.right;
        bot.setControlState('sprint', isMoving && !data.controls.sneak);
        break;
        
      case 'sprint':
        bot.setControlState('sprint', data.enabled);
        break;
        
      case 'stop':
        bot.clearControlStates();
        followTarget = null;
        guardPosition = null;
        if (followInterval) {
          clearInterval(followInterval);
          followInterval = null;
        }
        break;
        
      case 'selectSlot':
        if (data.slot >= 0 && data.slot <= 8) {
          bot.setQuickBarSlot(data.slot);
        }
        break;
        
      case 'drop':
        if (bot.heldItem) {
          bot.tossStack(bot.heldItem);
          io.emit('consoleLog', { type: 'info', message: 'Dropped item' });
        }
        break;
        
      case 'goto':
        if (bot.pathfinder) {
          const { x, y, z } = data;
          const { GoalBlock } = require('mineflayer-pathfinder').goals;
          
          // Use the same pathfinding logic as following
          const movements = bot.pathfinder.movements;
          bot.pathfinder.setMovements(movements);
          bot.pathfinder.setGoal(new GoalBlock(x, y, z));
          
          bot.setControlState('sprint', true);
          io.emit('consoleLog', { type: 'info', message: `Navigating to (${x}, ${y}, ${z}) using pathfinder` });
        }
        break;
        
      case 'pathfinding':
        if (bot.pathfinder) {
          io.emit('consoleLog', { type: 'success', message: `Pathfinding ${data.enabled ? 'enabled' : 'disabled'}` });
        }
        break;
        
      case 'followNearest':
        const nearestPlayer = bot.nearestEntity(entity => entity.type === 'player');
        if (nearestPlayer) {
          followTarget = nearestPlayer.username;
          startFollowing(bot, nearestPlayer);
          io.emit('consoleLog', { type: 'info', message: `Following ${nearestPlayer.username}` });
        } else {
          io.emit('consoleLog', { type: 'warning', message: 'No players nearby' });
        }
        break;
        
      case 'followPlayer':
        const targetPlayer = bot.players[data.username];
        if (targetPlayer && targetPlayer.entity) {
          followTarget = data.username;
          startFollowing(bot, targetPlayer.entity);
          io.emit('consoleLog', { type: 'info', message: `Following ${data.username}` });
        } else {
          io.emit('consoleLog', { type: 'warning', message: `Player ${data.username} not found` });
        }
        break;
        
      case 'guard':
        guardPosition = bot.entity.position.clone();
        followTarget = null;
        io.emit('consoleLog', { type: 'info', message: `Guarding position (${guardPosition.x.toFixed(1)}, ${guardPosition.y.toFixed(1)}, ${guardPosition.z.toFixed(1)})` });
        break;
        
      case 'cancelMode':
        followTarget = null;
        guardPosition = null;
        bot.pathfinder && bot.pathfinder.setGoal(null);
        bot.clearControlStates();
        if (followInterval) {
          clearInterval(followInterval);
          followInterval = null;
        }
        io.emit('consoleLog', { type: 'info', message: 'Mode cancelled' });
        break;
        
      case 'macro':
        handleMacro(bot, data.type);
        break;
        
      case 'autoMine':
        io.emit('consoleLog', { type: 'info', message: `Auto-mine ${data.enabled ? 'enabled' : 'disabled'}` });
        break;
        
      case 'autoFish':
        io.emit('consoleLog', { type: 'info', message: `Auto-fish ${data.enabled ? 'enabled' : 'disabled'}` });
        break;
    }
  } catch (error) {
    console.error('Movement command error:', error);
    io.emit('consoleLog', { type: 'error', message: `Movement error: ${error.message}` });
  }
}

let followInterval = null;

function startFollowing(bot, target) {
  if (!bot.pathfinder) return;
  
  bot.setControlState('sprint', true);
  
  const { GoalFollow } = require('mineflayer-pathfinder').goals;
  const goal = new GoalFollow(target, 2);
  bot.pathfinder.setGoal(goal, true);
  
  if (followInterval) {
    clearInterval(followInterval);
  }
  
  followInterval = setInterval(() => {
    if (!followTarget || !bot.pathfinder) {
      clearInterval(followInterval);
      followInterval = null;
      bot.setControlState('sprint', false);
      return;
    }
    
    bot.setControlState('sprint', true);
    
    if (bot.entity && bot.entity.onGround && Math.random() > 0.7) {
      bot.setControlState('jump', true);
      setTimeout(() => {
        bot.setControlState('jump', false);
      }, 100);
    }
  }, 500);
}

function handleMacro(bot, type) {
  switch (type) {
    case 'home':
      io.emit('consoleLog', { type: 'info', message: 'Executing Home macro' });
      break;
    case 'circle':
      io.emit('consoleLog', { type: 'info', message: 'Executing Circle Area macro' });
      break;
    case 'mine':
      io.emit('consoleLog', { type: 'info', message: 'Executing Mine Forward macro' });
      break;
  }
}

function startPositionTracking(bot) {
  if (positionInterval) {
    clearInterval(positionInterval);
  }
  
  positionInterval = setInterval(() => {
    if (bot && bot.entity) {
      const pos = bot.entity.position;
      io.emit('botPosition', {
        x: pos.x,
        y: pos.y,
        z: pos.z,
        yaw: bot.entity.yaw
      });
      
      const nearbyPlayers = Object.values(bot.players)
        .filter(p => p.entity && p.username !== bot.username)
        .map(p => {
          const distance = bot.entity.position.distanceTo(p.entity.position);
          return {
            username: p.username,
            distance: distance
          };
        })
        .sort((a, b) => a.distance - b.distance)
        .slice(0, 10);
      
      io.emit('nearbyPlayers', nearbyPlayers);
    }
  }, 500);
}

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
  if (err.message && (err.message.includes('unknown chat format code') || err.message.includes('Read error'))) {
    console.log('Protocol error detected - bot may have version mismatch with server');
    io.emit('consoleLog', { type: 'warning', message: 'Protocol parsing error detected. The server may be using a different version.' });
  }
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});