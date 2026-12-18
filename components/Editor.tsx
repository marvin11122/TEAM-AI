import React from 'react';
import { File } from '../types';

interface EditorProps {
  activeFile: File | null;
  onContentChange: (newContent: string) => void;
}

const Editor: React.FC<EditorProps> = ({ activeFile, onContentChange }) => {
  if (!activeFile) {
    return (
      <div className="flex items-center justify-center h-full text-slate-500 font-mono text-sm">
        Select a file to edit
      </div>
    );
  }

  return (
    <div className="relative w-full h-full group">
      <textarea
        className="w-full h-full bg-[#050510] text-gray-300 font-mono text-sm p-6 resize-none focus:outline-none leading-relaxed custom-scrollbar selection:bg-primary/30"
        value={activeFile.content}
        onChange={(e) => onContentChange(e.target.value)}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        style={{
          tabSize: 2,
        }}
      />
      {/* Floating Language Badge */}
      <div className="absolute top-2 right-4 px-2 py-1 text-xs font-semibold text-slate-400 bg-white/5 rounded backdrop-blur-md border border-white/5 uppercase tracking-wider opacity-50 group-hover:opacity-100 transition-opacity">
        {activeFile.language}
      </div>
    </div>
  );
};

export default Editor;