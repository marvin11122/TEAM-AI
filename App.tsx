import React, { useState, useCallback, useEffect } from 'react';
import Chat from './components/Chat';
import Editor from './components/Editor';
import Preview from './components/Preview';
import SettingsModal from './components/SettingsModal';
import { generateProjectCode, AGENTS } from './services/geminiService';
import { Message, MessageRole, File, Settings, DEFAULT_SETTINGS } from './types';
import { Code, Play, Layout, FileCode, Layers, Wand2, Users } from 'lucide-react';

const App: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      role: MessageRole.ASSISTANT,
      text: "VibeCode Gamma Online. Ready to architect your vision.",
      timestamp: Date.now()
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [activeFileId, setActiveFileId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'editor' | 'preview' | 'split'>('split');
  
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [activeAgentId, setActiveAgentId] = useState<string>('architect');

  useEffect(() => {
    const saved = localStorage.getItem('vibecode_settings');
    if (saved) {
      try {
        setSettings(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to load settings", e);
      }
    }
  }, []);

  const handleSaveSettings = (newSettings: Settings) => {
    setSettings(newSettings);
    localStorage.setItem('vibecode_settings', JSON.stringify(newSettings));
    setIsSettingsOpen(false);
  };

  const activeFile = files.find(f => f.name === activeFileId) || files[0] || null;

  const handleSendMessage = useCallback(async (overrideText?: string) => {
    const textToSend = overrideText || inputValue;
    if (!textToSend.trim() || isGenerating) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      role: MessageRole.USER,
      text: textToSend,
      timestamp: Date.now()
    };

    setMessages(prev => [...prev, userMsg]);
    setInputValue('');
    setIsGenerating(true);

    const loadingMsgId = 'loading-' + Date.now();
    setMessages(prev => [...prev, {
      id: loadingMsgId,
      role: MessageRole.ASSISTANT,
      text: settings.teamMode ? "GammaFold 5 Team Initializing..." : "Thinking...",
      timestamp: Date.now(),
      isLoading: true
    }]);

    try {
      const response = await generateProjectCode(userMsg.text, files, settings, activeAgentId);
      
      setFiles(response.files);
      if (response.files.length > 0) {
        // Only switch active file if it's index.html or no file is selected
        if (!activeFileId || response.files.some(f => f.name === 'index.html')) {
           const index = response.files.find(f => f.name === 'index.html');
           setActiveFileId(index ? index.name : response.files[0].name);
        }
      }

      setMessages(prev => prev.map(msg => 
        msg.id === loadingMsgId 
          ? { ...msg, text: response.explanation, isLoading: false }
          : msg
      ));
    } catch (error: any) {
      console.error("Generation Error:", error);
      setMessages(prev => prev.map(msg => 
        msg.id === loadingMsgId 
          ? { 
              ...msg, 
              text: `**System Failure:** ${error.message || 'Unknown error occurred.'}\n\n*Check console for details or try a different model/provider.*`, 
              isLoading: false 
            }
          : msg
      ));
    } finally {
      setIsGenerating(false);
    }
  }, [inputValue, isGenerating, files, settings, activeAgentId, activeFileId]);

  const updateFileContent = (newContent: string) => {
    if (!activeFile) return;
    setFiles(prev => prev.map(f => f.name === activeFile.name ? { ...f, content: newContent } : f));
  };

  const handleEnhance = () => {
     handleSendMessage("Review current code. Optimize structure, refine aesthetics to match the Gamma Glass design system, and ensure 100% responsiveness.");
  };

  return (
    <div className="flex h-screen w-full bg-background text-white overflow-hidden font-sans selection:bg-gammaBlue/30">
      
      <SettingsModal 
        isOpen={isSettingsOpen} 
        onClose={() => setIsSettingsOpen(false)} 
        settings={settings}
        onSave={handleSaveSettings}
      />

      {/* Sidebar */}
      <div className="w-[420px] flex-shrink-0 border-r border-white/5 flex flex-col z-20 shadow-[10px_0_40px_rgba(0,0,0,0.5)] bg-surface/50 backdrop-blur-xl">
        <Chat 
          messages={messages} 
          inputValue={inputValue} 
          setInputValue={setInputValue} 
          onSend={() => handleSendMessage()}
          isGenerating={isGenerating}
          onOpenSettings={() => setIsSettingsOpen(true)}
          agents={AGENTS}
          activeAgentId={activeAgentId}
          onSelectAgent={setActiveAgentId}
        />
      </div>

      {/* Workspace */}
      <div className="flex-1 flex flex-col relative bg-gamma-gradient">
        <div className="absolute inset-0 bg-[#050505]/90 backdrop-blur-3xl z-0"></div>
        
        {/* Top Bar */}
        <div className="h-14 border-b border-white/5 flex items-center justify-between px-6 relative z-10 bg-glass-gradient">
          
          {/* File Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar max-w-[50%]">
            {files.map(file => (
              <button
                key={file.name}
                onClick={() => setActiveFileId(file.name)}
                className={`
                  flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all duration-300 border
                  ${activeFile?.name === file.name 
                    ? 'bg-white/10 text-white border-white/10 shadow-[0_0_15px_rgba(255,255,255,0.05)]' 
                    : 'text-slate-500 border-transparent hover:text-slate-300 hover:bg-white/5'}
                `}
              >
                <FileCode size={13} className={activeFile?.name === file.name ? 'text-gammaBlue' : ''} />
                {file.name}
              </button>
            ))}
            {files.length === 0 && <span className="text-slate-700 text-xs uppercase tracking-widest font-bold">Workspace Empty</span>}
          </div>

          {/* Controls */}
          <div className="flex items-center gap-4">
             {files.length > 0 && (
               <button 
                onClick={handleEnhance}
                disabled={isGenerating}
                className={`flex items-center gap-2 px-4 py-1.5 rounded-full bg-gradient-to-r from-gammaGreen/20 to-emerald-500/10 text-gammaGreen border border-gammaGreen/20 text-xs font-bold hover:shadow-[0_0_15px_rgba(52,168,83,0.3)] transition-all ${isGenerating ? 'opacity-50 cursor-not-allowed' : ''}`}
               >
                 <Wand2 size={12} className={isGenerating ? 'animate-spin' : ''} /> ENHANCE
               </button>
             )}

             <div className="h-5 w-px bg-white/10 mx-2"></div>

             <div className="flex items-center bg-black/40 p-1 rounded-xl border border-white/5 backdrop-blur-md">
              <button onClick={() => setViewMode('editor')} className={`p-2 rounded-lg transition-all ${viewMode === 'editor' ? 'bg-white/10 text-white shadow-lg' : 'text-slate-600 hover:text-slate-400'}`}><Code size={16} /></button>
              <button onClick={() => setViewMode('split')} className={`p-2 rounded-lg transition-all ${viewMode === 'split' ? 'bg-white/10 text-white shadow-lg' : 'text-slate-600 hover:text-slate-400'}`}><Layout size={16} /></button>
              <button onClick={() => setViewMode('preview')} className={`p-2 rounded-lg transition-all ${viewMode === 'preview' ? 'bg-white/10 text-white shadow-lg' : 'text-slate-600 hover:text-slate-400'}`}><Play size={16} /></button>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 flex overflow-hidden relative z-10">
          {(viewMode === 'editor' || viewMode === 'split') && (
            <div className={`flex-1 flex flex-col min-w-0 border-r border-white/5 transition-all duration-300 ${viewMode === 'split' ? 'w-1/2' : 'w-full'}`}>
               <Editor activeFile={activeFile} onContentChange={updateFileContent} />
            </div>
          )}
          {(viewMode === 'preview' || viewMode === 'split') && (
            <div className={`flex-1 flex flex-col min-w-0 bg-black p-4 transition-all duration-300 ${viewMode === 'split' ? 'w-1/2' : 'w-full'}`}>
              <Preview files={files} />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="h-8 border-t border-white/5 bg-[#020202] flex items-center justify-between px-6 text-[10px] text-slate-500 font-mono select-none relative z-20">
          <div className="flex items-center gap-6">
             <span className="flex items-center gap-1.5 text-gammaBlue"><Layers size={10} /> {settings.provider.toUpperCase()}</span>
             <span className="text-slate-700">|</span>
             <span className="text-slate-400 flex items-center gap-1.5">
               {settings.teamMode && <Users size={10} className="text-gammaRed" />}
               {settings.model}
             </span>
             {settings.teamMode && (
                <span className="text-gammaRed font-bold tracking-wider animate-pulse-slow">TEAM MODE ACTIVE</span>
             )}
          </div>
          <div className="flex items-center gap-2">
            <span className={`w-1.5 h-1.5 rounded-full ${isGenerating ? 'bg-gammaYellow animate-pulse' : 'bg-gammaGreen'}`}></span>
            {isGenerating ? 'PROCESSING...' : 'SYSTEM READY'}
          </div>
        </div>

      </div>
    </div>
  );
};

export default App;