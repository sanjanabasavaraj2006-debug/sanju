/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Building2, 
  Send, 
  Activity, 
  CheckCircle2, 
  AlertTriangle, 
  Clock, 
  ShieldAlert,
  Droplets,
  Zap,
  Trash2,
  HardHat,
  HelpCircle,
  FileText,
  ArrowRight,
  History,
  LayoutDashboard,
  Search,
  MessageSquare,
  ChevronRight,
  RefreshCw,
  ExternalLink,
  Image as ImageIcon,
  Video,
  X,
  Paperclip,
  Bell
} from 'lucide-react';
import { processComplaint, type ComplaintData, type MediaInput } from './services/geminiService';

interface TrackedComplaint extends ComplaintData {
  id: string;
  status: 'Registered' | 'In Progress' | 'Escalated' | 'Resolved';
  timestamp: number;
  rawInput: string;
  attachments?: {
    name: string;
    type: string;
    url: string;
  }[];
}

const CATEGORY_ICONS: Record<string, any> = {
  'Sanitation': Trash2,
  'Water Supply': Droplets,
  'Electricity': Zap,
  'Roads': HardHat,
  'Public Safety': ShieldAlert,
  'Other': HelpCircle
};

const PRIORITY_COLORS: Record<string, string> = {
  'High': 'text-red-600 bg-red-50 border-red-200',
  'Medium': 'text-amber-600 bg-amber-50 border-amber-200',
  'Low': 'text-emerald-600 bg-emerald-50 border-emerald-200'
};

const STATUS_COLORS: Record<string, string> = {
  'Registered': 'bg-blue-100 text-blue-700',
  'In Progress': 'bg-indigo-100 text-indigo-700',
  'Escalated': 'bg-red-100 text-red-700 font-bold',
  'Resolved': 'bg-emerald-100 text-emerald-700'
};

