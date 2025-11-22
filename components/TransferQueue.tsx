import React from 'react';
import { Icons } from './Icons';
import { TransferSession, TransferStatus, FileMeta } from '../types';
import { formatBytes } from '../constants';

interface TransferQueueProps {
  transfers: TransferSession[];
  onAction: (id: string, action: 'accept' | 'reject' | 'cancel') => void;
}

const TransferQueue: React.FC<TransferQueueProps> = ({ transfers, onAction }) => {
  if (transfers.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-slate-500 p-10">
        <div className="w-24 h-24 bg-slate-800/50 rounded-full flex items-center justify-center mb-6">
           <Icons.History className="w-10 h-10 text-slate-600" />
        </div>
        <h3 className="text-xl font-semibold mb-2 text-slate-300">No Transfers Yet</h3>
        <p className="text-center max-w-xs">Sent and received files will appear here.</p>
      </div>
    );
  }

  const getStatusColor = (status: TransferStatus) => {
    switch (status) {
      case TransferStatus.COMPLETED: return 'text-emerald-400';
      case TransferStatus.FAILED: 
      case TransferStatus.REJECTED: return 'text-red-400';
      case TransferStatus.PENDING: return 'text-amber-400';
      default: return 'text-indigo-400';
    }
  };

  const getFileIcon = (type: string) => {
    if (type.startsWith('image/')) return Icons.Image;
    if (type.startsWith('video/')) return Icons.Video;
    if (type.startsWith('audio/')) return Icons.Music;
    if (type.includes('zip') || type.includes('compressed')) return Icons.Archive;
    return Icons.File;
  };

  return (
    <div className="max-w-4xl mx-auto w-full p-4 md:p-8 space-y-4">
      <h2 className="text-2xl font-bold mb-6 px-2">Transfer History</h2>
      {transfers.map((transfer) => (
        <div key={transfer.id} className="bg-slate-800 rounded-xl overflow-hidden border border-slate-700 shadow-lg transition-all hover:border-slate-600">
          {/* Header: Peer Info & Direction */}
          <div className="p-4 bg-slate-800/50 border-b border-slate-700/50 flex justify-between items-center">
            <div className="flex items-center gap-3">
               <div className={`p-2 rounded-full ${transfer.direction === 'SEND' ? 'bg-blue-500/10 text-blue-400' : 'bg-purple-500/10 text-purple-400'}`}>
                 {transfer.direction === 'SEND' ? <Icons.Send className="w-4 h-4" /> : <Icons.Download className="w-4 h-4" />}
               </div>
               <div>
                 <p className="text-sm font-semibold text-slate-200">
                    {transfer.direction === 'SEND' ? `To: ` : `From: `} 
                    <span className="text-white">{transfer.peerId}</span> 
                    {/* Ideally we look up the name, but using ID for MVP if name not in session object immediately */}
                 </p>
                 <p className="text-xs text-slate-500">{new Date(transfer.startTime).toLocaleTimeString()}</p>
               </div>
            </div>
            <div className={`text-xs font-bold uppercase tracking-wider px-2 py-1 rounded-md bg-slate-900 ${getStatusColor(transfer.status)}`}>
              {transfer.status}
            </div>
          </div>

          {/* Files List */}
          <div className="divide-y divide-slate-700/50">
            {transfer.files.map((file, idx) => {
               const FileIcon = getFileIcon(file.type);
               return (
                <div key={idx} className="p-4 flex items-center gap-4">
                   <div className="w-12 h-12 rounded-lg bg-slate-700 flex items-center justify-center shrink-0">
                      <FileIcon className="w-6 h-6 text-slate-400" />
                   </div>
                   <div className="flex-1 min-w-0">
                      <h4 className="font-medium text-slate-200 truncate">{file.name}</h4>
                      <p className="text-xs text-slate-500">{formatBytes(file.size)}</p>
                      
                      {transfer.status === TransferStatus.TRANSFERRING && (
                        <div className="mt-2 w-full h-1.5 bg-slate-700 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-indigo-500 transition-all duration-300" 
                            style={{ width: `${transfer.progress}%` }}
                          ></div>
                        </div>
                      )}
                   </div>
                </div>
               )
            })}
          </div>

          {/* Actions Footer */}
          {(transfer.status === TransferStatus.PENDING || transfer.status === TransferStatus.TRANSFERRING) && (
            <div className="p-3 bg-slate-900/50 flex justify-end gap-3">
              {transfer.status === TransferStatus.PENDING && transfer.direction === 'RECEIVE' ? (
                <>
                  <button 
                    onClick={() => onAction(transfer.id, 'reject')}
                    className="px-4 py-2 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 text-sm font-medium transition-colors"
                  >
                    Decline
                  </button>
                  <button 
                    onClick={() => onAction(transfer.id, 'accept')}
                    className="px-4 py-2 rounded-lg bg-emerald-500 text-white hover:bg-emerald-600 text-sm font-medium shadow-lg shadow-emerald-900/20 transition-colors"
                  >
                    Accept
                  </button>
                </>
              ) : (
                <button 
                   onClick={() => onAction(transfer.id, 'cancel')}
                   className="px-4 py-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700 transition-colors text-sm"
                >
                  Cancel
                </button>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

export default TransferQueue;