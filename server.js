import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { networkInterfaces } from 'os';

const app = express();
app.use(cors());

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: "*", // Allow all origins for local dev
    methods: ["GET", "POST"]
  }
});

// Store connected peers
// Structure: { [socketId]: { id, name, type, ip, isTrusted } }
const peers = {};

function getLocalIp() {
  const nets = networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      // Skip over non-IPv4 and internal (i.e. 127.0.0.1) addresses
      if (net.family === 'IPv4' && !net.internal) {
        return net.address;
      }
    }
  }
  return 'localhost';
}

io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  // 1. Device Registration (Discovery)
  socket.on('register', (deviceInfo) => {
    peers[socket.id] = {
      ...deviceInfo,
      socketId: socket.id
    };
    
    // Broadcast new peer to everyone else
    socket.broadcast.emit('peer-joined', peers[socket.id]);
    
    // Send existing peers to the new client
    const existingPeers = Object.values(peers).filter(p => p.socketId !== socket.id);
    socket.emit('peer-list', existingPeers);
  });

  // 2. WebRTC Signaling (Handshake)
  // Offer: Sender -> Server -> Receiver
  socket.on('offer', ({ targetSocketId, offer, transferId, fileMeta }) => {
    // Get sender info from stored peers
    const senderDevice = peers[socket.id];

    io.to(targetSocketId).emit('offer', {
      senderSocketId: socket.id,
      senderDevice, // Include full sender info so receiver knows who it is immediately
      offer,
      transferId,
      fileMeta
    });
  });

  // Answer: Receiver -> Server -> Sender
  socket.on('answer', ({ targetSocketId, answer, transferId }) => {
    io.to(targetSocketId).emit('answer', {
      senderSocketId: socket.id,
      answer,
      transferId
    });
  });

  // ICE Candidates: Handling network path discovery
  socket.on('ice-candidate', ({ targetSocketId, candidate, transferId }) => {
    io.to(targetSocketId).emit('ice-candidate', {
      senderSocketId: socket.id,
      candidate,
      transferId
    });
  });

  // Reject/Cancel signaling
  socket.on('transfer-action', ({ targetSocketId, transferId, action }) => {
    io.to(targetSocketId).emit('transfer-action', {
      senderSocketId: socket.id,
      transferId,
      action
    });
  });

  // 3. Disconnect
  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
    if (peers[socket.id]) {
      const deviceId = peers[socket.id].id;
      delete peers[socket.id];
      io.emit('peer-left', { socketId: socket.id, id: deviceId });
    }
  });
});

const PORT = 3001;
const IP = getLocalIp();

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🚀 Signaling Server running at: http://${IP}:${PORT}`);
  console.log(`\n👉 Make sure to update your Client NetworkService to connect to this IP.`);
});