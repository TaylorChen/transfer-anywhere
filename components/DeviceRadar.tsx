import React from 'react';
import { Icons } from './Icons';
import { Device, DeviceType } from '../types';
import { DEFAULT_AVATAR_COLORS } from '../constants';

interface DeviceRadarProps {
  peers: Device[];
  onSelectPeer: (peer: Device) => void;
}

const DeviceRadar: React.FC<DeviceRadarProps> = ({ peers, onSelectPeer }) => {
  const getDeviceIcon = (type: DeviceType) => {
    switch (type) {
      case DeviceType.DESKTOP: return Icons.Desktop;
      case DeviceType.TABLET: return Icons.Tablet;
      case DeviceType.TV: return Icons.Tv;
      default: return Icons.Mobile;
    }
  };

  const getAvatarColor = (name: string) => {
    const index = name.length % DEFAULT_AVATAR_COLORS.length;
    return DEFAULT_AVATAR_COLORS[index];
  };

  return (
    <div className="w-full flex flex-col items-center justify-center py-10 md:py-20">
      <div className="relative w-[300px] h-[300px] md:w-[500px] md:h-[500px] flex items-center justify-center">
        {/* Radar Rings */}
        <div className="absolute inset-0 rounded-full border border-indigo-500/20 animate-ping-slow"></div>
        <div className="absolute inset-12 rounded-full border border-indigo-500/10 animate-ping-slow delay-75"></div>
        <div className="absolute inset-24 rounded-full border border-indigo-500/5 animate-ping-slow delay-150"></div>
        
        {/* Static Concentric Circles for structure */}
        <div className="absolute w-full h-full rounded-full border border-slate-700/30"></div>
        <div className="absolute w-2/3 h-2/3 rounded-full border border-slate-700/30"></div>
        <div className="absolute w-1/3 h-1/3 rounded-full border border-slate-700/30"></div>

        {/* Center - My Device */}
        <div className="z-10 flex flex-col items-center justify-center">
          <div className="w-20 h-20 bg-slate-800 rounded-full flex items-center justify-center border-4 border-indigo-600 shadow-[0_0_30px_rgba(79,70,229,0.3)]">
            <Icons.Wifi className="w-8 h-8 text-indigo-400" />
          </div>
          <p className="mt-4 text-slate-400 text-sm font-medium tracking-wide uppercase">Scanning Network</p>
        </div>

        {/* Discovered Peers */}
        {peers.map((peer, index) => {
          // Distribute peers in a circle
          const angle = (index * (360 / peers.length)) * (Math.PI / 180);
          const radius = 35; // Percentage
          const top = 50 + radius * Math.sin(angle);
          const left = 50 + radius * Math.cos(angle);
          
          const Icon = getDeviceIcon(peer.type);

          return (
            <button
              key={peer.id}
              onClick={() => onSelectPeer(peer)}
              className="absolute z-20 group flex flex-col items-center transition-all duration-300 hover:scale-110"
              style={{ top: `${top}%`, left: `${left}%`, transform: 'translate(-50%, -50%)' }}
            >
              <div className={`w-16 h-16 rounded-full ${getAvatarColor(peer.name)} shadow-xl flex items-center justify-center text-white border-4 border-slate-900 transition-transform group-hover:border-indigo-400 relative`}>
                <Icon className="w-7 h-7" />
                {peer.isTrusted && (
                  <div className="absolute -top-1 -right-1 bg-white rounded-full p-0.5 shadow-sm">
                    <Icons.Trusted className="w-4 h-4 text-blue-600 fill-blue-100" />
                  </div>
                )}
              </div>
              <div className="mt-2 px-3 py-1 bg-slate-800/90 backdrop-blur rounded-full border border-slate-700 shadow-lg text-center min-w-[100px]">
                <p className="text-xs font-bold text-white truncate max-w-[100px]">{peer.name}</p>
                <p className="text-[10px] text-slate-400">{peer.type}</p>
              </div>
            </button>
          );
        })}
      </div>

      {peers.length === 0 && (
        <div className="mt-8 p-4 bg-slate-800/50 rounded-lg border border-slate-700 max-w-sm text-center">
           <p className="text-slate-400 text-sm">No devices found yet. Ensure everyone is on the same Wi-Fi or Hotspot.</p>
        </div>
      )}
    </div>
  );
};

export default DeviceRadar;