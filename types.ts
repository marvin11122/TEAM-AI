export interface File {
  name: string;
  content: string;
  language: string;
}

export interface ProjectState {
  files: File[];
  explanation: string;
}

export enum MessageRole {
  USER = 'user',
  ASSISTANT = 'assistant',
  SYSTEM = 'system'
}

export interface Message {
  id: string;
  role: MessageRole;
  text: string;
  timestamp: number;
  isLoading?: boolean;
}

export interface GenerationResponse {
  files: File[];
  explanation: string;
}

export type AIProvider = 'gemini' | 'ollama' | 'puter';

export interface Agent {
  id: string;
  name: string;
  role: string;
  color: string;
  systemInstruction: string;
}

export interface PuterUser {
  id: string;
  username: string;
  avatar?: string;
}

export interface Settings {
  // General
  provider: AIProvider;
  model: string; // Used for Gemini and Puter
  ollamaEndpoint: string;
  ollamaModel: string; // Specifically for Ollama
  
  // Advanced Generation
  temperature: number;
  topK: number;
  topP: number;
  maxOutputTokens: number;
  
  // Modes
  teamMode: boolean; // The 5-man team switch
  verbose: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  provider: 'gemini',
  model: 'gemini-2.5-flash',
  ollamaEndpoint: 'http://localhost:11434',
  ollamaModel: 'llama3',
  temperature: 0.7,
  topK: 40,
  topP: 0.95,
  maxOutputTokens: 8192,
  teamMode: false,
  verbose: false,
};