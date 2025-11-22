import { io, Socket } from 'socket.io-client';
import { Device, TransferSession, TransferStatus, FileMeta } from '../types';
import { generateDeviceId } from '../constants';

type EventCallback = (data: any) => void;

// Configuration for WebRTC
const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' }
  ]
};

// Auto-detect server URL based on current window location
// Assumes server runs on port 3001 on the same host
const SERVER_URL = `${window.location.protocol}//${window.location.hostname}:3001`;

class NetworkService {
  private socket: Socket | null = null;
  private listeners: Record<string, EventCallback[]> = {};
  
  // Active WebRTC connections: Map<TransferId, RTCPeerConnection>
  private peerConnections: Map<string, RTCPeerConnection> = new Map();
  // Data channels: Map<TransferId, RTCDataChannel>
  private dataChannels: Map<string, RTCDataChannel> = new Map();
  
  private myDevice: Device | null = null;
  
  // Buffers for receiving files
  private fileBuffers: Map<string, { 
    meta: FileMeta, 
    receivedSize: number, 
    chunks: ArrayBuffer[],
    rawFile?: File // Only present on sender side
  }> = new Map();

  constructor() {
    this.listeners = {};
  }

  // --- Event System ---
  on(event: string, callback: EventCallback) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(callback);
  }

  off(event: string, callback: EventCallback) {
    if (!this.listeners[event]) return;
    this.listeners[event] = this.listeners[event].filter(cb => cb !== callback);
  }

  emit(event: string, data: any) {
    if (this.listeners[event]) {
      this.listeners[event].forEach(cb => cb(data));
    }
  }

  // --- Connection & Discovery ---
  connect(device: Device) {
    if (this.socket) {
        this.socket.disconnect();
    }

    this.myDevice = device;
    console.log(`Connecting to signaling server at ${SERVER_URL}...`);
    
    this.socket = io(SERVER_URL);

    this.socket.on('connect', () => {
      console.log('Connected to signaling server');
      this.socket?.emit('register', device);
    });

    this.socket.on('peer-list', (peers: any[]) => {
      peers.forEach(p => this.emit('peer-discovered', p));
    });

    this.socket.on('peer-joined', (peer: any) => {
      this.emit('peer-discovered', peer);
    });

    this.socket.on('peer-left', (data: { id: string }) => {
      // Handle peer disconnect if needed
    });

    // --- Signaling Events ---
    
    // 1. Receive Offer (Receiver Side)
    this.socket.on('offer', async ({ senderSocketId, senderDevice, offer, transferId, fileMeta }) => {
      // Create a session entry
      const session: TransferSession = {
        id: transferId,
        peerId: senderDevice ? senderDevice.name : 'Unknown Device',
        files: fileMeta,
        direction: 'RECEIVE',
        status: TransferStatus.PENDING,
        progress: 0,
        speed: 0,
        startTime: Date.now()
      };
      
      this.emit('transfer-incoming', { session, senderSocketId });

      // Initialize PeerConnection pending acceptance
      this.setupReceiverPeerConnection(transferId, senderSocketId, offer, fileMeta);
    });

    // 2. Receive Answer (Sender Side)
    this.socket.on('answer', async ({ senderSocketId, answer, transferId }) => {
      const pc = this.peerConnections.get(transferId);
      if (pc) {
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(answer));
        } catch (e) {
          console.error("Error setting remote description:", e);
        }
      }
    });

    // 3. Receive ICE Candidate
    this.socket.on('ice-candidate', async ({ candidate, transferId }) => {
      const pc = this.peerConnections.get(transferId);
      if (pc) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch (e) {
          console.error("Error adding ice candidate", e);
        }
      }
    });
    
    // 4. Remote Actions (Reject/Cancel)
    this.socket.on('transfer-action', ({ transferId, action }) => {
      if (action === 'reject' || action === 'cancel') {
        this.closeConnection(transferId);
        this.updateTransferStatus(transferId, action === 'reject' ? TransferStatus.REJECTED : TransferStatus.CANCELLED);
      }
    });
  }

  // --- Sender Logic ---

  async startTransfer(targetPeer: any, files: File[]) {
    const transferId = generateDeviceId();
    const metaFiles: FileMeta[] = files.map(f => ({
      id: Math.random().toString(36).substr(2, 9),
      name: f.name,
      size: f.size,
      type: f.type
    }));

    const session: TransferSession = {
      id: transferId,
      peerId: targetPeer.name,
      files: metaFiles,
      direction: 'SEND',
      status: TransferStatus.PENDING,
      progress: 0,
      speed: 0,
      startTime: Date.now()
    };
    
    this.emit('transfer-started', session);

    // Setup WebRTC
    const pc = new RTCPeerConnection(RTC_CONFIG);
    this.peerConnections.set(transferId, pc);

    // Create Data Channel
    const channel = pc.createDataChannel("file-transfer");
    this.dataChannels.set(transferId, channel);
    
    channel.binaryType = 'arraybuffer';
    
    // CRITICAL FIX: Trigger send when channel opens
    channel.onopen = () => {
      console.log(`[Sender] Data Channel Open: ${transferId}`);
      // This status update triggers sendFileChunks via the updatedTransferStatus method
      this.updateTransferStatus(transferId, TransferStatus.TRANSFERRING);
    };
    
    channel.onclose = () => this.handleChannelClose(transferId);

    // ICE Handling
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.socket?.emit('ice-candidate', {
          targetSocketId: targetPeer.socketId,
          candidate: event.candidate,
          transferId
        });
      }
    };

    // Create Offer
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    // Send Offer via Signal Server
    this.socket?.emit('offer', {
      targetSocketId: targetPeer.socketId,
      offer,
      transferId,
      fileMeta: metaFiles
    });

    // Store file references to send later
    this.fileBuffers.set(transferId, { 
      meta: metaFiles[0], // Simplified: currently handling 1st file only for MVP
      receivedSize: 0,
      chunks: [],
      rawFile: files[0] // Store actual File object
    });

    return transferId;
  }

  // --- Receiver Logic ---

  async setupReceiverPeerConnection(transferId: string, senderSocketId: string, offer: any, fileMeta: FileMeta[]) {
    const pc = new RTCPeerConnection(RTC_CONFIG);
    this.peerConnections.set(transferId, pc);

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.socket?.emit('ice-candidate', {
          targetSocketId: senderSocketId,
          candidate: event.candidate,
          transferId
        });
      }
    };

    pc.ondatachannel = (event) => {
      const channel = event.channel;
      this.dataChannels.set(transferId, channel);
      channel.binaryType = 'arraybuffer';
      channel.onmessage = (e) => this.handleReceiveMessage(transferId, e.data);
      channel.onopen = () => console.log(`[Receiver] Data Channel Open: ${transferId}`);
    };

    // Set Remote Desc
    await pc.setRemoteDescription(new RTCSessionDescription(offer));

    // Prepare buffer
    this.fileBuffers.set(transferId, {
      meta: fileMeta[0],
      receivedSize: 0,
      chunks: []
    });

    // Store senderSocketId for later use in acceptTransfer
    (pc as any).senderSocketId = senderSocketId;
  }

  async acceptTransfer(transferId: string) {
    const pc = this.peerConnections.get(transferId);
    if (!pc) return;

    const senderSocketId = (pc as any).senderSocketId;

    // Create Answer
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);

    // Send Answer
    this.socket?.emit('answer', {
      targetSocketId: senderSocketId,
      answer,
      transferId
    });

    this.updateTransferStatus(transferId, TransferStatus.TRANSFERRING);
  }

  rejectTransfer(transferId: string) {
    const pc = this.peerConnections.get(transferId);
    if (pc) {
      const senderSocketId = (pc as any).senderSocketId;
      this.socket?.emit('transfer-action', {
        targetSocketId: senderSocketId,
        transferId,
        action: 'reject'
      });
      this.closeConnection(transferId);
      this.updateTransferStatus(transferId, TransferStatus.REJECTED);
    }
  }

  // --- Data Transmission ---

  private async sendFileChunks(transferId: string) {
    const channel = this.dataChannels.get(transferId);
    const bufferData = this.fileBuffers.get(transferId);
    
    if (!channel || !bufferData || !bufferData.rawFile) {
        console.error(`[Send] Missing channel or file data for ${transferId}`);
        return;
    }

    // 1. Wait for Channel Open (Race Condition Fix)
    if (channel.readyState !== 'open') {
      console.log(`[Send] Channel not open yet (${channel.readyState}), waiting...`);
      await new Promise<void>((resolve) => {
        const handler = () => {
          channel.removeEventListener('open', handler);
          resolve();
        };
        channel.addEventListener('open', handler);
      });
    }

    const file = bufferData.rawFile;
    const chunkSize = 16 * 1024; // 16KB per chunk (safe max)
    const MAX_BUFFERED_AMOUNT = 64 * 1024; // Backpressure threshold
    let offset = 0;

    const reader = new FileReader();
    
    // Chunk Reading Logic
    const readNextChunk = (off: number) => {
      const slice = file.slice(off, off + chunkSize);
      reader.readAsArrayBuffer(slice);
    };

    reader.onload = async (e) => {
      if (channel.readyState !== 'open') {
        console.warn(`[Send] Channel closed during transfer ${transferId}`);
        return;
      }
      
      const chunk = e.target?.result as ArrayBuffer;

      // 2. Backpressure Control
      // If the buffer is full, wait for it to drain before sending more
      while (channel.bufferedAmount > MAX_BUFFERED_AMOUNT) {
         await new Promise(r => setTimeout(r, 10));
      }

      try {
        channel.send(chunk);
      } catch (err) {
        console.error("Send Error", err);
        this.updateTransferStatus(transferId, TransferStatus.FAILED);
        return;
      }

      offset += chunk.byteLength;
      
      // Update Progress (throttled slightly for performance)
      const progress = (offset / file.size) * 100;
      this.emit('transfer-updated', { 
        id: transferId, 
        updates: { progress } 
      });

      if (offset < file.size) {
        // Read next chunk
        readNextChunk(offset); 
      } else {
        // Done
        console.log(`[Send] Transfer ${transferId} completed`);
        this.updateTransferStatus(transferId, TransferStatus.COMPLETED);
      }
    };

    reader.onerror = (err) => {
       console.error("File Read Error", err);
       this.updateTransferStatus(transferId, TransferStatus.FAILED);
    };

    // Start Sending
    readNextChunk(0);
  }

  private handleReceiveMessage(transferId: string, data: ArrayBuffer) {
    const bufferData = this.fileBuffers.get(transferId);
    if (!bufferData) return;

    bufferData.chunks.push(data);
    bufferData.receivedSize += data.byteLength;

    const progress = Math.min(100, (bufferData.receivedSize / bufferData.meta.size) * 100);
    this.emit('transfer-updated', {
      id: transferId,
      updates: { progress }
    });

    if (bufferData.receivedSize >= bufferData.meta.size) {
      // Reassemble
      const blob = new Blob(bufferData.chunks, { type: bufferData.meta.type });
      
      // Auto Download
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = bufferData.meta.name;
      a.click();
      URL.revokeObjectURL(url);

      this.updateTransferStatus(transferId, TransferStatus.COMPLETED);
      this.closeConnection(transferId);
    }
  }

  private handleChannelClose(transferId: string) {
    this.closeConnection(transferId);
  }

  private closeConnection(transferId: string) {
    this.peerConnections.get(transferId)?.close();
    this.peerConnections.delete(transferId);
    this.dataChannels.delete(transferId);
    this.fileBuffers.delete(transferId);
  }

  private updateTransferStatus(id: string, status: TransferStatus) {
    this.emit('transfer-updated', { id, updates: { status } });
    
    // Trigger Send if we just moved to TRANSFERRING and we are Sender
    if (status === TransferStatus.TRANSFERRING) {
       // Check if I am the sender
       const bufferData = this.fileBuffers.get(id);
       if (bufferData && bufferData.rawFile) {
         this.sendFileChunks(id);
       }
    }
  }
}

export const networkService = new NetworkService();
