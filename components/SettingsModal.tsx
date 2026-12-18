import React, { useState } from 'react';
import { Settings, AIProvider, DEFAULT_SETTINGS, PuterUser } from '../types';
import { fetchOllamaModels, PUTER_MODELS } from '../services/geminiService';
import { X, Save, Server, Cpu, Thermometer, Users, Zap, Sliders, Activity, Info, Cloud, RefreshCw, ChevronDown, LogIn, LogOut, User as UserIcon } from 'lucide-react';

declare global {
  interface Window {
    puter: any;
  }
}

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: Settings;
  onSave: (newSettings: Settings) => void;
}

const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose, settings, onSave }) => {
  const [localSettings, setLocalSettings] = useState<Settings>(settings);
  const [activeTab, setActiveTab] = useState<'general' | 'team' | 'advanced'>('general');
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [isFetchingOllama, setIsFetchingOllama] = useState(false);
  const [puterSearch, setPuterSearch] = useState("");
  const [puterUser, setPuterUser] = useState<PuterUser | null>(null);

  const checkPuterUser = async () => {
    if (window.puter && window.puter.auth) {
      const user = await window.puter.auth.getUser();
      setPuterUser(user);
    }
  };

  React.useEffect(() => {
    setLocalSettings(settings);
    // Initialize puter search if model is set
    if (settings.provider === 'puter') {
        setPuterSearch(settings.model);
        checkPuterUser();
    }
  }, [settings, isOpen]);

  if (!isOpen) return null;

  const handleChange = (field: keyof Settings, value: any) => {
    setLocalSettings(prev => ({ ...prev, [field]: value }));
  };

  const handleFetchOllama = async () => {
    setIsFetchingOllama(true);
    try {
      const models = await fetchOllamaModels(localSettings.ollamaEndpoint);
      setOllamaModels(models);
      if (models.length > 0 && !localSettings.ollamaModel) {
        handleChange('ollamaModel', models[0]);
      }
    } catch (e) {
      alert("Failed to fetch Ollama models. Ensure Ollama is running and CORS is allowed.");
    } finally {
      setIsFetchingOllama(false);
    }
  };

  const signInPuter = async () => {
    if (window.puter) {
       await window.puter.auth.signIn();
       checkPuterUser();
    }
  }

  const signOutPuter = async () => {
    if (window.puter) {
       await window.puter.auth.signOut();
       setPuterUser(null);
    }
  }

  const handleProviderChange = (newProvider: AIProvider) => {
      let newModel = localSettings.model;
      
      // Auto-switch model to a valid default for the provider
      if (newProvider === 'puter' && !localSettings.model.startsWith('openrouter:')) {
          newModel = 'openrouter:google/gemini-2.5-flash';
          setPuterSearch(newModel);
      } else if (newProvider === 'gemini' && localSettings.model.startsWith('openrouter:')) {
          newModel = 'gemini-2.5-flash';
      }

      setLocalSettings(prev => ({ 
          ...prev, 
          provider: newProvider,
          model: newModel
      }));

      if (newProvider === 'puter') {
          checkPuterUser();
      }
  };

  const filteredPuterModels = PUTER_MODELS.filter(m => m.toLowerCase().includes(puterSearch.toLowerCase()));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-2xl bg-[#0E0E12] border border-white/10 rounded-2xl shadow-[0_0_50px_rgba(66,133,244,0.15)] overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-white/5 bg-white/[0.02]">
          <div>
            <h3 className="text-white font-bold text-lg flex items-center gap-2 tracking-tight">
              <div className="w-2 h-2 rounded-full bg-gammaBlue shadow-[0_0_10px_#4285F4]"></div>
              GammaFold Control Center
            </h3>
            <p className="text-slate-500 text-xs mt-1">Configure your AI Runtime Environment</p>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-white hover:bg-white/10 rounded-full transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-white/5 bg-black/20">
           <button 
             onClick={() => setActiveTab('general')}
             className={`flex-1 py-4 text-sm font-medium flex items-center justify-center gap-2 border-b-2 transition-all ${activeTab === 'general' ? 'border-gammaBlue text-white bg-white/5' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
           >
             <Server size={16} /> General
           </button>
           <button 
             onClick={() => setActiveTab('team')}
             className={`flex-1 py-4 text-sm font-medium flex items-center justify-center gap-2 border-b-2 transition-all ${activeTab === 'team' ? 'border-gammaRed text-white bg-white/5' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
           >
             <Users size={16} /> Team & Logic
           </button>
           <button 
             onClick={() => setActiveTab('advanced')}
             className={`flex-1 py-4 text-sm font-medium flex items-center justify-center gap-2 border-b-2 transition-all ${activeTab === 'advanced' ? 'border-gammaGreen text-white bg-white/5' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
           >
             <Sliders size={16} /> Advanced Model
           </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto custom-scrollbar flex-1 space-y-6">
          
          {/* GENERAL TAB */}
          {activeTab === 'general' && (
            <div className="space-y-6 animate-in slide-in-from-right-4 fade-in duration-300">
               
               {/* Provider Grid */}
               <div className="space-y-3">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">AI Core Provider</label>
                <div className="grid grid-cols-3 gap-3">
                  <button
                    onClick={() => handleProviderChange('gemini')}
                    className={`relative p-3 rounded-xl border text-sm font-medium transition-all group overflow-hidden ${localSettings.provider === 'gemini' ? 'bg-gammaBlue/10 border-gammaBlue text-white' : 'bg-[#050505] border-white/10 text-slate-400'}`}
                  >
                    <div className="relative flex flex-col items-center justify-center gap-1">
                       <Zap size={18} className={localSettings.provider === 'gemini' ? 'text-gammaBlue' : 'text-slate-600'} />
                       <span>Gemini</span>
                    </div>
                  </button>
                  <button
                    onClick={() => handleProviderChange('puter')}
                    className={`relative p-3 rounded-xl border text-sm font-medium transition-all group overflow-hidden ${localSettings.provider === 'puter' ? 'bg-purple-500/10 border-purple-500 text-white' : 'bg-[#050505] border-white/10 text-slate-400'}`}
                  >
                    <div className="relative flex flex-col items-center justify-center gap-1">
                       <Cloud size={18} className={localSettings.provider === 'puter' ? 'text-purple-500' : 'text-slate-600'} />
                       <span>Puter / OpenRouter</span>
                    </div>
                  </button>
                  <button
                    onClick={() => handleProviderChange('ollama')}
                    className={`relative p-3 rounded-xl border text-sm font-medium transition-all group overflow-hidden ${localSettings.provider === 'ollama' ? 'bg-gammaYellow/10 border-gammaYellow text-white' : 'bg-[#050505] border-white/10 text-slate-400'}`}
                  >
                    <div className="relative flex flex-col items-center justify-center gap-1">
                       <Server size={18} className={localSettings.provider === 'ollama' ? 'text-gammaYellow' : 'text-slate-600'} />
                       <span>Local Ollama</span>
                    </div>
                  </button>
                </div>
              </div>

              {/* Gemini Configuration */}
              {localSettings.provider === 'gemini' && (
                <div className="space-y-3">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                    <Cpu size={14} /> Gemini Model
                    </label>
                    <input
                    type="text"
                    value={localSettings.model}
                    onChange={(e) => handleChange('model', e.target.value)}
                    className="w-full bg-[#050505] border border-white/10 rounded-xl p-3 text-sm text-white focus:outline-none focus:border-gammaBlue/50 transition-colors font-mono shadow-inner"
                    placeholder="gemini-2.5-flash"
                    />
                </div>
              )}

              {/* Puter Configuration */}
              {localSettings.provider === 'puter' && (
                <div className="space-y-4">
                    {/* Puter Auth Block */}
                    <div className="bg-purple-500/10 border border-purple-500/30 rounded-xl p-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                {puterUser ? (
                                <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-full bg-purple-500 flex items-center justify-center text-white overflow-hidden">
                                        {puterUser.avatar ? (
                                            <img src={puterUser.avatar} alt={puterUser.username} className="w-full h-full object-cover" />
                                        ) : (
                                            <UserIcon size={16} />
                                        )}
                                    </div>
                                    <div>
                                        <div className="text-xs font-bold text-white">@{puterUser.username}</div>
                                        <div className="text-[10px] text-purple-300">Connected to Puter.com</div>
                                    </div>
                                </div>
                                ) : (
                                <div className="text-xs text-purple-200">
                                    Sign in to Puter.com to track usage and history.
                                </div>
                                )}
                            </div>
                            {puterUser ? (
                                <button onClick={signOutPuter} className="p-2 bg-black/20 hover:bg-black/40 text-purple-300 hover:text-white rounded-lg text-xs font-bold flex items-center gap-1 transition-colors">
                                <LogOut size={14} /> <span className="hidden sm:inline">Sign Out</span>
                                </button>
                            ) : (
                                <button onClick={signInPuter} className="px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-xs font-bold flex items-center gap-2 transition-colors shadow-lg shadow-purple-900/20">
                                <LogIn size={14} /> Sign In
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="space-y-3">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                        <Cloud size={14} /> OpenRouter Model
                        </label>
                        <div className="relative group">
                            <input
                                type="text"
                                value={localSettings.model}
                                onChange={(e) => { 
                                    handleChange('model', e.target.value);
                                    setPuterSearch(e.target.value);
                                }}
                                className="w-full bg-[#050505] border border-white/10 rounded-xl p-3 text-sm text-white focus:outline-none focus:border-purple-500/50 transition-colors font-mono shadow-inner pr-10"
                                placeholder="Type to search openrouter models..."
                            />
                            <div className="absolute right-3 top-3 text-slate-500 pointer-events-none"><ChevronDown size={16} /></div>
                            
                            {/* Dropdown for suggestions */}
                            <div className="absolute top-full left-0 right-0 mt-1 max-h-48 overflow-y-auto bg-[#0E0E12] border border-white/10 rounded-xl shadow-xl z-20 hidden group-focus-within:block hover:block">
                                {filteredPuterModels.slice(0, 50).map(m => (
                                    <button 
                                        key={m}
                                        onClick={() => handleChange('model', m)}
                                        className="w-full text-left px-4 py-2 text-xs text-slate-400 hover:text-white hover:bg-white/5 transition-colors font-mono truncate"
                                    >
                                        {m}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <p className="text-[10px] text-slate-500">Free unlimited access via Puter.js</p>
                    </div>
                </div>
              )}

              {/* Ollama Configuration */}
              {localSettings.provider === 'ollama' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">API Endpoint</label>
                    <div className="flex gap-2">
                        <input
                            type="text"
                            value={localSettings.ollamaEndpoint}
                            onChange={(e) => handleChange('ollamaEndpoint', e.target.value)}
                            className="flex-1 bg-[#050505] border border-white/10 rounded-xl p-3 text-sm text-white focus:outline-none focus:border-gammaYellow/50 font-mono shadow-inner"
                        />
                        <button 
                            onClick={handleFetchOllama}
                            disabled={isFetchingOllama}
                            className="p-3 bg-white/5 border border-white/10 rounded-xl hover:bg-white/10 text-white transition-colors"
                            title="Auto-fetch Models"
                        >
                            <RefreshCw size={18} className={isFetchingOllama ? "animate-spin" : ""} />
                        </button>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Select Model</label>
                    <select
                        value={localSettings.ollamaModel}
                        onChange={(e) => handleChange('ollamaModel', e.target.value)}
                        className="w-full bg-[#050505] border border-white/10 rounded-xl p-3 text-sm text-white focus:outline-none focus:border-gammaYellow/50 font-mono shadow-inner appearance-none"
                    >
                        {ollamaModels.length > 0 ? (
                            ollamaModels.map(m => <option key={m} value={m}>{m}</option>)
                        ) : (
                            <option value={localSettings.ollamaModel || "llama3"}>{localSettings.ollamaModel || "Manually type or fetch..."}</option>
                        )}
                    </select>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TEAM TAB */}
          {activeTab === 'team' && (
            <div className="space-y-6 animate-in slide-in-from-right-4 fade-in duration-300">
              
              {/* Team Mode Toggle */}
              <div className={`p-5 rounded-2xl border transition-all duration-300 ${localSettings.teamMode ? 'bg-gammaRed/10 border-gammaRed/50 shadow-[0_0_30px_rgba(234,67,53,0.1)]' : 'bg-[#050505] border-white/10'}`}>
                 <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                       <div className={`p-2 rounded-lg ${localSettings.teamMode ? 'bg-gammaRed text-white' : 'bg-white/10 text-slate-400'}`}>
                          <Users size={20} />
                       </div>
                       <div>
                          <h4 className="text-sm font-bold text-white">5-Man Team Mode</h4>
                          <p className="text-xs text-slate-500 mt-1">Simulate a full product team (PM, Architect, Designer, Engineer, QA)</p>
                       </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input type="checkbox" checked={localSettings.teamMode} onChange={(e) => handleChange('teamMode', e.target.checked)} className="sr-only peer" />
                      <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-gammaRed"></div>
                    </label>
                 </div>
              </div>

              {/* Verbose Mode */}
              <div className="flex items-center justify-between p-4 rounded-xl border border-white/10 bg-[#050505]">
                <div className="flex items-center gap-3">
                   <Info size={18} className="text-gammaBlue" />
                   <div>
                      <div className="text-sm font-medium text-white">Verbose Logging</div>
                      <div className="text-[10px] text-slate-500">Ask the model to explain every decision</div>
                   </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" checked={localSettings.verbose} onChange={(e) => handleChange('verbose', e.target.checked)} className="sr-only peer" />
                  <div className="w-9 h-5 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-gammaBlue"></div>
                </label>
              </div>

            </div>
          )}

          {/* ADVANCED MODEL TAB */}
          {activeTab === 'advanced' && (
            <div className="space-y-6 animate-in slide-in-from-right-4 fade-in duration-300">
               
               {/* Temperature */}
               <div className="space-y-3">
                 <div className="flex justify-between">
                   <label className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                     <Thermometer size={14} /> Temperature
                   </label>
                   <span className="text-xs font-mono text-gammaGreen bg-gammaGreen/10 px-2 py-0.5 rounded">{localSettings.temperature}</span>
                 </div>
                 <input
                   type="range"
                   min="0"
                   max="2"
                   step="0.1"
                   value={localSettings.temperature}
                   onChange={(e) => handleChange('temperature', parseFloat(e.target.value))}
                   className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-gammaGreen"
                 />
                 <p className="text-[10px] text-slate-500">Higher values = more creative/random. Lower = more deterministic.</p>
               </div>

               {/* Top K */}
               <div className="space-y-3">
                 <div className="flex justify-between">
                   <label className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                     <Activity size={14} /> Top K
                   </label>
                   <span className="text-xs font-mono text-gammaBlue bg-gammaBlue/10 px-2 py-0.5 rounded">{localSettings.topK}</span>
                 </div>
                 <input
                   type="range"
                   min="1"
                   max="100"
                   step="1"
                   value={localSettings.topK}
                   onChange={(e) => handleChange('topK', parseInt(e.target.value))}
                   className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-gammaBlue"
                 />
               </div>

               {/* Top P */}
               <div className="space-y-3">
                 <div className="flex justify-between">
                   <label className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                     <Activity size={14} /> Top P
                   </label>
                   <span className="text-xs font-mono text-gammaYellow bg-gammaYellow/10 px-2 py-0.5 rounded">{localSettings.topP}</span>
                 </div>
                 <input
                   type="range"
                   min="0"
                   max="1"
                   step="0.05"
                   value={localSettings.topP}
                   onChange={(e) => handleChange('topP', parseFloat(e.target.value))}
                   className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-gammaYellow"
                 />
               </div>

               {/* Max Tokens */}
               <div className="space-y-3">
                 <div className="flex justify-between">
                   <label className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                     <Cpu size={14} /> Max Output Tokens
                   </label>
                   <span className="text-xs font-mono text-white bg-white/10 px-2 py-0.5 rounded">{localSettings.maxOutputTokens}</span>
                 </div>
                 <input
                   type="range"
                   min="1024"
                   max="32768"
                   step="1024"
                   value={localSettings.maxOutputTokens}
                   onChange={(e) => handleChange('maxOutputTokens', parseInt(e.target.value))}
                   className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-white"
                 />
               </div>

            </div>
          )}

        </div>

        {/* Footer */}
        <div className="p-5 border-t border-white/5 bg-[#050505] flex justify-between items-center">
          <button 
             onClick={() => setLocalSettings(DEFAULT_SETTINGS)}
             className="text-xs text-slate-500 hover:text-white transition-colors"
          >
             Reset to Defaults
          </button>
          <div className="flex gap-3">
            <button 
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl text-sm text-slate-400 hover:text-white hover:bg-white/5 transition-colors"
            >
              Cancel
            </button>
            <button 
              onClick={() => onSave(localSettings)}
              className="px-6 py-2.5 rounded-xl text-sm bg-gradient-to-r from-gammaBlue to-blue-600 hover:to-blue-500 text-white font-bold shadow-lg shadow-gammaBlue/25 flex items-center gap-2 transition-all transform hover:scale-105 active:scale-95"
            >
              <Save size={16} /> Save Config
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};

export default SettingsModal;