export default function App() {
  const [complaint, setComplaint] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [history, setHistory] = useState<TrackedComplaint[]>([]);
  const [activeTab, setActiveTab] = useState<'new' | 'dashboard' | 'status'>('new');
  const [searchId, setSearchId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [currentTicket, setCurrentTicket] = useState<TrackedComplaint | null>(null);
  const [smartMode, setSmartMode] = useState(true);
  const [attachments, setAttachments] = useState<{ file: File, url: string }[]>([]);
  const [notifications, setNotifications] = useState<{ id: string, message: string, type: 'info' | 'success' | 'warning', time: number }[]>([]);
  const [showToasts, setShowToasts] = useState<boolean>(true);

  const addNotification = (message: string, type: 'info' | 'success' | 'warning' = 'info') => {
    const id = Math.random().toString(36).slice(2);
    const newNotif = { id, message, type, time: Date.now() };
    setNotifications(prev => [newNotif, ...prev].slice(0, 10));
    
    // Auto-clear toast after 5 seconds
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== id));
    }, 5000);
  };

  // Load from local storage on mount
  useEffect(() => {
    const saved = localStorage.getItem('civic_history');
    if (saved) {
      try {
        setHistory(JSON.parse(saved));
      } catch (e) {
        console.error('Failed to load history');
      }
    }
  }, []);

  // Save to local storage
  useEffect(() => {
    localStorage.setItem('civic_history', JSON.stringify(history));
  }, [history]);

  const generateId = () => `CIV-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const base64String = reader.result as string;
        resolve(base64String.split(',')[1]); // Remove data:mime/type;base64,
      };
      reader.onerror = error => reject(error);
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const newAttachments = files.map((file: File) => ({
      file,
      url: URL.createObjectURL(file as Blob)
    }));
    setAttachments([...attachments, ...newAttachments].slice(0, 4)); // Max 4
  };

  const removeAttachment = (index: number) => {
    setAttachments(prev => {
      const updated = [...prev];
      URL.revokeObjectURL(updated[index].url);
      updated.splice(index, 1);
      return updated;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!complaint.trim() && attachments.length === 0) || isProcessing) return;

    setIsProcessing(true);
    setError(null);
    addNotification('Initiating Neural Intake...', 'info');

    try {
      // Prepare media for Gemini
      const mediaInputs: MediaInput[] = await Promise.all(
        attachments.map(async attr => ({
          inlineData: {
            data: await fileToBase64(attr.file),
            mimeType: attr.file.type
          }
        }))
      );

      const data = await processComplaint(complaint, mediaInputs);
      
      if (data) {
        // Sequential simulation for demo impact
        setTimeout(() => addNotification(`Category detected: ${data.category}`, 'info'), 800);
        setTimeout(() => addNotification(`${data.priority} Priority triage assigned`, data.priority === 'High' ? 'warning' : 'info'), 1600);
        setTimeout(() => addNotification(`Routed to ${data.department}`, 'success'), 2400);

        const newTicket: TrackedComplaint = {
          ...data,
          id: generateId(),
          status: 'Registered',
          timestamp: Date.now(),
          rawInput: complaint,
          attachments: attachments.map(a => ({
            name: a.file.name,
            type: a.file.type,
            url: a.url // In a real app, you'd upload these to storage first
          }))
        };
        setHistory([newTicket, ...history]);
        setCurrentTicket(newTicket);
        setActiveTab('status');
        setComplaint('');
        setAttachments([]);
        addNotification(`Ticket ${newTicket.id} registered successfully`, 'success');
      }
    } catch (err) {
      setError('System engine encounter an error. Please retry classification.');
    } finally {
      setIsProcessing(false);
    }
  };

  const updateStatus = (id: string, status: TrackedComplaint['status']) => {
    setHistory(prev => prev.map(h => h.id === id ? { ...h, status } : h));
    if (currentTicket?.id === id) {
      setCurrentTicket(prev => prev ? { ...prev, status } : null);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const found = history.find(h => h.id.toLowerCase() === searchId.toLowerCase());
    if (found) {
      setCurrentTicket(found);
      setActiveTab('status');
      addNotification(`Accessing registry for #${found.id}`, 'info');
    } else {
      setError('Ticket ID not found in local registries.');
      addNotification('Invalid Ticket UID entered', 'warning');
    }
  };

  const renderStatusTracker = (ticket: TrackedComplaint) => {
    const steps = ['Registered', 'In Progress', 'Resolved'];
    const currentIndex = steps.indexOf(ticket.status === 'Escalated' ? 'In Progress' : ticket.status);
    
    return (
      <div className="flex items-center justify-between w-full px-2 py-4">
        {steps.map((step, idx) => (
          <React.Fragment key={step}>
            <div className="flex flex-col items-center gap-2">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center transition-all duration-500 ${
                idx <= currentIndex ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-400'
              }`}>
                {idx < currentIndex ? <CheckCircle2 className="w-5 h-5" /> : <span className="text-xs font-bold">{idx + 1}</span>}
              </div>
              <span className={`text-[10px] font-bold uppercase tracking-wider ${idx <= currentIndex ? 'text-indigo-600' : 'text-slate-400'}`}>
                {step}
              </span>
            </div>
            {idx < steps.length - 1 && (
              <div className={`flex-1 h-0.5 mx-2 transition-all duration-500 ${idx < currentIndex ? 'bg-indigo-600' : 'bg-slate-200'}`} />
            )}
          </React.Fragment>
        ))}
      </div>
    );
  };

  const stats = {
    total: history.length,
    high: history.filter(h => h.priority === 'High').length,
    resolved: history.filter(h => h.status === 'Resolved').length,
    sanitation: history.filter(h => h.category === 'Sanitation').length
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/30 font-sans text-slate-900 selection:bg-indigo-100 relative overflow-hidden">
      {/* Background Decorative Blobs */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-200/20 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-blue-200/20 blur-[120px] rounded-full pointer-events-none" />

      {/* Header */}
      <header className="border-b border-slate-200 bg-white sticky top-0 z-50 shadow-sm">
        <div className="max-w-6xl mx-auto px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-600 p-2 rounded-lg shadow-lg shadow-indigo-200 cursor-pointer" onClick={() => setActiveTab('new')}>
              <Building2 className="text-white w-6 h-6" />
            </div>
            <div>
              <h1 className="font-bold text-lg tracking-tight">CivicAI: Smart City Hub</h1>
              <div className="flex items-center gap-2">
                <p className="text-[10px] text-slate-400 uppercase tracking-widest font-bold">Automation & Intake</p>
                <button 
                  onClick={() => {
                    setSmartMode(!smartMode);
                    addNotification(`System switched to ${!smartMode ? 'Smart Neural' : 'Legacy'} Mode`, 'info');
                  }}
                  className={`text-[8px] px-1.5 py-0.5 rounded border transition-colors ${smartMode ? 'bg-indigo-50 border-indigo-200 text-indigo-600' : 'bg-slate-50 border-slate-200 text-slate-400'}`}
                >
                  {smartMode ? 'SMART MODE ON' : 'LEGACY MODE'}
                </button>
              </div>
            </div>
          </div>

          <nav className="flex items-center gap-2">
            <div className="flex bg-slate-100 p-1 rounded-xl">
              <button 
                onClick={() => setActiveTab('new')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'new' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
              >
                <FileText className="w-4 h-4" /> INTAKE
              </button>
              <button 
                onClick={() => setActiveTab('dashboard')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'dashboard' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
              >
                <LayoutDashboard className="w-4 h-4" /> REGISTRY
              </button>
              <button 
                onClick={() => setActiveTab('status')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'status' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
              >
                <Search className="w-4 h-4" /> TRACKING
              </button>
            </div>

            <div className="relative ml-2">
              <button 
                onClick={() => setShowToasts(!showToasts)}
                className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition-all active:scale-95 group relative"
              >
                <Bell className={`w-4 h-4 ${notifications.length > 0 ? 'text-indigo-600 animate-pulse' : 'text-slate-400'}`} />
                {notifications.length > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-[8px] font-bold flex items-center justify-center rounded-full border-2 border-white">
                    {notifications.length}
                  </span>
                )}
              </button>
              
              <AnimatePresence>
                {!showToasts && notifications.length > 0 && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10, scale: 0.9 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.9 }}
                    className="absolute top-full right-0 mt-3 w-72 bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden z-[100]"
                  >
                    <div className="p-4 border-b border-slate-50 flex items-center justify-between">
                       <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Recent Activity</span>
                       <button onClick={() => setNotifications([])} className="text-[8px] font-black text-indigo-500 uppercase">Clear</button>
                    </div>
                    <div className="max-h-[300px] overflow-y-auto">
                       {notifications.map(n => (
                         <div key={n.id} className="p-4 border-b border-slate-50 last:border-0 flex gap-3 hover:bg-slate-50 transition-colors text-left">
                            <div className={`w-1.5 h-1.5 rounded-full mt-1 shrink-0 ${
                              n.type === 'success' ? 'bg-emerald-500' : n.type === 'warning' ? 'bg-amber-500' : 'bg-indigo-500'
                            }`} />
                            <div>
                               <p className="text-[11px] font-bold text-slate-700 leading-tight mb-1">{n.message}</p>
                               <p className="text-[9px] font-bold text-slate-300">Just now</p>
                            </div>
                         </div>
                       ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </nav>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8">
        <AnimatePresence mode="wait">
          {activeTab === 'new' && (
            <motion.div 
              key="new" 
              initial={{ opacity: 0, scale: 0.98 }} 
              animate={{ opacity: 1, scale: 1 }} 
              exit={{ opacity: 0, scale: 0.98 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[70vh]"
            >
              {/* PANEL 1: INPUT */}
              <div className="lg:col-span-4 space-y-6">
                <div className="bg-white rounded-[32px] shadow-sm border border-slate-200 overflow-hidden h-full flex flex-col">
                  <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                    <div>
                      <h3 className="font-bold text-slate-800 tracking-tight">1. Complaint Input</h3>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Unstructured Intake</p>
                    </div>
                    <FileText className="w-5 h-5 text-indigo-400" />
                  </div>
                  
                  <form onSubmit={handleSubmit} className="p-8 flex-1 flex flex-col gap-6">
                    <div className="flex-1 flex flex-col gap-4">
                      <div className="flex-1 relative group bg-indigo-50/20 rounded-[24px] border border-transparent focus-within:border-indigo-100 focus-within:bg-white focus-within:ring-4 focus-within:ring-indigo-500/5 transition-all shadow-inner overflow-hidden">
                        <textarea
                          value={complaint}
                          onChange={(e) => setComplaint(e.target.value.slice(0, 500))}
                          placeholder="Type your complaint here in any language..."
                          className="w-full h-full min-h-[200px] resize-none bg-transparent p-6 text-slate-700 placeholder:text-slate-400 focus:outline-none leading-relaxed font-medium"
                        />
                        <div className="absolute bottom-4 right-4 flex items-center gap-3">
                          <span className="text-[10px] font-bold text-slate-300 bg-white/80 backdrop-blur px-2 py-1 rounded-md">
                            {complaint.length}/500
                          </span>
                          <label className="p-2 rounded-xl bg-white border border-slate-200 text-indigo-600 cursor-pointer hover:bg-indigo-50 transition-colors shadow-sm">
                            <input type="file" multiple accept="image/*,video/*" className="hidden" onChange={handleFileChange} />
                            <Paperclip className="w-4 h-4" />
                          </label>
                        </div>
                      </div>

                      {/* File Previews */}
                      <AnimatePresence>
                        {attachments.length > 0 && (
                          <motion.div 
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="grid grid-cols-4 gap-2"
                          >
                            {attachments.map((attr, i) => (
                              <div key={i} className="relative group aspect-square rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                                {attr.file.type.startsWith('image/') ? (
                                  <img src={attr.url} className="w-full h-full object-cover" alt="Preview" />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center bg-slate-900">
                                    <Video className="w-6 h-6 text-white opacity-50" />
                                  </div>
                                )}
                                <button 
                                  onClick={() => removeAttachment(i)}
                                  className="absolute top-1 right-1 p-1 bg-black/50 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    <div className="p-5 bg-indigo-50/50 rounded-2xl border border-indigo-100/50 text-indigo-700 text-[10px] font-bold leading-relaxed flex items-start gap-3 shadow-sm">
                       <div className="w-8 h-8 rounded-xl bg-white flex items-center justify-center shrink-0 shadow-sm">
                          <HelpCircle className="w-4 h-4" />
                       </div>
                       <p>PRO TIP: Include location landmarks and duration for 98% more accurate AI routing and triage.</p>
                    </div>

                    <button
                      type="submit"
                      disabled={isProcessing || !complaint.trim()}
                      className="w-full bg-slate-900 hover:bg-black disabled:bg-slate-100 text-white font-bold py-5 rounded-[24px] transition-all shadow-xl shadow-slate-200 flex items-center justify-center gap-3 group active:scale-[0.98]"
                    >
                      {isProcessing ? (
                        <RefreshCw className="w-5 h-5 animate-spin" />
                      ) : (
                        <>
                          <span className="tracking-widest">ANALYZE COMPLAINT</span>
                          <div className="bg-white/10 p-1 rounded-full group-hover:translate-x-1 transition-transform">
                            <ChevronRight className="w-4 h-4" />
                          </div>
                        </>
                      )}
                    </button>
                  </form>
                </div>
              </div>

              {/* PANEL 2: AI AGENT VISUAL */}
              <div className="lg:col-span-4 flex flex-col justify-center items-center gap-12 py-10 relative">
                <div className="text-center space-y-6 z-10">
                  <motion.div
                    animate={isProcessing ? { 
                      opacity: [0.5, 1, 0.5],
                      y: [0, -5, 0]
                    } : { y: [0, -5, 0] }}
                    transition={{ repeat: Infinity, duration: 3 }}
                    className="bg-white/90 backdrop-blur-xl px-8 py-4 rounded-[32px] shadow-2xl shadow-indigo-100/50 border border-indigo-50 inline-block max-w-[320px] relative group"
                  >
                    <div className="absolute -top-1 -right-1 w-3 h-3 bg-indigo-500 rounded-full animate-ping opacity-75" />
                    <p className="text-sm font-semibold text-slate-800 leading-relaxed">
                      {isProcessing 
                        ? "Synthesizing municipal vectors..." 
                        : "Hello! I'm your AI Agent. I analyze complaints and convert them into actions."}
                    </p>
                  </motion.div>
                </div>

                <div className="relative group">
                  {/* Orbiting circles - Enhanced */}
                  <AnimatePresence>
                    {isProcessing && (
                      <div className="absolute inset-[-60px] z-0">
                         {[0, 90, 180, 270].map((angle, i) => (
                           <motion.div
                             key={i}
                             initial={{ rotate: angle, scale: 0.8 }}
                             animate={{ rotate: angle + 360, scale: 1 }}
                             transition={{ rotate: { duration: 3, repeat: Infinity, ease: "linear" }, scale: { duration: 1 }}}
                             className="absolute top-1/2 left-1/2 -ml-2 -mt-2 w-full h-full"
                             style={{ originX: '0px', originY: '0px' }}
                           >
                              <div className="w-4 h-4 bg-gradient-to-tr from-indigo-500 to-blue-400 rounded-full shadow-[0_0_20px_rgba(99,102,241,0.6)] border-2 border-white" />
                           </motion.div>
                         ))}
                      </div>
                    )}
                  </AnimatePresence>
                  
                  <motion.div 
                    animate={isProcessing ? { 
                      scale: [1, 1.05, 1],
                      boxShadow: ["0 0 30px rgba(99,102,241,0.1)", "0 0 60px rgba(99,102,241,0.4)", "0 0 30px rgba(99,102,241,0.1)"]
                    } : {
                      y: [0, 10, 0]
                    }}
                    transition={{ repeat: Infinity, duration: 4 }}
                    className="w-48 h-48 bg-white rounded-[40px] shadow-2xl flex items-center justify-center border-[6px] border-slate-50 z-10 relative overflow-hidden group-hover:scale-105 transition-transform"
                  >
                    <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/10 via-transparent to-blue-500/10" />
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-from)_0%,_transparent_70%)] from-indigo-100 opacity-20" />
                    <Building2 className={`w-20 h-20 transition-all duration-700 z-10 ${isProcessing ? 'text-indigo-600 scale-110 drop-shadow-lg' : 'text-slate-200'}`} />
                  </motion.div>
                </div>

                <div className="flex flex-col items-center gap-5 text-center">
                   <div className="flex items-center gap-2 bg-slate-900/5 px-3 py-1 rounded-full border border-slate-900/5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                        Neural Core v4.2 Active
                      </p>
                   </div>
                   <div className="flex gap-3">
                      <div className={`w-2.5 h-2.5 rounded-full ring-4 ring-transparent transition-all duration-500 ${isProcessing ? 'bg-indigo-600 ring-indigo-100 scale-125' : 'bg-slate-200'}`} />
                      <div className={`w-2.5 h-2.5 rounded-full ring-4 ring-transparent transition-all duration-500 delay-150 ${isProcessing ? 'bg-indigo-600 ring-indigo-100 scale-125' : 'bg-slate-200'}`} />
                      <div className={`w-2.5 h-2.5 rounded-full ring-4 ring-transparent transition-all duration-500 delay-300 ${isProcessing ? 'bg-indigo-600 ring-indigo-100 scale-125' : 'bg-slate-200'}`} />
                   </div>
                </div>

                {/* Vertical Step Indicators */}
                <div className="hidden lg:flex flex-col gap-2 pointer-events-none">
                   {['Semantic Understanding', 'Duplicate Correlation', 'Routing Triage', 'Action Generation'].map((step, i) => (
                     <div key={i} className={`flex items-center gap-3 transition-opacity duration-500 ${isProcessing ? 'opacity-100' : 'opacity-20'}`}>
                        <div className={`w-1.5 h-1.5 rounded-full ${isProcessing ? 'bg-indigo-500' : 'bg-slate-300'}`} />
                        <span className="text-[8px] font-bold uppercase tracking-tighter text-slate-400">{step}</span>
                     </div>
                   ))}
                </div>
              </div>

              {/* PANEL 3: ANALYSIS RESULT */}
              <div className="lg:col-span-4 transition-all overflow-hidden h-full">
                <AnimatePresence mode="wait">
                  {currentTicket ? (
                    <motion.div
                      key={currentTicket.id}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      className="bg-white rounded-[32px] shadow-sm border border-slate-200 h-full flex flex-col overflow-hidden"
                    >
                      <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-emerald-50/30">
                        <div>
                          <h3 className="font-bold text-slate-800 tracking-tight">2. Analysis Result</h3>
                          <p className="text-[10px] text-emerald-600 font-bold uppercase tracking-widest flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Synthesis Complete
                          </p>
                        </div>
                        <div className="bg-white px-2 py-1 rounded-lg border border-slate-200 shadow-sm">
                           <span className="text-[10px] font-mono font-bold text-slate-500">#{currentTicket.id}</span>
                        </div>
                      </div>

                      <div className="p-8 space-y-8 flex-1 overflow-y-auto custom-scrollbar">
                        <section className="space-y-4">
                          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] block">Triage Classification</label>
                          <div className="grid grid-cols-2 gap-3">
                             <div className="col-span-2 bg-slate-900 text-white p-4 rounded-2xl flex items-center gap-3 shadow-lg shadow-slate-200">
                               <div className="bg-white/10 p-2 rounded-xl">
                                  {(() => { const Icon = CATEGORY_ICONS[currentTicket.category] || HelpCircle; return <Icon className="w-5 h-5 text-indigo-300" />; })()}
                               </div>
                               <div>
                                 <p className="text-[8px] font-bold text-slate-500 uppercase tracking-widest">Sector</p>
                                 <p className="text-sm font-bold tracking-tight">{currentTicket.category}</p>
                               </div>
                             </div>
                             <div className={`p-4 rounded-2xl border flex flex-col gap-1 ${PRIORITY_COLORS[currentTicket.priority]}`}>
                               <span className="text-[8px] font-bold uppercase tracking-widest opacity-60">Status</span>
                               <span className="text-sm font-bold">{currentTicket.priority} Priority</span>
                             </div>
                             <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-700 flex flex-col gap-1">
                               <span className="text-[8px] font-bold uppercase tracking-widest opacity-60">Impact</span>
                               <span className="text-sm font-bold">{currentTicket.severity_score}% Severity</span>
                             </div>
                          </div>
                        </section>

                        {currentTicket.visual_evidence_analysis && (
                          <section className="bg-indigo-50/50 p-6 rounded-2xl space-y-3 border border-indigo-100 transition-all hover:bg-white hover:shadow-md group">
                            <label className="text-[10px] font-bold text-indigo-400 uppercase tracking-[0.2em] flex items-center gap-2">
                              <ImageIcon className="w-3 h-3" /> Visual Context
                            </label>
                            <p className="text-xs font-medium text-slate-700 leading-relaxed italic">
                              "{currentTicket.visual_evidence_analysis}"
                            </p>
                            {currentTicket.attachments && currentTicket.attachments.length > 0 && (
                              <div className="grid grid-cols-4 gap-2 pt-2">
                                {currentTicket.attachments.map((attr, i) => (
                                  <div key={i} className="aspect-square rounded-lg overflow-hidden border border-indigo-100 bg-white">
                                    {attr.type.startsWith('image/') ? (
                                      <img src={attr.url} className="w-full h-full object-cover" alt="Evidence" />
                                    ) : (
                                      <div className="w-full h-full flex items-center justify-center bg-slate-900">
                                        <Video className="w-4 h-4 text-white/50" />
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </section>
                        )}

                        <section className="bg-slate-50 p-6 rounded-2xl space-y-3 border border-slate-100 transition-all hover:bg-white hover:shadow-md group">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center shadow-sm border border-slate-100 group-hover:scale-110 transition-transform">
                               <Building2 className="w-5 h-5 text-indigo-500" />
                            </div>
                            <div>
                               <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Primary Jurisdiction</label>
                               <p className="font-bold text-slate-800 leading-tight">{currentTicket.department}</p>
                            </div>
                          </div>
                          <div className="h-px bg-slate-100 w-full" />
                          <div className="flex justify-between items-center">
                            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em]">Expected SLA</p>
                            <div className="bg-white px-2 py-1 rounded-lg border border-slate-100 text-[10px] font-bold text-indigo-600">{currentTicket.timeline}</div>
                          </div>
                        </section>

                        <section className="space-y-4">
                          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2">
                             Direct Actionable Protocols <ArrowRight className="w-3 h-3 text-indigo-400" />
                          </label>
                          <div className="grid gap-3">
                            {currentTicket.actions.map((act, i) => (
                              <motion.div 
                                key={i}
                                initial={{ opacity: 0, x: -10 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: i * 0.1 }}
                                className="flex items-center gap-4 p-4 bg-white border border-slate-100 rounded-2xl hover:border-indigo-200 hover:shadow-lg hover:shadow-indigo-50 transition-all cursor-default group"
                              >
                                <div className="w-8 h-8 rounded-xl bg-slate-50 flex items-center justify-center text-xs font-bold text-indigo-600 border border-slate-100 group-hover:bg-indigo-600 group-hover:text-white group-hover:border-indigo-600 transition-all">
                                  {i+1}
                                </div>
                                <span className="text-xs font-semibold text-slate-700 leading-snug">{act}</span>
                              </motion.div>
                            ))}
                          </div>
                        </section>

                        <div className="pt-2">
                          <div className="bg-emerald-500 p-6 rounded-[24px] text-white space-y-3 shadow-xl shadow-emerald-100 relative overflow-hidden">
                            <div className="absolute top-[-20px] right-[-20px] w-24 h-24 bg-white/10 blur-2xl rounded-full" />
                            <div className="relative z-10 flex flex-col gap-1">
                               <h4 className="text-sm font-bold tracking-tight flex items-center gap-2">
                                 Ready to Act! <CheckCircle2 className="w-4 h-4" />
                               </h4>
                               <p className="text-[11px] font-medium opacity-90 leading-relaxed">This complaint has been successfully converted into actionable steps for the local department.</p>
                            </div>
                          </div>
                        </div>

                        <button 
                          onClick={() => setActiveTab('status')}
                          className="w-full bg-slate-900 text-white rounded-[24px] py-5 text-xs font-bold uppercase tracking-[0.2em] hover:bg-black transition-all flex items-center justify-center gap-3 shadow-xl shadow-slate-200 mt-4 active:scale-[0.98]"
                        >
                          OPEN SYSTEM LIFECYCLE <ExternalLink className="w-4 h-4" />
                        </button>
                      </div>
                    </motion.div>
                  ) : (
                    <div className="h-full bg-white/40 border-2 border-dashed border-slate-200 rounded-[32px] flex flex-col items-center justify-center text-slate-300 p-12 text-center space-y-4">
                      <div className="bg-slate-50 p-6 rounded-full border border-slate-100 shadow-sm">
                        <Activity className="w-10 h-10" />
                      </div>
                      <div className="space-y-1">
                        <p className="font-bold text-slate-400 uppercase tracking-[0.2em] text-[10px]">Awaiting Processing</p>
                        <p className="text-xs max-w-[200px] leading-relaxed">Synthesis results will materialize here post-analysis.</p>
                      </div>
                    </div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          )}

          {activeTab === 'dashboard' && (
            <motion.div 
              key="dashboard"
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }}
              className="space-y-10 pb-20"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {[
                  { label: 'Total Tickets', val: stats.total, icon: FileText, color: 'text-blue-600', bg: 'bg-blue-50' },
                  { label: 'High Priority', val: stats.high, icon: AlertTriangle, color: 'text-red-600', bg: 'bg-red-50' },
                  { label: 'Resolved Cases', val: stats.resolved, icon: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-50' },
                  { label: 'Sanitation Requests', val: stats.sanitation, icon: Trash2, color: 'text-indigo-600', bg: 'bg-indigo-50' },
                ].map((s, i) => (
                  <div key={i} className="bg-white p-7 rounded-[32px] border border-slate-200 shadow-sm transition-all hover:shadow-xl hover:shadow-indigo-50/50 hover:-translate-y-1 group">
                    <div className="flex items-center justify-between mb-5">
                      <div className={`p-4 rounded-[20px] ${s.bg} group-hover:scale-110 transition-transform`}>
                        <s.icon className={`w-6 h-6 ${s.color}`} />
                      </div>
                      <span className="text-3xl font-black text-slate-900 tracking-tight">{s.val}</span>
                    </div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] leading-none">{s.label}</p>
                  </div>
                ))}
              </div>

              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Active Registries</h2>
                </div>

                {history.length === 0 ? (
                  <div className="text-center py-20 bg-white rounded-3xl border-2 border-dashed border-slate-200">
                    <History className="w-12 h-12 text-slate-200 mx-auto mb-4" />
                    <p className="text-slate-400 font-medium">Registry is currently empty.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {history.map((h) => {
                      const Icon = CATEGORY_ICONS[h.category] || HelpCircle;
                      return (
                        <motion.div 
                          key={h.id}
                          layoutId={h.id}
                          onClick={() => { setCurrentTicket(h); setActiveTab('status'); }}
                          className="bg-white p-7 rounded-[32px] border border-slate-200 hover:border-indigo-500/30 transition-all cursor-pointer group hover:shadow-2xl hover:shadow-indigo-100/50 flex flex-col h-full relative overflow-hidden"
                        >
                          <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-50/30 blur-3xl -mr-12 -mt-12 transition-opacity opacity-0 group-hover:opacity-100" />
                          
                          <div className="flex items-start justify-between mb-6 relative z-10">
                            <div className={`p-3 rounded-2xl ${STATUS_COLORS[h.status]} shadow-sm group-hover:scale-110 transition-transform`}>
                              <Icon className="w-5 h-5" />
                            </div>
                            <div className="flex flex-col items-end">
                              <span className="text-[10px] font-mono font-bold text-slate-500 bg-slate-100 px-3 py-1.5 rounded-full border border-slate-200">#{h.id}</span>
                              <div className="flex gap-1 mt-2">
                                {h.is_duplicate_potential && (
                                  <span className="text-[8px] bg-amber-50 text-amber-600 font-bold px-2 py-0.5 rounded-full border border-amber-100 flex items-center gap-1">
                                    <RefreshCw className="w-2 h-2" /> RECURRING
                                  </span>
                                )}
                                <span className={`text-[8px] font-bold px-2 py-0.5 rounded-full border ${h.confidence_score > 80 ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-slate-50 text-slate-400 border-slate-100'}`}>
                                  {h.confidence_score}% AI CONF.
                                </span>
                              </div>
                            </div>
                          </div>
                          
                          <div className="relative z-10">
                            <h3 className="font-bold text-slate-900 mb-2 group-hover:text-indigo-600 transition-colors uppercase tracking-tight text-sm">{h.category}</h3>
                            <div className="flex flex-col gap-1 mb-4">
                              <p className="text-xs text-slate-500 font-bold flex items-center gap-1.5">
                                <Clock className="w-3.5 h-3.5 text-slate-300" /> {h.location || 'Unknown Area'}
                              </p>
                              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em]">{h.city || 'Municipal Region'}</p>
                            </div>
                            
                            {h.attachments && h.attachments.length > 0 && (
                              <div className="flex gap-1.5 mb-4 overflow-hidden rounded-xl">
                                {h.attachments.slice(0, 3).map((attr, idx) => (
                                  <div key={idx} className="w-12 h-12 shrink-0 border border-slate-100 rounded-lg overflow-hidden bg-slate-50">
                                    {attr.type.startsWith('image/') ? (
                                      <img src={attr.url} className="w-full h-full object-cover" alt="Thumb" />
                                    ) : (
                                      <div className="w-full h-full flex items-center justify-center bg-slate-900">
                                        <Video className="w-4 h-4 text-white/30" />
                                      </div>
                                    )}
                                  </div>
                                ))}
                                {h.attachments.length > 3 && (
                                  <div className="w-12 h-12 flex items-center justify-center bg-slate-100 rounded-lg text-[10px] font-bold text-slate-400 border border-slate-200">
                                    +{h.attachments.length - 3}
                                  </div>
                                )}
                              </div>
                            )}

                            <p className="text-xs text-slate-500 line-clamp-2 mb-8 italic leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100/50">"{h.rawInput}"</p>
                          </div>
                          
                          <div className="mt-auto space-y-4 relative z-10">
                            <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                              <motion.div 
                                initial={{ width: 0 }}
                                animate={{ width: `${h.severity_score}%` }}
                                className="bg-gradient-to-r from-indigo-500 to-indigo-600 h-full" 
                                transition={{ duration: 1.5, ease: "easeOut" }}
                              />
                            </div>
                            <div className="flex items-center justify-between">
                              <span className={`text-[9px] font-black px-3 py-1 rounded-full uppercase tracking-[0.1em] shadow-sm ${STATUS_COLORS[h.status]}`}>
                                {h.status}
                              </span>
                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                IMPACT: {h.severity_score}%
                              </span>
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {activeTab === 'status' && (
            <motion.div 
              key="status"
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }}
              className="max-w-5xl mx-auto space-y-8"
            >
              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col sm:flex-row gap-4 items-center">
                <div className="relative flex-1 w-full">
                  <Search className="absolute left-6 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input 
                    type="text" 
                    placeholder="Enter Ticket ID (e.g., CIV-XXXXX)..." 
                    value={searchId}
                    onChange={(e) => setSearchId(e.target.value)}
                    className="w-full bg-slate-50 border-none rounded-2xl pl-14 pr-6 py-4 text-sm focus:ring-2 focus:ring-indigo-100 transition-all font-mono font-bold"
                  />
                </div>
                <button 
                  onClick={handleSearch}
                  className="bg-slate-900 text-white px-10 py-4 rounded-2xl text-xs font-bold uppercase tracking-widest hover:bg-slate-800 transition-all w-full sm:w-auto shadow-xl shadow-slate-100"
                >
                  TRACK INCIDENT
                </button>
              </div>

              {currentTicket ? (
                <div className="space-y-6 pb-20">
                  <div className="bg-white rounded-[40px] shadow-2xl shadow-slate-200/50 border border-slate-200 overflow-hidden transition-all">
                    {/* Ticket Header */}
                    <div className="bg-slate-900 p-10 text-white flex flex-col lg:flex-row justify-between items-start lg:items-center gap-8">
                      <div className="space-y-3">
                        <div className="flex items-center gap-3">
                          <span className="bg-indigo-600 px-3 py-1 rounded text-[10px] font-bold uppercase tracking-[0.2em] shadow-lg shadow-indigo-900">INCIDENT ID</span>
                          <span className="font-mono text-3xl font-bold tracking-widest">#{currentTicket.id}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-4 text-slate-400 text-xs font-medium">
                          <span className="flex items-center gap-1.5"><Clock className="w-3 h-3" /> {new Date(currentTicket.timestamp).toLocaleString()}</span>
                          <span className="flex items-center gap-1.5"><MessageSquare className="w-3 h-3" /> {currentTicket.location}</span>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-3">
                        <div className={`px-6 py-2.5 rounded-full text-sm font-bold uppercase tracking-widest shadow-lg ${STATUS_COLORS[currentTicket.status]}`}>
                          {currentTicket.status}
                        </div>
                        {currentTicket.is_duplicate_potential && (
                          <div className="bg-amber-900/50 text-amber-200 border border-amber-700/50 px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-widest animate-pulse">
                            Potential Recurring Issue Detected
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="p-10 space-y-12">
                      {/* Top Metrics */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                        <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100">
                           <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Severity Impact</p>
                           <div className="flex items-end gap-2">
                             <span className="text-3xl font-bold text-slate-800">{currentTicket.severity_score}</span>
                             <span className="text-xs font-bold text-slate-400 mb-1">/ 100</span>
                           </div>
                           <div className="w-full bg-slate-200 h-1 mt-4 rounded-full">
                              <div className="bg-red-500 h-full rounded-full" style={{ width: `${currentTicket.severity_score}%` }} />
                           </div>
                        </div>
                        <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100">
                           <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Risk Level</p>
                           <div className="flex items-center gap-2">
                             <div className={`w-3 h-3 rounded-full animate-pulse ${currentTicket.risk_level === 'High' ? 'bg-red-500' : 'bg-amber-500'}`} />
                             <span className="text-xl font-bold text-slate-800">{currentTicket.risk_level}</span>
                           </div>
                        </div>
                        <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100">
                           <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Service SLA</p>
                           <div className="flex items-center gap-2 text-indigo-600">
                             <Zap className="w-5 h-5" />
                             <span className="text-xl font-bold uppercase">{currentTicket.timeline}</span>
                           </div>
                        </div>
                        <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100">
                           <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Category</p>
                           <div className="flex items-center gap-2 text-slate-800">
                             {(() => { const Icon = CATEGORY_ICONS[currentTicket.category] || HelpCircle; return <Icon className="w-5 h-5 text-indigo-600" />; })()}
                             <span className="text-xl font-bold">{currentTicket.category}</span>
                           </div>
                        </div>
                      </div>

                      {/* Smart Insights Panel */}
                      <section className="bg-indigo-600 rounded-[32px] p-8 text-white relative overflow-hidden shadow-2xl shadow-indigo-200">
                        <div className="absolute top-0 right-0 p-8 opacity-10">
                          <Activity className="w-40 h-40" />
                        </div>
                        <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-8">
                          <div className="space-y-4">
                            <div className="flex items-center gap-2">
                               <div className="bg-white/20 p-1.5 rounded-lg">
                                  <Clock className="w-4 h-4" />
                               </div>
                               <h4 className="text-xs font-bold uppercase tracking-widest">Extracted Locale</h4>
                            </div>
                            <div>
                               <p className="text-2xl font-bold tracking-tight">{currentTicket.location}</p>
                               <p className="text-indigo-200 text-xs font-bold uppercase tracking-widest mt-1">{currentTicket.city}</p>
                            </div>
                            <div className="bg-white/10 px-3 py-1.5 rounded-xl inline-flex items-center gap-2 border border-white/10">
                               <span className="text-[10px] font-bold">ACCURACY: {currentTicket.confidence_score}%</span>
                               <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                            </div>
                          </div>

                          <div className="space-y-4">
                            <div className="flex items-center gap-2">
                               <div className="bg-white/20 p-1.5 rounded-lg">
                                  <ShieldAlert className="w-4 h-4" />
                               </div>
                               <h4 className="text-xs font-bold uppercase tracking-widest">System Triage</h4>
                            </div>
                            <div className="flex items-end gap-3">
                               <p className="text-4xl font-bold tracking-tight">{currentTicket.severity_score}</p>
                               <span className="text-indigo-300 text-xs font-bold mb-1 uppercase">Severity Index</span>
                            </div>
                            <div className="flex gap-2">
                               <span className="bg-white/10 px-2 py-1 rounded text-[8px] font-bold border border-white/20">{currentTicket.risk_level} RISK</span>
                               {currentTicket.is_duplicate_potential && (
                                 <span className="bg-amber-400 text-amber-950 px-2 py-1 rounded text-[8px] font-bold">RECURRING PATTERN</span>
                               )}
                            </div>
                          </div>

                          <div className="space-y-4">
                            <div className="flex items-center gap-2">
                               <div className="bg-white/20 p-1.5 rounded-lg">
                                  <RefreshCw className="w-4 h-4" />
                               </div>
                               <h4 className="text-xs font-bold uppercase tracking-widest">Predictive Vector</h4>
                            </div>
                            <p className="text-sm font-medium leading-relaxed italic text-indigo-100">
                               "{currentTicket.future_risk_prediction}"
                            </p>
                          </div>
                        </div>
                      </section>

                      {/* Visual Progress */}
                      <section className="space-y-6">
                        <div className="flex items-center justify-between">
                            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2">
                            <Activity className="w-4 h-4 text-indigo-600" /> Operational Lifecycle
                            </h4>
                            <span className="text-[10px] font-bold text-indigo-400 uppercase">Synchronized with Hub</span>
                        </div>
                        {renderStatusTracker(currentTicket)}
                      </section>

                      {/* Info Grid */}
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                        <div className="space-y-8">
                          <div className="space-y-3">
                            <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Autonomous Accountabilities</h4>
                            <div className="bg-slate-900 rounded-3xl p-6 space-y-4 text-white shadow-xl shadow-slate-200">
                              <div className="flex justify-between items-center bg-white/5 p-4 rounded-2xl border border-white/10">
                                <div>
                                  <p className="text-[8px] font-bold text-slate-500 uppercase tracking-widest mb-1">Commanding Officer</p>
                                  <p className="text-sm font-bold tracking-tight">{currentTicket.accountability.stakeholder}</p>
                                </div>
                                <ShieldAlert className="w-5 h-5 text-indigo-400" />
                              </div>
                              <div className="flex justify-between items-center bg-white/5 p-4 rounded-2xl border border-white/10">
                                <div>
                                  <p className="text-[8px] font-bold text-slate-500 uppercase tracking-widest mb-1">Oversight Body</p>
                                  <p className="text-sm font-bold tracking-tight">{currentTicket.accountability.oversight_entity}</p>
                                </div>
                                <ExternalLink className="w-5 h-5 text-slate-500" />
                              </div>
                            </div>
                          </div>

                          <div className="space-y-3">
                            <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Citizen Interface Response</h4>
                            <div className="bg-emerald-50 rounded-3xl p-6 border border-emerald-100 flex items-start gap-4">
                              <div className="bg-white p-2 rounded-xl shadow-sm">
                                <MessageSquare className="w-5 h-5 text-emerald-600" />
                              </div>
                              <p className="text-emerald-900 text-sm font-medium italic leading-relaxed">
                                {currentTicket.citizen_message}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-8">
                            <div className="space-y-3">
                                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Predictive Intelligence</h4>
                                <div className="bg-indigo-50/50 rounded-3xl p-8 border border-indigo-100 space-y-4 shadow-sm">
                                  <div className="space-y-1">
                                    <p className="text-[10px] font-bold text-indigo-400 uppercase">Prevention Architecture</p>
                                    <p className="text-sm font-bold text-indigo-900 leading-relaxed">{currentTicket.prevention_plan}</p>
                                  </div>
                                  <div className="h-0.5 bg-indigo-100/50 w-full" />
                                  <div className="space-y-1">
                                    <p className="text-[10px] font-bold text-indigo-400 uppercase">Secondary Risk Prediction</p>
                                    <p className="text-sm font-bold text-indigo-900 leading-relaxed italic">"{currentTicket.future_risk_prediction}"</p>
                                  </div>
                                </div>
                            </div>
                        </div>
                      </div>

                      {/* Media Evidence Section */}
                      {currentTicket.attachments && currentTicket.attachments.length > 0 && (
                        <section className="space-y-6 pt-10 border-t border-slate-100">
                           <h4 className="text-xs font-bold text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2">
                            <ImageIcon className="w-4 h-4 text-indigo-600" /> Visual Evidence Registry
                           </h4>
                           <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                             {currentTicket.attachments.map((attr, idx) => (
                               <div key={idx} className="group relative aspect-square rounded-[24px] overflow-hidden border-2 border-slate-100 bg-slate-50 transition-all hover:scale-105 hover:shadow-xl hover:border-indigo-100 cursor-zoom-in">
                                 {attr.type.startsWith('image/') ? (
                                   <img src={attr.url} className="w-full h-full object-cover" alt="Evidence" />
                                 ) : (
                                   <div className="w-full h-full flex flex-col items-center justify-center bg-slate-900 gap-2">
                                     <Video className="w-8 h-8 text-white/50" />
                                     <span className="text-[8px] font-bold text-white/30 uppercase tracking-widest">MP4 DATA</span>
                                   </div>
                                 )}
                                 <div className="absolute inset-0 bg-indigo-600/20 opacity-0 group-hover:opacity-100 transition-opacity" />
                               </div>
                             ))}
                           </div>
                           {currentTicket.visual_evidence_analysis && (
                             <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100 flex gap-4 items-start shadow-inner">
                               <div className="bg-white p-2 rounded-xl shadow-sm border border-slate-100 shrink-0">
                                 <Activity className="w-5 h-5 text-indigo-600" />
                               </div>
                               <div>
                                 <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">AI Visual Forensics</p>
                                 <p className="text-sm font-medium text-slate-700 leading-relaxed italic">"{currentTicket.visual_evidence_analysis}"</p>
                               </div>
                             </div>
                           )}
                        </section>
                      )}

                      <hr className="border-slate-100" />

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                        {/* Protocol */}
                        <div className="space-y-4">
                          <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                             Execution Protocol
                          </h4>
                          <div className="flex flex-col gap-3">
                            {currentTicket.workflow.map((step, idx) => (
                              <div key={idx} className="flex items-center gap-4 p-4 rounded-2xl bg-white border border-slate-100 hover:border-indigo-100 hover:shadow-lg hover:shadow-slate-100 transition-all group">
                                <div className="w-6 h-6 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center text-[10px] font-bold text-slate-400 group-hover:bg-indigo-600 group-hover:text-white group-hover:border-indigo-600 transition-colors">
                                  {idx + 1}
                                </div>
                                <span className="text-xs font-bold text-slate-600 group-hover:text-slate-900 transition-colors">{step}</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Verification */}
                        <div className="space-y-4">
                          <h4 className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest flex items-center gap-2">
                            Resolution Verification
                          </h4>
                          <div className="flex flex-col gap-3">
                            {currentTicket.qa_checklist.map((item, idx) => (
                              <div key={idx} className="flex items-center gap-4 p-4 rounded-2xl bg-emerald-50/30 border border-emerald-100/50">
                                <div className="w-5 h-5 rounded-full border-2 border-emerald-200 bg-white flex items-center justify-center">
                                  <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                                </div>
                                <span className="text-[10px] font-bold text-emerald-800 tracking-tight">{item}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Controls */}
                      <div className="pt-10 flex flex-wrap gap-4">
                        {currentTicket.status !== 'Resolved' && (
                          <>
                            <button 
                              onClick={() => updateStatus(currentTicket.id, 'In Progress')}
                              disabled={currentTicket.status === 'In Progress'}
                              className="px-8 py-4 bg-indigo-600 hover:bg-slate-900 disabled:bg-slate-100 disabled:text-slate-400 text-white rounded-2xl text-xs font-bold uppercase tracking-widest transition-all shadow-xl shadow-indigo-100 flex items-center gap-2"
                            >
                              <Activity className="w-4 h-4" /> Initiated Resolution
                            </button>
                            <button 
                              onClick={() => updateStatus(currentTicket.id, 'Resolved')}
                              className="px-8 py-4 bg-emerald-600 text-white hover:bg-emerald-700 rounded-2xl text-xs font-bold uppercase tracking-widest transition-all shadow-xl shadow-emerald-100 flex items-center gap-2"
                            >
                              <CheckCircle2 className="w-4 h-4" /> Confirm Resolution
                            </button>
                          </>
                        )}
                        {currentTicket.status === 'Resolved' && (
                          <div className="w-full p-6 bg-emerald-50 text-emerald-700 rounded-3xl border border-emerald-100 flex items-center justify-center gap-3 font-bold uppercase text-xs tracking-widest shadow-inner">
                            <CheckCircle2 className="w-6 h-6" /> Incident successfully terminated and verified
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="h-96 border-4 border-dashed border-slate-100 rounded-[40px] flex flex-col items-center justify-center text-slate-300">
                  <div className="bg-slate-50 p-8 rounded-full mb-6">
                    <Search className="w-12 h-12" />
                  </div>
                  <p className="text-sm font-bold uppercase tracking-widest">Enter Ticket UID to begin tracking</p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Toast Overlays */}
      <div className="fixed top-24 right-10 z-[100] flex flex-col gap-3 pointer-events-none">
        <AnimatePresence>
          {notifications.slice(0, 3).map((n) => (
            <motion.div
              key={n.id}
              initial={{ x: 100, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 100, opacity: 0 }}
              className={`px-6 py-4 rounded-2xl shadow-2xl border flex items-center gap-4 bg-white pointer-events-auto transition-transform hover:scale-105 ${
                n.type === 'success' ? 'border-emerald-100 shadow-emerald-100/50' : 
                n.type === 'warning' ? 'border-amber-100 shadow-amber-100/50' : 
                'border-indigo-100 shadow-indigo-100/50'
              }`}
            >
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                n.type === 'success' ? 'bg-emerald-50 text-emerald-600' : 
                n.type === 'warning' ? 'bg-amber-50 text-amber-600' : 
                'bg-indigo-50 text-indigo-600'
              }`}>
                {n.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : 
                 n.type === 'warning' ? <AlertTriangle className="w-4 h-4" /> : 
                 <Bell className="w-4 h-4" />}
              </div>
              <p className="text-xs font-bold text-slate-700 tracking-tight">{n.message}</p>
              <button 
                onClick={() => setNotifications(prev => prev.filter(item => item.id !== n.id))}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-300"
              >
                <X className="w-3 h-3" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Multi-language & Sync Indicator */}
      <div className="fixed bottom-10 right-10 z-50 flex flex-col items-end gap-2">
        <div className="bg-white/80 backdrop-blur-md px-4 py-2 rounded-2xl border border-slate-200 shadow-xl flex items-center gap-3">
          <div className="flex gap-1">
            <span className="text-[10px] font-bold text-slate-400">EN</span>
            <span className="text-[10px] font-bold text-slate-300">|</span>
            <span className="text-[10px] font-bold text-slate-400">HI</span>
            <span className="text-[10px] font-bold text-slate-300">|</span>
            <span className="text-[10px] font-bold text-slate-400">KN</span>
          </div>
        </div>
        <div className="bg-slate-900/90 backdrop-blur-md text-white px-5 py-2.5 rounded-full text-[10px] font-bold uppercase tracking-[0.2em] shadow-2xl flex items-center gap-3 border border-white/10">
          <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          Neural Link Active
        </div>
      </div>
    </div>
  );
}

