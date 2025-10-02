# Overview

This is a Minecraft Bot Web Application that provides a modern web interface for connecting to and controlling Minecraft bots on servers. The app features a futuristic terminal-inspired UI with obsidian black backgrounds, emerald green accents, and neon cyan/purple highlights. Users can input server details (IP, port, username) and connect to Minecraft servers ranging from version 1.18 to 1.21.6. It includes real-time chat functionality, live console monitoring, and command execution capabilities through an intuitive web interface.

# Recent Changes

**October 2, 2025 - Advanced Movement Tab Added**
- Added comprehensive Movement control tab with futuristic terminal aesthetic
- Implemented live coordinate display (X, Y, Z) with glowing emerald green values
- Created animated compass with direction indicator (N/E/S/W)
- Added virtual WASD control pad with emerald glow effects and ripple animations
- Implemented hotbar slot selection (1-9) and drop item functionality
- Created mini-map radar grid with bot position indicator and pulse animation
- Added waypoint system with save/load/navigate functionality
- Implemented player list with distance tracking and click-to-follow
- Added Follow Nearest Player and Guard Spot modes with status indicators
- Created automation panel with macro buttons (Go Home, Circle Area, Mine Forward)
- Added Auto-Mine and Auto-Fish toggles with glowing state indicators
- Integrated pathfinding toggle for manual vs auto-navigation modes
- All movement controls send real-time commands to bot via Socket.IO
- Position tracking updates every 500ms with yaw for compass rotation

**October 1, 2025 - Major UI Redesign**
- Completely redesigned the UI with a modern, professional, and gamer-friendly aesthetic
- Implemented sidebar navigation with icons for Connect, Live Console, System Console, and Settings pages
- Updated color scheme to obsidian black (#0a0e14) with emerald green (#10b981) accents
- Added futuristic terminal-style console windows with colored dots and glowing effects
- Integrated JetBrains Mono monospace font for code/terminal elements
- Created animated bot icon logo with pixel eyes and glowing effects
- Added smooth transitions, hover effects, and glow animations throughout
- Implemented tabbed filtering system for console (All, Chat, Commands)
- Added settings page with toggle switches for preferences
- Enhanced mobile responsiveness with collapsible navigation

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
The project is built as a full-stack web application with Express.js and Socket.IO:

- **Backend Server** (server.js): Express.js server that manages bot instances and serves the web interface
- **Real-time Communication**: Socket.IO enables bidirectional communication for live chat, console logs, and connection status
- **Frontend Interface** (public/): HTML, CSS, and JavaScript providing a dark purple-themed UI
- **Dynamic Bot Creation**: Server dynamically creates Mineflayer bot instances based on user input
- **Version Support**: Supports Minecraft versions 1.18.2 through 1.21.6 with auto-detection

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

## User Interface Features
The web application provides an intuitive interface for bot management:

- **Sidebar Navigation**: Clean navigation with icons for Connect, Live Console, Movement, System Console, and Settings pages
- **Connection Form**: Modern card-style form with glowing borders and icon-labeled input fields
- **Live Console**: Terminal-style window with color-coded messages and tabbed filtering (All/Chat/Commands)
- **Movement Control**: Advanced bot cockpit dashboard with live coordinates, compass, WASD controls, waypoint system, player tracking, follow/guard modes, and automation macros
- **System Console**: Dedicated debug log window with auto-scroll toggle and timestamp display
- **Chat Interface**: Minecraft-style chat input with prompt indicator and send button
- **Connection Management**: Easy connect/disconnect controls with visual status indicators in sidebar
- **Settings Panel**: Toggle switches for theme mode, auto-reconnect, notifications, and sound alerts
- **Dark Theme**: Futuristic obsidian black design with emerald green accents and glowing neon highlights
- **Responsive Layout**: Mobile-friendly design with collapsible navigation and adaptive layouts

### Movement Tab Features
The Movement tab provides comprehensive bot control capabilities:

- **Status Display**: Real-time X/Y/Z coordinates with glowing emerald values and animated compass needle showing cardinal directions
- **Manual Controls**: Virtual WASD keyboard with diamond layout, Shift (sneak), Space (jump), sprint toggle, and emergency stop button
- **Hotbar Management**: Visual hotbar slots 1-9 with active state highlighting and drop item functionality
- **Navigation System**: Mini-map radar grid showing bot position, waypoint input fields with save/go functionality, and pathfinding toggle
- **Player Interaction**: List of nearby players with distances, click-to-follow functionality, and follow nearest player button
- **Guard Mode**: Bot can guard current position and defend/stand still
- **Automation**: Customizable macro buttons (Go Home, Circle Area, Mine Forward) and toggles for Auto-Mine and Auto-Fish
- **Real-time Updates**: Position and player data broadcast every 500ms via Socket.IO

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