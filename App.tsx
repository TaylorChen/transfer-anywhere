import React, { useState, useEffect, useRef } from 'react';
import Layout from './components/Layout';
import DeviceRadar from './components/DeviceRadar';
import TransferQueue from './components/TransferQueue';
import { Icons } from './components/Icons';
import { Device, DeviceType, TransferSession, TransferStatus } from './types';
import { generateDeviceId } from './constants';
import { networkService } from './services/NetworkService';

const getStoredDevice = (): Device => {
  const stored = localStorage.getItem('ta_device_info');
  if (stored) {
    return JSON.parse(stored);
  }
  return {
    id: generateDeviceId(),
    name: 'Web Device ' + Math.floor(Math.random() * 1000),
    type: DeviceType.DESKTOP, // Default, user can change
    ip: '127.0.0.1', 
    isTrusted: true,
    lastSeen: Date.now()
  };
};

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState('discover');
  
  // Core State
  const [myDevice, setMyDevice] = useState<Device>(getStoredDevice());
  const [peers, setPeers] = useState<Device[]>([]);
  const [transfers, setTransfers] = useState<TransferSession[]>([]);
  const [selectedPeer, setSelectedPeer] = useState<Device | null>(null);
  const [dragActive, setDragActive] = useState(false);
  
  // Settings State
  const [settings, setSettings] = useState({
    discoverable: true,
    autoAcceptTrusted: false
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Persist Device Info
  useEffect(() => {
    localStorage.setItem('ta_device_info', JSON.stringify(myDevice));
  }, [myDevice]);

  // Initialize Network Service
  useEffect(() => {
    // Connect to Signaling Server
    networkService.connect(myDevice);

    // Event Handlers
    const handlePeerDiscovered = (peer: Device) => {
      // Don't add self
      if (peer.id === myDevice.id) return;

      setPeers(prev => {
        // Update existing or add new
        const exists = prev.find(p => p.id === peer.id);
        if (exists) {
           return prev.map(p => p.id === peer.id ? peer : p);
        }
        return [...prev, peer];
      });
    };

    const handleTransferStarted = (session: TransferSession) => {
      setTransfers(prev => {
         // Deduplicate: Don't add if ID exists
         if (prev.some(t => t.id === session.id)) return prev;
         return [session, ...prev];
      });
      setActiveTab('transfers');
    };

    const handleTransferIncoming = ({ session, senderSocketId }: { session: TransferSession, senderSocketId: string }) => {
      setTransfers(prev => {
         // Deduplicate
         if (prev.some(t => t.id === session.id)) return prev;
         return [session, ...prev];
      });
      setActiveTab('transfers');
    };

    const handleTransferUpdated = ({ id, updates }: { id: string, updates: Partial<TransferSession> }) => {
      setTransfers(prev => prev.map(t => t.id === id ? { ...t, ...updates } : t));
    };

    // Attach Listeners
    networkService.on('peer-discovered', handlePeerDiscovered);
    networkService.on('transfer-started', handleTransferStarted);
    networkService.on('transfer-incoming', handleTransferIncoming);
    networkService.on('transfer-updated', handleTransferUpdated);

    // Cleanup Listeners on Unmount or Re-run
    return () => {
      networkService.off('peer-discovered', handlePeerDiscovered);
      networkService.off('transfer-started', handleTransferStarted);
      networkService.off('transfer-incoming', handleTransferIncoming);
      networkService.off('transfer-updated', handleTransferUpdated);
    };
  }, [myDevice]); 

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0 && selectedPeer) {
       const filesArray = Array.from(e.target.files);
       networkService.startTransfer(selectedPeer, filesArray);
       setSelectedPeer(null); // Close modal
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (!selectedPeer) return;

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const filesArray = Array.from(e.dataTransfer.files);
      networkService.startTransfer(selectedPeer, filesArray);
      setSelectedPeer(null);
    }
  };

  const handleTransferAction = (id: string, action: 'accept' | 'reject' | 'cancel') => {
    if (action === 'accept') networkService.acceptTransfer(id);
    if (action === 'reject') networkService.rejectTransfer(id);
    if (action === 'cancel') networkService.rejectTransfer(id);
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'discover':
        return (
          <div className="h-full flex flex-col">
            <div className="flex-1 relative">
              <DeviceRadar 
                peers={peers} 
                onSelectPeer={(peer) => setSelectedPeer(peer)} 
              />
            </div>
            {/* Footer Info */}
            <div className="p-6 bg-slate-800/30 text-center border-t border-slate-800">
              <p className="text-sm text-slate-400">
                Device Name: <span className="text-white font-medium">{myDevice.name}</span>
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Connected to Local Signaling Server
              </p>
            </div>
          </div>
        );
      case 'transfers':
        return (
          <TransferQueue 
            transfers={transfers} 
            onAction={handleTransferAction} 
          />
        );
      case 'settings':
        return (
          <div className="max-w-2xl mx-auto p-6 md:p-10 space-y-8 pb-32">
             <h2 className="text-2xl font-bold">Settings</h2>
             
             <div className="bg-slate-800 rounded-xl p-6 space-y-6 border border-slate-700">
                <h3 className="text-lg font-semibold text-slate-200 flex items-center gap-2">
                  <Icons.Mobile className="w-5 h-5" /> Device Info
                </h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm text-slate-400 mb-1">Display Name</label>
                    <input 
                      type="text" 
                      value={myDevice.name}
                      onChange={(e) => setMyDevice({...myDevice, name: e.target.value})}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg p-3 text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                    />
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="text-slate-300">Device Type</span>
                     <select 
                        value={myDevice.type}
                        onChange={(e) => setMyDevice({...myDevice, type: e.target.value as DeviceType})}
                        className="bg-slate-900 border border-slate-700 rounded-lg p-2 text-white text-sm outline-none"
                     >
                        {Object.values(DeviceType).map(t => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                     </select>
                  </div>
                </div>
             </div>

             <div className="bg-slate-800 rounded-xl p-6 space-y-6 border border-slate-700">
                <h3 className="text-lg font-semibold text-slate-200 flex items-center gap-2">
                  <Icons.Wifi className="w-5 h-5" /> Network & Security
                </h3>
                <div className="p-4 bg-slate-900 rounded-lg border border-slate-700">
                   <p className="text-xs text-slate-400 mb-1">Server Status</p>
                   <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
                      <span className="text-sm font-mono text-slate-200">http://{window.location.hostname}:3001</span>
                   </div>
                   <p className="text-[10px] text-slate-500 mt-2">
                     * Ensure "node server.js" is running on the host machine.
                   </p>
                </div>
                
                <div className="bg-indigo-900/20 p-4 rounded-lg border border-indigo-500/30 mt-4">
                  <h4 className="text-sm font-bold text-indigo-300 mb-2">Connect & Install</h4>
                  <p className="text-xs text-indigo-200/80 mb-3">
                    To connect other devices (iOS, Android, Mac), enter the IP address shown in your terminal into their browser.
                  </p>
                  <div className="flex items-center gap-2 text-xs bg-black/40 p-2 rounded text-indigo-100 font-mono">
                     <span>URL:</span>
                     <span className="select-all">http://192.168.1.X:5173</span>
                  </div>
                  <div className="mt-4 text-xs text-indigo-200/60">
                     <span className="font-bold">iOS/Android:</span> Tap "Share" {'>'} "Add to Home Screen" for the best full-screen experience.
                  </div>
                </div>
             </div>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <Layout activeTab={activeTab} onTabChange={setActiveTab}>
      {renderContent()}

      {/* File Selection Modal (triggered when clicking a peer) */}
      {selectedPeer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
           <div 
              className={`bg-slate-800 w-full max-w-md rounded-2xl border border-slate-600 shadow-2xl overflow-hidden transition-all ${dragActive ? 'ring-4 ring-indigo-500 scale-105' : ''}`}
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
           >
              <div className="p-6 flex flex-col items-center text-center">
                 <div className="w-16 h-16 rounded-full bg-slate-700 mb-4 flex items-center justify-center">
                    <Icons.Send className="w-8 h-8 text-indigo-400" />
                 </div>
                 <h3 className="text-xl font-bold text-white mb-1">Send to {selectedPeer.name}</h3>
                 <p className="text-sm text-slate-400 mb-6">Drag and drop files here or click to browse</p>
                 
                 <input 
                    type="file" 
                    multiple 
                    ref={fileInputRef}
                    className="hidden" 
                    onChange={handleFileSelect}
                 />
                 
                 <div className="grid grid-cols-2 gap-3 w-full">
                    <button 
                       onClick={() => setSelectedPeer(null)}
                       className="py-3 px-4 rounded-lg bg-slate-700 hover:bg-slate-600 text-white font-medium transition-colors"
                    >
                       Cancel
                    </button>
                    <button 
                       onClick={() => fileInputRef.current?.click()}
                       className="py-3 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium transition-colors shadow-lg shadow-indigo-900/20"
                    >
                       Choose Files
                    </button>
                 </div>
              </div>
              
              {dragActive && (
                <div className="absolute inset-0 bg-indigo-600/90 flex items-center justify-center pointer-events-none">
                   <p className="text-white text-xl font-bold animate-bounce">Drop files to send!</p>
                </div>
              )}
           </div>
        </div>
      )}
    </Layout>
  );
};

export default App;