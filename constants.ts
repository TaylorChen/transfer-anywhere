import { DeviceType } from './types';

export const APP_NAME = "Transfer Anywhere";

export const DEFAULT_AVATAR_COLORS = [
  'bg-red-500', 'bg-orange-500', 'bg-amber-500', 
  'bg-green-500', 'bg-emerald-500', 'bg-teal-500', 
  'bg-cyan-500', 'bg-sky-500', 'bg-blue-500', 
  'bg-indigo-500', 'bg-violet-500', 'bg-purple-500', 
  'bg-fuchsia-500', 'bg-pink-500', 'bg-rose-500'
];

export const MOCK_PEERS = [
  {
    id: 'peer-1',
    name: "Alice's iPhone",
    type: DeviceType.MOBILE,
    ip: '192.168.1.101',
    isTrusted: true,
    lastSeen: Date.now()
  },
  {
    id: 'peer-2',
    name: "Bob's MacBook Pro",
    type: DeviceType.DESKTOP,
    ip: '192.168.1.105',
    isTrusted: false,
    lastSeen: Date.now()
  },
  {
    id: 'peer-3',
    name: "Living Room TV",
    type: DeviceType.TV,
    ip: '192.168.1.120',
    isTrusted: true,
    lastSeen: Date.now() - 10000
  }
];

export const formatBytes = (bytes: number, decimals = 2) => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
};

export const generateDeviceId = () => {
  return 'dev-' + Math.random().toString(36).substr(2, 9);
};