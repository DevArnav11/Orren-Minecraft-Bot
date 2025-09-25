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

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Store bot instance and connection status
let botInstance = null;
let isConnected = false;
let connectionConfig = null;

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
    connectionConfig = config;
    
    try {
      // Disconnect existing bot if any
      if (botInstance) {
        botInstance.quit();
        botInstance = null;
        isConnected = false;
      }
      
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
    if (botInstance && isConnected) {
      botInstance.chat(message);
      io.emit('chatMessage', { 
        username: connectionConfig.username, 
        message: message, 
        type: 'outgoing' 
      });
    } else {
      socket.emit('connectionError', 'Bot is not connected to server');
    }
  });
  
  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

// Function to create Minecraft bot
function createMinecraftBot(config, socket) {
  const mineflayer = require('mineflayer');
  const Movements = require('mineflayer-pathfinder').Movements;
  const pathfinder = require('mineflayer-pathfinder').pathfinder;
  
  console.log('Creating bot with config:', config);
  
  const bot = mineflayer.createBot({
    username: config.username,
    password: config.password || '',
    auth: config.auth || 'offline',
    host: config.ip,
    port: config.port,
    version: config.version || '1.21.3',
  });
  
  bot.loadPlugin(pathfinder);
  
  // Check if bot.settings exists before setting properties
  if (bot.settings) {
    bot.settings.colorsEnabled = false;
  }
  
  // Bot event handlers
  bot.once('spawn', () => {
    isConnected = true;
    console.log('Bot connected successfully');
    
    // Setup pathfinder after spawn
    try {
      const mcData = require('minecraft-data')(bot.version);
      const defaultMove = new Movements(bot, mcData);
      if (bot.pathfinder) {
        bot.pathfinder.setMovements(defaultMove);
      }
    } catch (error) {
      console.log('Pathfinder setup warning:', error.message);
    }
    
    io.emit('connectionStatus', { isConnected: true, config: connectionConfig });
    io.emit('consoleLog', { 
      type: 'success', 
      message: `Bot '${config.username}' joined server ${config.ip}:${config.port}` 
    });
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
    
    // Handle connection errors
    if (err.message.includes('getaddrinfo ENOTFOUND') || err.message.includes('connect ECONNREFUSED')) {
      isConnected = false;
      io.emit('connectionStatus', { isConnected: false, config: null });
      io.emit('connectionError', 'Unable to connect to server. Check IP and port.');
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

const PORT = process.env.PORT || 5000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});