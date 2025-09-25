# Overview

This is a Minecraft AFK Bot designed to maintain a persistent presence on Minecraft servers. The bot provides anti-AFK functionality, automatic authentication, and various utility features to keep the bot active on servers. It supports both Mojang and Microsoft account authentication and can work with Minecraft server versions 1.8 through 1.19.3. The project includes both a command-line bot interface and a web-based control panel for managing the bot remotely.

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Core Bot Architecture
The main bot functionality is built using the Mineflayer library, which provides a JavaScript API for creating Minecraft bots. The bot architecture follows a modular design with separate components for different features:

- **Bot Core**: The main bot instance handles connection to Minecraft servers using the mineflayer library
- **Pathfinding**: Uses mineflayer-pathfinder for bot movement and navigation to specific coordinates
- **Configuration Management**: JSON-based configuration system for bot settings, server details, and feature toggles
- **Modular Features**: Separate modules for anti-AFK, auto-authentication, chat messaging, and position movement

## Web Interface Architecture
The project includes a web-based control panel built with Express.js and Socket.IO:

- **Backend Server**: Express.js server serves the web interface and handles API requests
- **Real-time Communication**: Socket.IO enables real-time communication between the web interface and bot
- **Static File Serving**: Express serves HTML, CSS, and JavaScript files for the web interface
- **CORS Support**: Configured to allow cross-origin requests for the web interface

## Authentication System
The bot supports multiple authentication methods:

- **Mojang Authentication**: Traditional Minecraft account authentication
- **Microsoft Authentication**: Modern Microsoft account authentication using Azure MSAL
- **Offline Mode**: Support for cracked/offline servers without authentication

## Feature Modules
Each bot feature is implemented as a configurable module:

- **Anti-AFK Module**: Prevents server kicks by performing periodic actions like sneaking
- **Auto-Auth Module**: Automatically executes authentication commands on server join
- **Chat Messages**: Sends periodic chat messages with configurable delays and rotation
- **Position Movement**: Moves bot to specified coordinates after joining the server
- **Auto-Reconnect**: Automatically reconnects to the server if disconnected

## Configuration Management
The system uses a JSON configuration file (settings.json) that allows users to:

- Configure bot account credentials and authentication type
- Set target server IP, port, and Minecraft version
- Enable/disable individual feature modules
- Customize module-specific settings like chat message intervals and authentication passwords

## Logging System
Implemented using log4js library for structured logging:

- **Console Output**: Real-time logging to console with timestamps and log levels
- **Configurable Levels**: Support for different log levels (info, warn, error)
- **Custom Layout**: Formatted log output with timestamps and categorization

# External Dependencies

## Core Minecraft Libraries
- **mineflayer**: Primary library for creating Minecraft bots and handling protocol communication
- **mineflayer-pathfinder**: Pathfinding and movement capabilities for bot navigation
- **minecraft-data**: Provides Minecraft version-specific data and block information

## Web Server Dependencies
- **express**: Web framework for serving the control panel interface
- **socket.io**: Real-time bidirectional communication between web interface and server
- **cors**: Cross-Origin Resource Sharing middleware for web requests

## Authentication Libraries
- **@azure/msal-node**: Microsoft Authentication Library for Microsoft account support
- **jsonwebtoken**: JWT token handling for authentication flows
- **uuid**: Unique identifier generation for authentication sessions

## Logging and Utilities
- **log4js**: Structured logging framework with configurable outputs and formatting

## Development Dependencies
The project uses Node.js as the runtime environment and npm for package management. No database dependencies are required as the bot uses file-based configuration storage.