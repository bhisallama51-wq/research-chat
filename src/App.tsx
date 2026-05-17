/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  BookOpen, 
  ShieldCheck, 
  Cpu, 
  Users, 
  MessageSquare, 
  Bell, 
  Plus, 
  Search, 
  Zap, 
  Settings, 
  LogOut, 
  Verified, 
  Crown,
  FileText,
  AlertCircle,
  Activity,
  ChevronRight,
  Send,
  Sparkles,
  Smartphone,
  LayoutGrid,
  Compass,
  Monitor,
  Brain
} from 'lucide-react';

// Neural Audio System
const playInterfaceSound = (type: 'tap' | 'ping' | 'hum' | 'error') => {
  try {
    const AudioContextClass = (window.AudioContext || (window as any).webkitAudioContext);
    if (!AudioContextClass) return;
    
    const ctx = new AudioContextClass();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    const now = ctx.currentTime;
    
    if (type === 'tap') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(800, now);
      osc.frequency.exponentialRampToValueAtTime(100, now + 0.1);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
      osc.start(now);
      osc.stop(now + 0.1);
    } else if (type === 'ping') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1200, now);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
      osc.start(now);
      osc.stop(now + 0.3);
    } else if (type === 'hum') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(150, now);
      gain.gain.setValueAtTime(0.02, now);
      gain.gain.linearRampToValueAtTime(0, now + 0.5);
      osc.start(now);
      osc.stop(now + 0.5);
    } else if (type === 'error') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.linearRampToValueAtTime(50, now + 0.2);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.linearRampToValueAtTime(0, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.2);
    }
  } catch (e) {
    // Audio context failed
  }
};
import { LANGUAGES } from './constants/languages';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format } from 'date-fns';
import Markdown from 'react-markdown';
import { getFirebase } from './lib/firebase';
import { onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signOut, User as FirebaseUser } from 'firebase/auth';
import { 
  collection, 
  query, 
  orderBy, 
  onSnapshot, 
  addDoc, 
  serverTimestamp, 
  where,
  limit,
  doc,
  setDoc,
  getDoc
} from 'firebase/firestore';
import type { User, Post, Forum, SystemLog, AIStatus, UserRole } from './types';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Components ---

const SidebarItem = ({ icon: Icon, label, active, onClick }: { icon: any, label: string, active?: boolean, onClick?: () => void }) => (
  <button 
    onClick={onClick}
    className={cn(
      "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-300 group",
      active 
        ? "bg-white/10 text-white" 
        : "text-zinc-500 hover:bg-white/5 hover:text-zinc-300"
    )}
  >
    <Icon className={cn("w-5 h-5", active ? "text-gold-premium" : "group-hover:scale-110 transition-transform")} />
    <span className="font-medium text-sm">{label}</span>
    {active && <motion.div layoutId="active-pill" className="ml-auto w-1.5 h-1.5 rounded-full bg-gold-premium" />}
  </button>
);

const PremiumBadge = ({ role }: { role: UserRole }) => (
  <div className={cn(
    "flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider",
    role === 'owner' ? "bg-red-500/20 text-red-400 border border-red-500/30" :
    role === 'professor' ? "bg-purple-500/20 text-purple-400 border border-purple-500/30" :
    "bg-gold-premium/20 text-gold-premium border border-gold-premium/30"
  )}>
    <Crown className="w-3 h-3" />
    {role}
  </div>
);

