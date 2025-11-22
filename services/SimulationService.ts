import { Device, DeviceType, TransferSession, TransferStatus, FileMeta } from '../types';
import { MOCK_PEERS, generateDeviceId } from '../constants';

// This service simulates the network events since we are in a browser-only environment 
// without a real signaling server.

type EventCallback = (data: any) => void;

class SimulationService {
  private listeners: Record<string, EventCallback[]> = {};
  private simulationInterval: any;

  constructor() {
    this.listeners = {};
  }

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

  startDiscovery() {
    // Simulate finding peers gradually
    let found = 0;
    this.simulationInterval = setInterval(() => {
      if (found < MOCK_PEERS.length) {
        this.emit('peer-discovered', MOCK_PEERS[found]);
        found++;
      } else {
        clearInterval(this.simulationInterval);
      }
    }, 1500);
  }

  stopDiscovery() {
    clearInterval(this.simulationInterval);
  }

  // Simulate sending a file to a peer
  startTransfer(peerId: string, files: File[]) {
    const sessionId = generateDeviceId();
    
    const metaFiles: FileMeta[] = files.map(f => ({
      id: Math.random().toString(36).substr(2, 9),
      name: f.name,
      size: f.size,
      type: f.type
    }));

    const session: TransferSession = {
      id: sessionId,
      peerId,
      files: metaFiles,
      direction: 'SEND',
      status: TransferStatus.PENDING, // Waiting for 'peer' to accept (auto-accept in simulation)
      progress: 0,
      speed: 0,
      startTime: Date.now()
    };

    this.emit('transfer-started', session);

    // Simulate network delay then acceptance
    setTimeout(() => {
      this.updateTransferStatus(sessionId, TransferStatus.TRANSFERRING);
      this.simulateProgress(sessionId, files[0].size);
    }, 1000);

    return sessionId;
  }

  // Simulate receiving a request
  simulateIncomingRequest() {
    const sessionId = generateDeviceId();
    const session: TransferSession = {
      id: sessionId,
      peerId: MOCK_PEERS[0].id,
      files: [{
        id: 'f-1',
        name: 'Vacation_Photos.zip',
        size: 1024 * 1024 * 45, // 45MB
        type: 'application/zip'
      }],
      direction: 'RECEIVE',
      status: TransferStatus.PENDING,
      progress: 0,
      speed: 0,
      startTime: Date.now()
    };
    this.emit('transfer-incoming', session);
    return sessionId;
  }

  acceptTransfer(sessionId: string) {
     this.updateTransferStatus(sessionId, TransferStatus.TRANSFERRING);
     this.simulateProgress(sessionId, 1024 * 1024 * 45);
  }

  rejectTransfer(sessionId: string) {
     this.updateTransferStatus(sessionId, TransferStatus.REJECTED);
  }

  private updateTransferStatus(id: string, status: TransferStatus) {
    this.emit('transfer-updated', { id, updates: { status } });
  }

  private simulateProgress(id: string, totalSize: number) {
    let progress = 0;
    const interval = setInterval(() => {
      progress += Math.random() * 5; // Random increment
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
        this.updateTransferStatus(id, TransferStatus.COMPLETED);
        this.emit('transfer-updated', { id, updates: { progress: 100, endTime: Date.now() } });
      } else {
        this.emit('transfer-updated', { id, updates: { progress } });
      }
    }, 200);
  }
}

export const simService = new SimulationService();