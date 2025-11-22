export enum DeviceType {
  MOBILE = 'MOBILE',
  DESKTOP = 'DESKTOP',
  TABLET = 'TABLET',
  TV = 'TV'
}

export enum TransferStatus {
  PENDING = 'PENDING', // Waiting for acceptance
  TRANSFERRING = 'TRANSFERRING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
  REJECTED = 'REJECTED'
}

export interface Device {
  id: string;
  name: string;
  type: DeviceType;
  ip: string;
  isTrusted: boolean;
  lastSeen: number;
}

export interface FileMeta {
  id: string;
  name: string;
  size: number;
  type: string;
  previewUrl?: string;
}

export interface TransferSession {
  id: string;
  peerId: string;
  files: FileMeta[];
  direction: 'SEND' | 'RECEIVE';
  status: TransferStatus;
  progress: number; // 0-100
  speed: number; // bytes per second
  startTime: number;
  endTime?: number;
}

export interface AppState {
  myDevice: Device;
  peers: Device[];
  transfers: TransferSession[];
  settings: {
    discoverable: boolean;
    autoAcceptTrusted: boolean;
    downloadPath: string;
  };
}