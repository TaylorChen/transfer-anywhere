import React, { useState } from 'react';
import { Icons } from './Icons';
import { APP_NAME } from '../constants';

interface LayoutProps {
  children: React.ReactNode;
  activeTab: string;
  onTabChange: (tab: string) => void;
}

const Layout: React.FC<LayoutProps> = ({ children, activeTab, onTabChange }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { id: 'discover', label: 'Discover', icon: Icons.Radar },
    { id: 'transfers', label: 'Transfers', icon: Icons.History },
    { id: 'settings', label: 'Settings', icon: Icons.Settings },
  ];

  return (
    <div className="flex h-screen w-full bg-slate-900 text-white overflow-hidden font-sans selection:bg-indigo-500 selection:text-white">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-64 bg-slate-800 border-r border-slate-700 shadow-xl z-20">
        <div className="p-6 flex items-center gap-3 border-b border-slate-700">
          <div className="p-2 bg-indigo-600 rounded-lg">
            <Icons.Share className="w-6 h-6 text-white" />
          </div>
          <span className="font-bold text-lg tracking-tight">{APP_NAME}</span>
        </div>
        
        <nav className="flex-1 py-6 px-3 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 group ${
                activeTab === item.id 
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/20' 
                  : 'text-slate-400 hover:bg-slate-700/50 hover:text-white'
              }`}
            >
              <item.icon className={`w-5 h-5 transition-colors ${activeTab === item.id ? 'text-white' : 'text-slate-500 group-hover:text-white'}`} />
              <span className="font-medium">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-700">
          <div className="flex items-center gap-3 px-4 py-3 rounded-lg bg-slate-900/50 border border-slate-700/50">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
            <span className="text-xs text-slate-400 font-medium">Online - Ready to share</span>
          </div>
        </div>
      </aside>

      {/* Mobile Header & Content */}
      <main className="flex-1 flex flex-col h-full relative bg-[#0f172a]">
        {/* Mobile Header */}
        <header className="md:hidden flex items-center justify-between p-4 bg-slate-800 border-b border-slate-700 z-20">
          <div className="flex items-center gap-2">
             <div className="p-1.5 bg-indigo-600 rounded-md">
              <Icons.Share className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-lg">{APP_NAME}</span>
          </div>
          {/* Mobile status indicator */}
           <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
        </header>

        {/* Scrollable Content Area */}
        <div className="flex-1 overflow-y-auto relative z-10">
          {children}
        </div>

        {/* Mobile Bottom Nav */}
        <div className="md:hidden bg-slate-800 border-t border-slate-700 pb-safe">
          <div className="flex justify-around items-center p-1">
             {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`flex flex-col items-center gap-1 p-3 rounded-lg transition-all w-full ${
                  activeTab === item.id 
                    ? 'text-indigo-400' 
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                <item.icon className={`w-6 h-6 ${activeTab === item.id ? 'stroke-[2.5px]' : 'stroke-2'}`} />
                <span className="text-[10px] font-medium uppercase tracking-wide">{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
};

export default Layout;