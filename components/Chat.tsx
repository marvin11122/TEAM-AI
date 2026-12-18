import React, { useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import { Message, MessageRole, Agent } from '../types';
import { Send, Bot, User, Sparkles, Settings as SettingsIcon, ChevronDown } from 'lucide-react';

interface ChatProps {
  messages: Message[];
  inputValue: string;
  setInputValue: (val: string) => void;
  onSend: () => void;
  isGenerating: boolean;
  onOpenSettings: () => void;
  agents: Agent[];
  activeAgentId: string;
  onSelectAgent: (id: string) => void;
}

const Chat: React.FC<ChatProps> = ({ 
  messages, 
  inputValue, 
  setInputValue, 
  onSend, 
  isGenerating,
  onOpenSettings,
  agents,
  activeAgentId,
  onSelectAgent
}) => {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [isAgentMenuOpen, setIsAgentMenuOpen] = React.useState(false);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onSend();
    }
  };

  const activeAgent = agents.find(a => a.id === activeAgentId) || agents[0];

  return (
    <div className="flex flex-col h-full bg-[#050510] relative">
      {/* Header */}
      <div className="h-16 border-b border-white/5 flex items-center justify-between px-4 bg-[#050510]/80 backdrop-blur-md sticky top-0 z-20">
        
        {/* Agent Selector */}
        <div className="relative">
          <button 
            onClick={() => setIsAgentMenuOpen(!isAgentMenuOpen)}
            className="flex items-center gap-3 p-1.5 pr-3 rounded-xl hover:bg-white/5 transition-colors group"
          >
            <div className={`p-2 rounded-lg bg-gradient-to-br from-white/10 to-white/5 text-white shadow-inner border border-white/10 group-hover:border-primary/50 transition-colors`}>
               <Bot size={20} className={activeAgent.color} />
            </div>
            <div className="text-left">
              <div className="text-xs font-bold text-white tracking-wide flex items-center gap-1">
                {activeAgent.name} <ChevronDown size={10} className="text-slate-500" />
              </div>
              <div className="text-[10px] text-slate-400 font-mono uppercase">{activeAgent.role}</div>
            </div>
          </button>

          {/* Agent Dropdown */}
          {isAgentMenuOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setIsAgentMenuOpen(false)}></div>
              <div className="absolute top-full left-0 mt-2 w-56 bg-[#0f0c29] border border-white/10 rounded-xl shadow-2xl p-2 z-20 flex flex-col gap-1 animate-in slide-in-from-top-2 fade-in">
                <div className="px-2 py-1 text-[10px] text-slate-500 font-semibold uppercase tracking-wider">Select Agent</div>
                {agents.map(agent => (
                  <button
                    key={agent.id}
                    onClick={() => { onSelectAgent(agent.id); setIsAgentMenuOpen(false); }}
                    className={`flex items-center gap-3 p-2 rounded-lg text-left transition-all ${activeAgentId === agent.id ? 'bg-white/10' : 'hover:bg-white/5'}`}
                  >
                    <Bot size={16} className={agent.color} />
                    <div>
                      <div className={`text-xs font-medium ${activeAgentId === agent.id ? 'text-white' : 'text-slate-300'}`}>{agent.name}</div>
                      <div className="text-[9px] text-slate-500">{agent.role}</div>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Settings Trigger */}
        <button 
          onClick={onOpenSettings}
          className="p-2 text-slate-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors"
          title="Settings"
        >
          <SettingsIcon size={18} />
        </button>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6 custom-scrollbar">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center text-slate-500 space-y-4 opacity-50 mt-10">
            <div className="relative">
              <Sparkles size={48} className={`animate-pulse-slow ${activeAgent.color}`} />
              <div className="absolute inset-0 blur-xl bg-current opacity-20"></div>
            </div>
            <p className="text-sm">
              <span className="text-white font-medium">{activeAgent.name}</span> is ready.<br/>
              Ask to build a vibe, a game, or a tool.
            </p>
          </div>
        )}
        
        {messages.map((msg) => (
          <div key={msg.id} className={`flex gap-4 ${msg.role === MessageRole.USER ? 'flex-row-reverse' : 'flex-row'}`}>
            <div className={`
              w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 shadow-lg border border-white/5
              ${msg.role === MessageRole.USER ? 'bg-indigo-600 text-white' : 'bg-[#1a1638] ' + activeAgent.color}
            `}>
              {msg.role === MessageRole.USER ? <User size={14} /> : <Bot size={14} />}
            </div>
            
            <div className={`
              max-w-[85%] rounded-2xl p-4 text-sm leading-relaxed shadow-xl backdrop-blur-sm
              ${msg.role === MessageRole.USER 
                ? 'bg-gradient-to-br from-indigo-600 to-primary text-white rounded-tr-none' 
                : 'bg-[#0f0c29]/90 border border-white/5 text-slate-300 rounded-tl-none'}
            `}>
              {msg.isLoading ? (
                <div className={`flex items-center gap-2 ${activeAgent.color}`}>
                  <span className="w-1.5 h-1.5 bg-current rounded-full animate-bounce"></span>
                  <span className="w-1.5 h-1.5 bg-current rounded-full animate-bounce delay-100"></span>
                  <span className="w-1.5 h-1.5 bg-current rounded-full animate-bounce delay-200"></span>
                </div>
              ) : (
                <ReactMarkdown 
                  components={{
                    code: ({node, ...props}) => <code className="bg-black/30 rounded px-1 py-0.5 font-mono text-xs text-secondary" {...props} />
                  }}
                >
                  {msg.text}
                </ReactMarkdown>
              )}
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-4 border-t border-white/5 bg-[#050510]">
        <div className="relative group">
          <div className={`absolute -inset-0.5 bg-gradient-to-r from-primary to-secondary rounded-xl opacity-20 group-hover:opacity-40 transition duration-500 blur ${isGenerating ? 'animate-pulse' : ''}`}></div>
          <div className="relative flex items-end gap-2 bg-[#0f0c29] p-2 rounded-xl border border-white/10">
            <textarea
              className="w-full bg-transparent text-white text-sm p-2 max-h-32 min-h-[44px] focus:outline-none resize-none custom-scrollbar font-sans placeholder:text-slate-600"
              placeholder={`Ask ${activeAgent.name} to build something...`}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isGenerating}
            />
            <button
              onClick={onSend}
              disabled={!inputValue.trim() || isGenerating}
              className={`
                p-2.5 rounded-lg mb-0.5 transition-all duration-300
                ${!inputValue.trim() || isGenerating 
                  ? 'bg-slate-800 text-slate-500 cursor-not-allowed' 
                  : 'bg-gradient-to-tr from-primary to-indigo-600 text-white shadow-lg hover:shadow-primary/50 hover:scale-105 active:scale-95'}
              `}
            >
              {isGenerating ? <div className="animate-spin w-4 h-4 border-2 border-white/20 border-t-white rounded-full" /> : <Send size={18} />}
            </button>
          </div>
        </div>
        <div className="flex justify-between items-center mt-2 px-1">
           <div className="text-[10px] text-slate-600">
             Using <span className="text-slate-400 font-medium">{activeAgent.name}</span> agent
           </div>
           <div className="text-[10px] text-slate-600">
             Generates Web Projects
           </div>
        </div>
      </div>
    </div>
  );
};

export default Chat;