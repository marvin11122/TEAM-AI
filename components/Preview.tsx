import React, { useEffect, useRef, useState } from 'react';
import { File } from '../types';
import { RefreshCw, ExternalLink } from 'lucide-react';

interface PreviewProps {
  files: File[];
}

const Preview: React.FC<PreviewProps> = ({ files }) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [key, setKey] = useState(0); // Force re-render iframe

  const reload = () => setKey(k => k + 1);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe || files.length === 0) return;

    // 1. Find index.html
    const indexFile = files.find(f => f.name === 'index.html') || files[0];
    if (!indexFile) return;

    let htmlContent = indexFile.content;

    // 2. Inline CSS
    // Replace <link rel="stylesheet" href="style.css"> with <style>...</style>
    files.filter(f => f.name.endsWith('.css')).forEach(cssFile => {
      const linkTagRegex = new RegExp(`<link[^>]*href=["']${cssFile.name}["'][^>]*>`, 'g');
      htmlContent = htmlContent.replace(linkTagRegex, `<style>${cssFile.content}</style>`);
    });

    // 3. Inline JS
    // Replace <script src="script.js"></script> with <script>...</script>
    files.filter(f => f.name.endsWith('.js') || f.name.endsWith('.ts')).forEach(jsFile => {
      const scriptTagRegex = new RegExp(`<script[^>]*src=["']${jsFile.name}["'][^>]*>[\s\S]*?<\/script>`, 'g');
      htmlContent = htmlContent.replace(scriptTagRegex, `<script>${jsFile.content}</script>`);
    });

    // 4. Inject Error Catching Script for Debugging within Iframe
    const errorCatcher = `
      <script>
        window.onerror = function(message, source, lineno, colno, error) {
          console.error('[Preview Error]:', message);
          document.body.innerHTML += '<div style="position:fixed;bottom:0;left:0;right:0;background:red;color:white;padding:8px;font-family:monospace;font-size:12px;">' + message + '</div>';
        };
      </script>
    `;
    htmlContent = errorCatcher + htmlContent;

    // 5. Write to Iframe
    const doc = iframe.contentDocument;
    if (doc) {
      doc.open();
      doc.write(htmlContent);
      doc.close();
    }

  }, [files, key]);

  return (
    <div className="flex flex-col h-full bg-white rounded-md overflow-hidden relative">
      <div className="h-10 bg-gray-100 border-b border-gray-200 flex items-center justify-between px-4">
        <div className="flex items-center gap-2">
           <div className="w-3 h-3 rounded-full bg-red-400"></div>
           <div className="w-3 h-3 rounded-full bg-yellow-400"></div>
           <div className="w-3 h-3 rounded-full bg-green-400"></div>
        </div>
        <div className="text-xs text-gray-400 font-mono">localhost:3000</div>
        <div className="flex items-center gap-2">
          <button onClick={reload} className="p-1 hover:bg-gray-200 rounded text-gray-500 transition-colors">
            <RefreshCw size={14} />
          </button>
        </div>
      </div>
      <div className="flex-1 bg-white relative">
        <iframe
          key={key}
          ref={iframeRef}
          title="Preview"
          className="w-full h-full border-none"
          sandbox="allow-scripts allow-modals allow-forms allow-same-origin"
        />
      </div>
    </div>
  );
};

export default Preview;