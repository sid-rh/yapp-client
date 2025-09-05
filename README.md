# Chat App Client

A modern, real-time chat application built with React, featuring video calling capabilities, file sharing, and channel-based communication.

## 🚀 Features

### Core Chat Features
- **Real-time messaging** with Socket.IO
- **Direct messages** between users
- **Channel-based communication** for group chats
- **File sharing** with drag-and-drop support
- **Emoji picker** for expressive messaging
- **Message history** with persistent storage

### Video Calling
- **WebRTC-powered video calls** with high-quality audio/video
- **Call management** (initiate, accept, decline, end calls)
- **Connection optimization** with automatic quality adjustment
- **Error handling** with graceful fallbacks
- **Keyboard shortcuts** for call controls

### User Experience
- **Modern UI** with Tailwind CSS and Radix UI components
- **Dark/Light theme** support
- **Responsive design** for all device sizes
- **Real-time notifications** with toast messages
- **User profiles** with avatar support
- **Contact management** system

## 🛠️ Tech Stack

### Frontend Framework
- **React 18** - Modern React with hooks and concurrent features
- **Vite** - Fast build tool and development server
- **React Router DOM** - Client-side routing

### UI & Styling
- **Tailwind CSS** - Utility-first CSS framework
- **Radix UI** - Accessible component primitives
- **Lucide React** - Beautiful icon library
- **React Icons** - Additional icon sets

### Real-time Communication
- **Socket.IO Client** - Real-time bidirectional communication
- **WebRTC** - Peer-to-peer video calling
- **Custom WebRTC optimizer** - Connection quality management

### State Management
- **Zustand** - Lightweight state management
- **Custom hooks** - Reusable stateful logic



## 📦 Installation

### Prerequisites
- Node.js 18+ 
- npm or yarn package manager

### Setup
1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd chat-app-client
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Environment Configuration**
   Create a `.env` file in the root directory:
   ```env
   VITE_SERVER_URL=http://localhost:8000
   ```

4. **Start development server**
   ```bash
   npm run dev
   ```

## 🚀 Available Scripts

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build for production

## 🏗️ Project Structure

```
src/
├── components/           # Reusable UI components
│   ├── ui/              # Base UI components (buttons, inputs, etc.)
│   └── video-call/      # Video calling components
├── context/             # React context providers
├── hooks/               # Custom React hooks
├── lib/                 # Utility libraries and API client
├── pages/               # Main application pages
│   ├── auth/           # Authentication pages
│   ├── chat/           # Chat interface
│   └── profile/        # User profile management
├── store/              # Zustand state management
├── utils/              # Utility functions and constants
└── App.jsx             # Main application component
```

## 🎯 Key Components

### Video Call System
- **VideoCallModal** - Main video call interface
- **IncomingCallModal** - Handle incoming call notifications
- **VideoCallControls** - Call control buttons (mute, camera, end)
- **VideoCallButton** - Initiate video calls

### Chat Interface
- **ChatContainer** - Main chat layout
- **MessageContainer** - Message display and input
- **ContactsList** - User and channel management
- **FileUpload** - Drag-and-drop file sharing

### State Management
- **useAppStore** - Global application state
- **Video call slice** - Call state management
- **Socket context** - Real-time communication

## 🔧 Configuration

### Environment Variables
- `VITE_SERVER_URL` - Backend server URL
- `VITE_APP_TITLE` - Application title (optional)

### Build Configuration
The project uses Vite with optimized build settings:
- Code splitting for better performance
- Asset optimization
- Modern JavaScript output
- CSS minification



## 🚀 Deployment

### Production Build
```bash
npm run build
```


### Environment Setup
Ensure the following environment variables are set for production:
- `VITE_SERVER_URL` - Production server URL
- Configure CORS settings on the backend

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request


## 🆘 Support

For support and questions:
- Create an issue in the repository
- Check the documentation in `/docs`
- Review the test files for usage examples