// --- Main App ---

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'feed' | 'forums' | 'ai' | 'profile'>('feed');
  
  const handleTabChange = (tab: 'feed' | 'forums' | 'ai' | 'profile') => {
    playInterfaceSound('tap');
    setActiveTab(tab);
  };
  const [posts, setPosts] = useState<Post[]>([]);
  const [selectedLanguage, setSelectedLanguage] = useState(LANGUAGES[0]);
  const [isTranslating, setIsTranslating] = useState<string | null>(null);
  const [translatedPosts, setTranslatedPosts] = useState<Record<string, string>>({});
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [langSearch, setLangSearch] = useState('');
  const [systemLogs, setSystemLogs] = useState<SystemLog[]>([]);
  const [isFirebaseReady, setIsFirebaseReady] = useState(false);
  const [showPostModal, setShowPostModal] = useState(false);
  const [showCallModal, setShowCallModal] = useState(false);
  const [callTarget, setCallTarget] = useState<string | null>(null);

  // AI Interaction State
  const [academicQuery, setAcademicQuery] = useState('');
  const [academicResponse, setAcademicResponse] = useState<string | null>(null);
  const [isAISending, setIsAISending] = useState(false);

  const fetchFirebase = async () => {
    try {
      const { auth, db } = await getFirebase();
      setIsFirebaseReady(true);
      
      onAuthStateChanged(auth, async (fbUser) => {
        if (fbUser) {
          try {
            const userDoc = await getDoc(doc(db, 'users', fbUser.uid));
            if (userDoc.exists()) {
              setUser(userDoc.data() as User);
            } else {
              // New user initialization
              const newUser: User = {
                uid: fbUser.uid,
                email: fbUser.email || '',
                name: fbUser.displayName || 'Anonymous Scholar',
                role: fbUser.email === 'dhirajsarma378@gmail.com' ? 'owner' : 'topper',
                isVerified: fbUser.emailVerified || fbUser.email === 'dhirajsarma378@gmail.com',
                isPremium: fbUser.email === 'dhirajsarma378@gmail.com',
                avatarUrl: fbUser.photoURL || undefined,
                disciplines: ['Computer Science']
              };
              await setDoc(doc(db, 'users', fbUser.uid), newUser);
              setUser(newUser);
            }
          } catch (err: any) {
            console.error("User doc fetch error:", err);
            if (err.code === 'unavailable') {
              setError("Security protocol: Synchronizing offline state...");
            } else {
              setError("Neural Link Interrupted: " + err.message);
            }
          }
        } else {
          setUser(null);
        }
        setLoading(false);
      });
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to initialize secure connection.");
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFirebase();
  }, []);

  // Listen for posts
  useEffect(() => {
    let unsubscribe = () => {};
    const init = async () => {
      if (!isFirebaseReady) return;
      const { db } = await getFirebase();
      const q = query(collection(db, 'posts'), orderBy('timestamp', 'desc'), limit(50));
      unsubscribe = onSnapshot(q, (snapshot) => {
        setPosts(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Post)));
      }, (err) => {
        console.error("Posts listener error:", err);
      });
    };
    init();
    return () => unsubscribe();
  }, [isFirebaseReady]);

  // Listen for system logs (Owner only)
  useEffect(() => {
    let unsubscribe = () => {};
    const init = async () => {
      if (!isFirebaseReady || user?.role !== 'owner') {
        setSystemLogs([]);
        return;
      }
      const { db } = await getFirebase();
      const logQ = query(collection(db, 'system_logs'), orderBy('timestamp', 'desc'), limit(15));
      unsubscribe = onSnapshot(logQ, (snapshot) => {
        setSystemLogs(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as SystemLog)));
      }, (err) => {
        console.warn("Logs listener restricted:", err.message);
      });
    };
    init();
    return () => unsubscribe();
  }, [isFirebaseReady, user?.role]);

  const handleLogin = async () => {
    const { auth } = await getFirebase();
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  };

  const handleLogout = async () => {
    const { auth } = await getFirebase();
    await signOut(auth);
  };

  const handlePost = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!user) return;
    try {
      const { db } = await getFirebase();
      const formData = new FormData(form);
      const title = formData.get('title') as string;
      const content = formData.get('content') as string;
      const type = formData.get('type') as any;

      // Call Sentinel AI for moderation
      const modRes = await fetch('/api/ai/sentinel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: `${title} ${content}` })
      });
      const modData = await modRes.json();

      if (modData.status === 'BLOCKED') {
        alert(`Content Blocked by Sentinel AI: ${modData.reason}`);
        await addDoc(collection(db, 'system_logs'), {
          source: 'SENTINEL',
          level: 'CRITICAL',
          message: `Blocked post attempt by ${user.name}: ${modData.reason}`,
          timestamp: serverTimestamp(),
          actionTaken: 'STRIKE & BLOCK'
        });
        return;
      }

      await addDoc(collection(db, 'posts'), {
        authorId: user.uid,
        authorName: user.name,
        title,
        content,
        type,
        disciplines: user.disciplines || [],
        timestamp: serverTimestamp(),
        isFlagged: modData.status === 'WARNING'
      });

      setShowPostModal(false);
    } catch (err: any) {
      console.error("Post error:", err);
      alert(`System Error: ${err.message || "Failed to publish research."}`);
    }
  };

  const askAcademicAI = async () => {
    if (!academicQuery) return;
    setIsAISending(true);
    setAcademicResponse(null);
    try {
      const res = await fetch('/api/ai/academic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: academicQuery, context: { user, language: selectedLanguage.name } })
      });
      if (!res.ok) throw new Error("Academic node offline");
      const data = await res.json();
      setAcademicResponse(data.text);
    } catch (e: any) {
      console.error(e);
      setAcademicResponse(`> **AI CORE ERROR**\n> ${e.message}\n> *The Academic Sage is currently processing high-level protocols. Please try again in another cycle.*`);
    } finally {
      setIsAISending(false);
    }
  };

  const translatePost = async (post: Post) => {
    if (translatedPosts[post.id]) {
      const newTranslations = { ...translatedPosts };
      delete newTranslations[post.id];
      setTranslatedPosts(newTranslations);
      return;
    }

    setIsTranslating(post.id);
    playInterfaceSound('hum');
    try {
      const res = await fetch('/api/ai/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          content: `${post.title}\n\n${post.content}`, 
          targetLanguage: selectedLanguage.name 
        })
      });
      if (!res.ok) throw new Error("Translation node offline");
      const data = await res.json();
      setTranslatedPosts(prev => ({ ...prev, [post.id]: data.text }));
    } catch (e: any) {
      console.error(e);
      alert("Neural Translation Failed: " + e.message);
    } finally {
      setIsTranslating(null);
    }
  };

  if (loading) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-[#030303] tech-grid">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
          className="w-12 h-12 border-t-2 border-gold-premium rounded-full"
        />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-bg-deep tech-grid p-4 overflow-hidden">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full glass-card border-white/10 p-12 text-center"
        >
          <div className="flex justify-center mb-6">
            <div className="p-4 bg-gold-premium/10 rounded-2xl relative">
              <BookOpen className="w-12 h-12 text-gold-premium" />
              <Sparkles className="absolute -top-1 -right-1 w-5 h-5 text-gold-premium/50 animate-pulse" />
            </div>
          </div>
          <h1 className="text-4xl font-serif font-bold text-white mb-4 italic">Neural <span className="text-gold-premium">Symposium</span></h1>
          <p className="text-zinc-400 mb-8 font-light tracking-wide text-sm leading-relaxed">
            A secure collective for pure academic dissemination. 
            Verified neural links only.
          </p>
          {error && (
            <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-center gap-3 text-xs text-red-400 text-left">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <div>
                <p className="font-bold">Protocol Error</p>
                <p>{error}</p>
                <button onClick={() => { playInterfaceSound('hum'); setError(null); setLoading(true); fetchFirebase(); }} className="mt-2 underline font-bold uppercase hover:text-white">Reconnect</button>
              </div>
            </div>
          )}
          <button 
            onClick={() => { playInterfaceSound('ping'); handleLogin(); }}
            className="w-full bg-gold-premium text-black font-bold py-4 rounded-xl flex items-center justify-center gap-3 hover:bg-gold-muted transition-all transform hover:scale-[1.02] active:scale-[0.98] shadow-[0_0_20px_rgba(212,175,55,0.2)]"
          >
            <Zap className="w-5 h-5" />
            ESTABLISH NEURAL LINK
          </button>
          <div className="mt-8 flex items-center justify-center gap-4">
            <div className="flex -space-x-3">
              {[1,2,3,4].map(i => (
                <div key={i} className="w-8 h-8 rounded-full border-2 border-bg-deep bg-zinc-800" />
              ))}
            </div>
            <span className="text-[10px] text-zinc-500 font-mono tracking-widest uppercase">Verified Protocols Active</span>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen w-full bg-bg-deep text-zinc-300 font-sans overflow-hidden">
      {/* Top Navigation Bar */}
      <header className="h-16 border-b border-white/10 flex items-center justify-between px-6 bg-surface-dark shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 premium-gradient rounded-lg flex items-center justify-center font-bold text-black shadow-lg">NS</div>
          <h1 className="text-xl font-serif font-bold tracking-tight text-gold-premium italic">NEURAL<span className="text-white">SYMPOSIUM</span></h1>
        </div>
        
        <nav className="hidden lg:flex gap-8 text-[11px] uppercase tracking-widest font-bold">
          <button onClick={() => handleTabChange('feed')} className={cn("transition-colors", activeTab === 'feed' ? "text-gold-premium border-b border-gold-premium pb-1" : "hover:text-white")}>Manuscripts</button>
          <button onClick={() => handleTabChange('forums')} className={cn("transition-colors", activeTab === 'forums' ? "text-gold-premium border-b border-gold-premium pb-1" : "hover:text-white")}>Symposia</button>
          <button onClick={() => handleTabChange('ai')} className={cn("transition-colors", activeTab === 'ai' ? "text-gold-premium border-b border-gold-premium pb-1" : "hover:text-white")}>Sentient Oracle</button>
          <button onClick={() => handleTabChange('profile')} className={cn("transition-colors", activeTab === 'profile' ? "text-gold-premium border-b border-gold-premium pb-1" : "hover:text-white")}>Consortium</button>
        </nav>

        <div className="flex items-center gap-4">
          <button 
            onClick={() => { playInterfaceSound('hum'); setShowLanguageModal(true); }}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 hover:border-gold-premium/30 transition-all group"
          >
            <Compass className="w-3.5 h-3.5 text-gold-premium group-hover:rotate-180 transition-transform duration-500" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 group-hover:text-white">{selectedLanguage.code}</span>
          </button>
          <div className="flex flex-col items-end mr-2">
            <span className="text-[10px] font-bold text-gold-premium uppercase tracking-[0.1em]">{user.role} ACCESS</span>
            <span className="text-[9px] text-zinc-500 font-mono">ID: {user.uid.slice(0, 8).toUpperCase()}</span>
          </div>
          <div className="w-10 h-10 rounded-full border-2 border-gold-premium p-0.5 group relative cursor-pointer" onClick={() => setActiveTab('profile')}>
            <div className="w-full h-full bg-zinc-800 rounded-full flex items-center justify-center overflow-hidden">
              {user.avatarUrl ? <img src={user.avatarUrl} alt="Me" className="w-full h-full object-cover" /> : <Settings className="w-4 h-4" />}
            </div>
          </div>
          <button onClick={handleLogout} className="p-2 text-zinc-500 hover:text-red-400 transition-colors">
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden">
        {/* Left Sidebar: Disciplines & Quick Access */}
        <aside className="hidden md:flex w-64 border-r border-white/5 bg-aside-dark p-6 flex-col gap-8 overflow-y-auto custom-scrollbar">
          <div>
            <h3 className="text-[10px] uppercase tracking-[0.2em] text-zinc-500 mb-6 font-bold">Laboratories</h3>
            <ul className="space-y-4">
              {[
                { name: 'Quantum Physics', color: 'bg-blue-500' },
                { name: 'Molecular Bio', color: 'bg-emerald-500' },
                { name: 'Neural Arch', color: 'bg-purple-500' },
                { name: 'Applied Ethics', color: 'bg-amber-500' },
                { name: 'Macro Economics', color: 'bg-rose-500' }
              ].map(d => (
                <li key={d.name} onClick={() => playInterfaceSound('tap')} className="flex items-center gap-3 text-sm font-medium hover:text-white cursor-pointer group transition-colors">
                  <span className={cn("w-1.5 h-1.5 rounded-full group-hover:scale-150 transition-transform", d.color)}></span>
                  {d.name}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-[10px] uppercase tracking-[0.2em] text-zinc-500 mb-6 font-bold">Symposium Calls</h3>
            <button 
              onClick={() => { setCallTarget("Global High-Topper Council"); setShowCallModal(true); }}
              className="w-full flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/5 hover:border-gold-premium/30 hover:bg-white/10 transition-all text-xs group"
            >
              <Smartphone className="w-4 h-4 text-gold-premium group-hover:animate-pulse" />
              <span>Direct Link Call</span>
            </button>
          </div>

          <div className="mt-auto">
            <div className="bg-white/5 p-4 rounded-xl border border-white/10">
              <p className="text-[9px] text-zinc-500 mb-3 tracking-widest font-mono uppercase">Global Scholars Live</p>
              <div className="flex items-center justify-between">
                <div className="flex -space-x-2">
                  {[1, 2, 3].map(i => (
                    <div key={i} className="w-7 h-7 rounded-full bg-zinc-800 border-2 border-aside-dark"></div>
                  ))}
                  <div className="w-7 h-7 rounded-full bg-zinc-700 border-2 border-aside-dark flex items-center justify-center text-[9px] font-bold">+128</div>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span className="text-[10px] text-emerald-500 font-mono">ACTIVE</span>
                </div>
              </div>
            </div>
          </div>
        </aside>

        {/* Middle Content: Main Activity */}
        <section className="flex-1 bg-black p-8 overflow-y-auto no-scrollbar flex flex-col gap-8 tech-grid">
          <div className="max-w-4xl mx-auto w-full space-y-8">
            <div className="flex justify-between items-center shrink-0">
              <h2 className="text-3xl font-serif italic text-white tracking-tight">
                {activeTab === 'feed' ? 'Scholarly Manuscripts' : 
                 activeTab === 'forums' ? 'Global Symposia' : 
                 activeTab === 'ai' ? 'Sentient Oracle' : 'Private Consortium'}
              </h2>
              <div className="flex gap-3">
                <button 
                  onClick={() => { playInterfaceSound('ping'); setShowPostModal(true); }}
                  className="px-6 py-2.5 bg-gold-premium text-black text-[11px] font-bold rounded-full uppercase tracking-wider hover:shadow-[0_0_20px_rgba(212,175,55,0.4)] transition-all transform active:scale-95"
                >
                  Disseminate
                </button>
              </div>
            </div>

            {activeTab === 'feed' && (
              <div className="space-y-8 pb-10">
                {posts.length === 0 && (
                  <div className="p-12 text-center border-2 border-dashed border-white/5 rounded-3xl">
                    <p className="text-zinc-600 italic">No publications detected in current node.</p>
                  </div>
                )}
                {posts.map(post => (
                  <motion.article 
                    layout
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    key={post.id} 
                    className="bg-[#0d0d0d] rounded-2xl border border-white/10 p-8 shadow-2xl relative overflow-hidden group hover:border-gold-premium/30 transition-all"
                  >
                     <div className="absolute top-0 right-0 p-6 flex gap-3">
                      {post.isFlagged && (
                        <span className="px-2 py-1 bg-red-500/10 text-red-500 text-[9px] font-bold rounded border border-red-500/20 uppercase tracking-tighter">Flagged</span>
                      )}
                      <span className="px-2 py-1 bg-blue-500/10 text-blue-400 text-[9px] font-bold rounded border border-blue-500/20 uppercase tracking-widest">Verified Paper</span>
                    </div>

                    <div className="flex items-center gap-4 mb-6">
                      <div className="w-12 h-12 rounded-full premium-gradient flex items-center justify-center text-black font-bold text-xl shadow-inner">
                        {post.authorName[0]}
                      </div>
                      <div>
                        <h4 className="text-white font-bold tracking-tight">{post.authorName}</h4>
                        <p className="text-[10px] text-zinc-500 font-mono uppercase tracking-[0.1em]">
                          {post.timestamp ? format(post.timestamp.toDate(), 'MMM d, yyyy HH:mm') : 'Syncing...'}
                        </p>
                      </div>
                    </div>

                    <h3 className="text-2xl font-serif text-zinc-100 mb-4 leading-tight tracking-tight group-hover:text-gold-premium transition-colors">
                      {translatedPosts[post.id] ? translatedPosts[post.id].split('\n\n')[0] : post.title}
                    </h3>

                    <div className="text-sm text-zinc-400 leading-relaxed font-light mb-8 line-clamp-3">
                      <Markdown>{translatedPosts[post.id] ? translatedPosts[post.id].split('\n\n').slice(1).join('\n\n') : post.content}</Markdown>
                    </div>

                    <div className="flex items-center justify-between pt-6 border-t border-white/5">
                      <div className="flex gap-6 text-[10px] text-zinc-500 font-mono font-bold uppercase tracking-widest">
                        <motion.button 
                          whileHover={{ scale: 1.05, color: '#FFFFFF' }}
                          whileTap={{ scale: 0.95 }}
                          onClick={() => playInterfaceSound('ping')}
                          className="flex items-center gap-2 cursor-pointer transition-colors"
                        >
                          <Activity className="w-3.5 h-3.5 text-gold-premium shadow-[0_0_10px_rgba(212,175,55,0.4)]" /> 
                          Cite 1.2k
                        </motion.button>
                        <motion.button 
                          whileHover={{ scale: 1.05, color: '#FFFFFF' }}
                          whileTap={{ scale: 0.95 }}
                          onClick={() => playInterfaceSound('tap')}
                          className="flex items-center gap-2 cursor-pointer transition-colors"
                        >
                          <MessageSquare className="w-3.5 h-3.5" /> 
                          Discuss 84
                        </motion.button>
                        <motion.button 
                          whileHover={{ scale: 1.05, color: '#FFFFFF' }}
                          whileTap={{ scale: 0.95 }}
                          onClick={() => translatePost(post)}
                          disabled={isTranslating === post.id}
                          className="flex items-center gap-2 cursor-pointer transition-colors text-gold-premium"
                        >
                          {isTranslating === post.id ? (
                            <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1 }}><Cpu className="w-3.5 h-3.5" /></motion.div>
                          ) : (
                            <Compass className="w-3.5 h-3.5" />
                          )}
                          {translatedPosts[post.id] ? 'Revert' : `Neural Trans (${selectedLanguage.code})`}
                        </motion.button>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => playInterfaceSound('tap')} className="p-2 rounded-lg bg-white/5 hover:bg-gold-premium/20 transition-colors text-zinc-400 hover:text-gold-premium border border-transparent hover:border-gold-premium/30">
                          <Plus className="w-4 h-4" />
                        </button>
                        <button onClick={() => playInterfaceSound('ping')} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 transition-colors text-[10px] font-bold uppercase tracking-widest text-zinc-400 hover:text-white border border-white/5">
                          Read Full <ChevronRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </motion.article>
                ))}
              </div>
            )}

            {activeTab === 'ai' && (
              <div className="grid gap-8 pb-10">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <StatusCard name="ASAGE" icon={Sparkles} status="Optimized" desc="Humanistic Synthesis" color="text-gold-premium" />
                  <StatusCard name="SENTINEL" icon={ShieldCheck} status="Patrolling" desc="0 Strikes Logged" color="text-emerald-400" />
                  <StatusCard name="CORE-META" icon={Activity} status="Operational" desc="Heals AI Anomalies" color="text-blue-400" />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  <div className="bg-[#0d0d0d] rounded-2xl border border-white/10 p-8 flex flex-col h-full relative overflow-hidden group">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-gold-premium/5 rounded-full -translate-x-12 -translate-y-12 blur-3xl opacity-50"></div>
                    <div className="flex items-center gap-3 mb-8 relative">
                      <div className="p-3 bg-gold-premium/10 rounded-xl">
                        <Sparkles className="w-6 h-6 text-gold-premium" />
                      </div>
                      <h3 className="text-xl font-serif font-bold text-white tracking-widest uppercase">The Academic Sage</h3>
                    </div>

                    <div className="flex-1 mb-8 overflow-y-auto custom-scrollbar pr-4">
                      <div className="space-y-4">
                         <div className="bg-white/[0.03] border border-white/5 rounded-2xl p-6 text-sm font-light leading-relaxed min-h-[160px]">
                           {academicResponse ? (
                             <div className="prose prose-invert prose-emerald max-w-none">
                               <Markdown>{academicResponse}</Markdown>
                             </div>
                           ) : (
                             <p className="text-zinc-600 italic">Access the Sentient Oracle. Query the collective intelligence for multi-disciplinary synthesis...</p>
                           )}
                         </div>
                      </div>
                    </div>

                    <div className="relative group">
                      <input 
                        value={academicQuery}
                        onChange={e => setAcademicQuery(e.target.value)}
                        placeholder="Inquire the scholarly collective..."
                        className="w-full bg-black border border-white/10 rounded-xl px-5 py-4 text-sm focus:outline-none focus:border-gold-premium transition-all pr-16"
                      />
                      <button 
                        onClick={() => { playInterfaceSound('ping'); askAcademicAI(); }}
                        disabled={isAISending}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-2.5 bg-gold-premium text-black rounded-lg hover:scale-110 active:scale-95 transition-all disabled:opacity-50"
                      >
                        {isAISending ? <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1 }}><Cpu className="w-5 h-5" /></motion.div> : <Send className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>

                  <div className="bg-[#0d0d0d] rounded-2xl border border-white/10 p-8 flex flex-col h-full">
                     <div className="flex items-center justify-between mb-8">
                       <div className="flex items-center gap-3">
                         <div className="p-3 bg-zinc-950/50 rounded-xl border border-white/5">
                           <AlertCircle className="w-6 h-6 text-zinc-500" />
                         </div>
                         <h3 className="text-xl font-serif font-bold text-white tracking-widest uppercase">Encryption Logs</h3>
                       </div>
                       <button 
                         onClick={async () => {
                           const res = await fetch('/api/ai/supervisor', {
                             method: 'POST',
                             headers: { 'Content-Type': 'application/json' },
                             body: JSON.stringify({ logs: systemLogs })
                           });
                           const data = await res.json();
                           alert("SUPERVISOR ACTION:\n" + data.action);
                         }}
                         className="text-[10px] font-mono text-gold-premium bg-gold-premium/10 px-2 py-1 rounded border border-gold-premium/20 hover:bg-gold-premium/20 transition-colors"
                       >
                         REPAIR CORE
                       </button>
                     </div>
                     
                     <div className="flex-1 space-y-4 overflow-y-auto max-h-[340px] pr-2 custom-scrollbar">
                        {systemLogs.map(log => (
                          <div key={log.id} className="p-4 rounded-xl border border-white/5 bg-black/40 font-mono text-[11px] hover:bg-black/60 transition-colors">
                             <div className="flex items-center justify-between mb-2">
                               <span className={cn("px-1.5 py-0.5 rounded text-[9px] font-black tracking-widest", log.level === 'CRITICAL' ? 'bg-red-500/20 text-red-400' : 'bg-blue-500/20 text-blue-400')}>
                                 SYSTEM.{log.source}
                               </span>
                               <span className="text-zinc-600">{log.timestamp ? format(log.timestamp.toDate(), 'HH:mm:ss.ms') : 'REALTIME'}</span>
                             </div>
                             <p className="text-zinc-400 mb-2 leading-snug">{log.message}</p>
                             {log.actionTaken && (
                               <div className="flex items-center gap-2 text-gold-premium border-t border-white/5 pt-2 mt-2 opacity-80 italic">
                                 <ChevronRight className="w-3 h-3" />
                                 {log.actionTaken}
                               </div>
                             )}
                          </div>
                        ))}
                        {systemLogs.length === 0 && <p className="text-center py-20 text-zinc-700 italic text-sm">Monitoring system pulse...</p>}
                     </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Right Sidebar: Security & Context */}
        <aside className="hidden xl:flex w-[280px] bg-surface-dark border-l border-white/10 p-6 flex-col gap-8 shrink-0 overflow-y-auto custom-scrollbar">
           <div>
              <h3 className="text-[10px] uppercase tracking-widest text-gold-premium mb-6 font-black">System Protocol</h3>
              <div className="space-y-4 text-xs">
                <div className="p-4 rounded-xl bg-black/40 border border-white/5 relative overflow-hidden group">
                  <div className="absolute bottom-0 left-0 h-1 bg-gold-premium w-0 group-hover:w-full transition-all duration-[3000ms] linear"></div>
                  <div className="flex justify-between items-center mb-3">
                     <span className="font-bold text-white uppercase tracking-tighter">Neural Integrity</span>
                     <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  </div>
                  <p className="text-[10px] text-zinc-500 italic">Scanning papers for deep-level cognitive originality...</p>
                </div>

                <div className="p-4 rounded-xl bg-gold-premium/5 border border-gold-premium/20">
                  <div className="flex justify-between items-center mb-3">
                     <span className="font-bold text-gold-premium uppercase tracking-tighter flex items-center gap-2">
                       <ShieldCheck className="w-3.5 h-3.5" />
                       Aegis Firewall
                     </span>
                     <span className="text-[9px] font-mono text-gold-premium/60">LAYER-5</span>
                  </div>
                  <div className="flex gap-1.5 h-1">
                    {[1,2,3,4,5].map(i => <div key={i} className="flex-1 bg-gold-premium rounded-full"></div>)}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-blue-500/5 border border-blue-500/20">
                   <div className="flex justify-between items-center mb-3">
                      <span className="font-bold text-blue-400 uppercase tracking-tighter">Supervisor AI</span>
                      <span className="text-[9px] font-mono text-blue-500">OPTIMAL</span>
                   </div>
                   <p className="text-[10px] text-blue-400/60 font-mono tracking-tight">Active repairs in background: 0</p>
                </div>
              </div>
           </div>

           <div className="mt-auto">
             <div className="p-6 rounded-2xl bg-gradient-to-tr from-zinc-900 to-[#1a1a1a] border border-white/10 text-center relative overflow-hidden group">
                <div className="absolute inset-0 bg-gold-premium opacity-0 group-hover:opacity-[0.03] transition-opacity"></div>
                <p className="text-xs text-zinc-500 mb-4 italic font-serif leading-relaxed">"Science is the pursuit of truth through the consensus of elite minds."</p>
                <div className="h-px w-16 bg-gold-premium mx-auto mb-4"></div>
                <p className="text-[9px] text-gold-premium font-black tracking-[0.2em] uppercase">Global Protocol Access</p>
             </div>
           </div>
        </aside>
      </main>

      {/* Bottom Status Bar */}
      <footer className="h-8 border-t border-white/5 bg-bg-deep hidden md:flex items-center justify-between px-6 text-[10px] font-mono text-zinc-600 shrink-0 select-none">
        <div className="flex gap-6 items-center">
           <div className="flex items-center gap-2">
             <span className="w-1.5 h-1.5 rounded-full bg-emerald-900"></span>
             <span>NODE: GENEVA-PREMIUM-01</span>
           </div>
           <span className="opacity-40">ENCRYPTION: QUANTUM-RSA-8192</span>
        </div>
        <div className="flex gap-6 items-center">
           <span>UPTIME: 3,421.9 HOURS</span>
           <div className="flex items-center gap-2 text-gold-premium font-bold">
             <Crown className="w-3 h-3" />
             OWNER PRIVILEGES ACTIVE
           </div>
        </div>
      </footer>

      {/* Mobile Navigation Footer */}
      <nav className="md:hidden h-16 border-t border-white/10 bg-[#060606]/90 backdrop-blur-xl flex items-center justify-around px-4 shrink-0 transition-all z-50">
        {[
          { id: 'feed', icon: FileText, label: 'Docs' },
          { id: 'forums', icon: Compass, label: 'Talks' },
          { id: 'ai', icon: Brain, label: 'Oracle' },
          { id: 'language', icon: Compass, label: 'Lang', action: () => { playInterfaceSound('hum'); setShowLanguageModal(true); } }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => tab.action ? tab.action() : handleTabChange(tab.id as any)}
            className={cn(
              "flex flex-col items-center gap-1 transition-all",
              activeTab === tab.id ? "text-gold-premium" : "text-zinc-500"
            )}
          >
            <tab.icon className={cn("w-5 h-5", activeTab === tab.id && "scale-110", tab.id === 'language' && "rotate-45")} />
            <span className="text-[9px] font-bold uppercase tracking-tighter">{tab.label}</span>
          </button>
        ))}
        <button 
          onClick={() => { playInterfaceSound('ping'); setShowPostModal(true); }}
          className="w-10 h-10 rounded-full premium-gradient flex items-center justify-center text-black shadow-lg"
        >
          <Plus className="w-5 h-5" />
        </button>
      </nav>

      {/* Language Modal */}
      <AnimatePresence>
        {showLanguageModal && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowLanguageModal(false)}
              className="absolute inset-0 bg-[#030303]/90 backdrop-blur-xl" 
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative max-w-2xl w-full h-[80vh] flex flex-col bg-[#0d0d0d] border border-gold-premium/20 rounded-3xl overflow-hidden"
            >
              <div className="p-8 border-b border-white/10">
                <h2 className="text-2xl font-serif font-bold text-white mb-6 italic">Neural Linguistic Module</h2>
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                  <input 
                    autoFocus
                    value={langSearch}
                    onChange={e => setLangSearch(e.target.value)}
                    placeholder="Search for a linguistic protocol (e.g. Hindi, German, Japanese)..."
                    className="w-full bg-black border border-white/10 rounded-xl pl-12 pr-4 py-3 text-sm focus:outline-none focus:border-gold-premium transition-all"
                  />
                </div>
              </div>
              
              <div className="flex-1 overflow-y-auto p-4 custom-scrollbar lg:grid lg:grid-cols-2 lg:gap-2">
                {LANGUAGES.filter(l => 
                  l.name.toLowerCase().includes(langSearch.toLowerCase()) || 
                  l.native.toLowerCase().includes(langSearch.toLowerCase()) ||
                  l.code.toLowerCase().includes(langSearch.toLowerCase())
                ).map(lang => (
                  <button
                    key={lang.code}
                    onClick={() => {
                      setSelectedLanguage(lang);
                      setShowLanguageModal(false);
                      playInterfaceSound('ping');
                    }}
                    className={cn(
                      "w-full flex items-center justify-between p-4 rounded-xl border transition-all text-left mb-2 lg:mb-0",
                      selectedLanguage.code === lang.code 
                        ? "bg-gold-premium text-black border-gold-premium" 
                        : "bg-white/5 border-white/5 hover:bg-white/10 hover:border-white/10 text-zinc-300"
                    )}
                  >
                    <div>
                      <div className="font-bold">{lang.name}</div>
                      <div className={cn("text-[10px] font-mono", selectedLanguage.code === lang.code ? "text-black/60" : "text-zinc-500")}>
                        {lang.native} • {lang.code.toUpperCase()}
                      </div>
                    </div>
                    {selectedLanguage.code === lang.code && <Verified className="w-5 h-5" />}
                  </button>
                ))}
              </div>
              
              <div className="p-6 bg-zinc-950/50 border-t border-white/10 flex items-center justify-between">
                <p className="text-[10px] text-zinc-500 font-mono tracking-widest uppercase">Select targeted neural mapping</p>
                <button onClick={() => setShowLanguageModal(false)} className="px-6 py-2 rounded-lg bg-zinc-800 text-white text-xs font-bold uppercase transition-colors hover:bg-zinc-700">Close</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Call Modal */}
      <AnimatePresence>
        {showCallModal && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-[#030303]/90 backdrop-blur-xl" 
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 50 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 50 }}
              className="relative max-w-lg w-full bg-[#0d0d0d] border border-gold-premium/30 rounded-3xl p-12 text-center overflow-hidden"
            >
              <div className="absolute top-0 inset-x-0 h-1 bg-gold-premium animate-pulse"></div>
              <div className="mb-10 relative">
                <div className="w-32 h-32 rounded-full premium-gradient mx-auto flex items-center justify-center shadow-[0_0_50px_rgba(212,175,55,0.2)]">
                  <Smartphone className="w-16 h-16 text-black animate-bounce" />
                </div>
                <motion.div 
                  animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.6, 0.3] }}
                  transition={{ repeat: Infinity, duration: 2 }}
                  className="absolute inset-0 border-4 border-gold-premium/20 rounded-full"
                />
              </div>
              
              <h2 className="text-2xl font-serif font-bold text-white mb-2">Neural Interface Active</h2>
              <p className="text-gold-premium font-mono text-sm tracking-widest mb-8">SECURE CHANNEL TO: {callTarget}</p>
              
              <div className="grid grid-cols-2 gap-4 mb-10">
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
                   <div className="text-[10px] text-zinc-500 font-mono mb-1 uppercase">Voice Sync</div>
                   <div className="text-emerald-500 font-bold">OPTIMAL</div>
                </div>
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
                   <div className="text-[10px] text-zinc-500 font-mono mb-1 uppercase">Video Latency</div>
                   <div className="text-emerald-500 font-bold">0.02ms</div>
                </div>
              </div>

              <div className="flex justify-center gap-6">
                <button onClick={() => setShowCallModal(false)} className="w-16 h-16 rounded-full bg-red-500/20 border border-red-500/30 flex items-center justify-center text-red-500 hover:bg-red-500 hover:text-white transition-all transform hover:scale-110 active:scale-95">
                  <LogOut className="w-6 h-6 rotate-180" />
                </button>
                <div className="w-16 h-16 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-500">
                  <Users className="w-6 h-6" />
                </div>
                <div className="w-16 h-16 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-500">
                  <Settings className="w-6 h-6" />
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Post Modal */}
      <AnimatePresence>
        {showPostModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowPostModal(false)}
              className="absolute inset-0 bg-[#030303]/80 backdrop-blur-md" 
            />
            <motion.form 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              onSubmit={handlePost}
              className="relative max-w-2xl w-full glass-card p-10 space-y-6"
            >
              <h2 className="text-3xl font-serif font-bold text-white italic">Disseminate Research</h2>
              <div className="space-y-4">
                <div>
                  <label className="text-xs text-zinc-500 uppercase font-mono mb-2 block tracking-widest">Manuscript Title</label>
                  <input name="title" required placeholder="Theoretical Analysis of AI Self-Correction..." className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-gold-premium transition-all" />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-zinc-500 uppercase font-mono mb-2 block tracking-widest">Discipline</label>
                    <select name="type" className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-gold-premium outline-none">
                      <option value="article">Formal Dissertation</option>
                      <option value="paper">Empirical Study</option>
                      <option value="question">Conceptual Inquiry</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-zinc-500 uppercase font-mono mb-2 block tracking-widest">Protocol</label>
                    <div className="w-full bg-white/10 border border-gold-premium/30 rounded-xl px-4 py-3 text-gold-premium flex items-center gap-2">
                       <Crown className="w-4 h-4" />
                       Verified Scholars Only
                    </div>
                  </div>
                </div>
                <div>
                  <label className="text-xs text-zinc-500 uppercase font-mono mb-2 block tracking-widest">Methodology & Abstract</label>
                  <textarea name="content" required placeholder="Detailed methodology and results..." rows={6} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-gold-premium transition-all resize-none" />
                </div>
              </div>
              <div className="flex gap-4 pt-4">
                <button type="button" onClick={() => { playInterfaceSound('tap'); setShowPostModal(false); }} className="flex-1 px-8 py-3 rounded-xl border border-white/10 font-bold hover:bg-white/5 transition-colors text-sm">Cancel</button>
                <button type="submit" onClick={() => playInterfaceSound('ping')} className="flex-1 px-8 py-3 rounded-xl bg-gold-premium text-black font-bold hover:shadow-[0_0_30px_rgba(212,175,55,0.3)] transition-all text-sm uppercase tracking-widest">Initiate Dissemination</button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function StatusCard({ name, icon: Icon, status, desc, color }: any) {
  return (
    <div className="glass-card p-6 premium-border flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="p-3 bg-white/5 rounded-xl">
          <Icon className={cn("w-6 h-6", color)} />
        </div>
        <div className={cn("text-[10px] font-mono uppercase px-2 py-1 rounded bg-white/5", color)}>
          {status}
        </div>
      </div>
      <div>
        <h4 className="text-white font-bold mb-1 font-mono tracking-tight">{name} AI</h4>
        <p className="text-xs text-zinc-500">{desc}</p>
      </div>
    </div>
  );
}

