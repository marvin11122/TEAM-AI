import { GoogleGenAI, Type, Schema } from "@google/genai";
import { GenerationResponse, Settings, Agent } from "../types";

declare global {
  interface Window {
    puter: any;
  }
}

const PROJECT_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    explanation: {
      type: Type.STRING,
      description: "A friendly, concise explanation of the code and how to use it. Use Markdown."
    },
    files: {
      type: Type.ARRAY,
      description: "The list of files generated for the web project. Must include index.html.",
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING, description: "File name with extension (e.g., index.html, style.css)" },
          content: { type: Type.STRING, description: "The full text content of the file." },
          language: { type: Type.STRING, description: "The programming language (html, css, javascript, typescript, json)" }
        },
        required: ["name", "content", "language"]
      }
    }
  },
  required: ["explanation", "files"]
};

// --- AGENTS ---
export const AGENTS: Agent[] = [
  { 
    id: 'architect', 
    name: 'Architect', 
    role: 'Structure & Scale', 
    color: 'text-gammaBlue',
    systemInstruction: "You are the Lead Architect. Focus on solid project structure, best practices, clean code, and functionality. Prefer clear, modular code." 
  },
  { 
    id: 'designer', 
    name: 'Gamma Artist', 
    role: 'Visuals & Motion', 
    color: 'text-gammaRed',
    systemInstruction: "You are a World-Class UI/UX Designer. Focus heavily on aesthetics, animations, gradients, glassmorphism, and Google Gamma colors (Blue, Red, Yellow, Green). Make it look premium." 
  },
  { 
    id: 'engineer', 
    name: 'Engineer', 
    role: 'Logic & Speed', 
    color: 'text-gammaGreen',
    systemInstruction: "You are a Senior Software Engineer. Focus on algorithm efficiency, error handling, edge cases, and robust JavaScript/TypeScript logic." 
  },
  { 
    id: 'minimalist', 
    name: 'Zen Master', 
    role: 'Clean & Simple', 
    color: 'text-gammaYellow',
    systemInstruction: "You are a Minimalist Developer. Write the absolute minimum code required to achieve the goal. Keep it simple, clean, and lightweight." 
  }
];

// --- OLLAMA UTILS ---
export const fetchOllamaModels = async (endpoint: string): Promise<string[]> => {
  try {
    // Normalize endpoint (remove trailing slash)
    const baseUrl = endpoint.replace(/\/$/, '');
    const response = await fetch(`${baseUrl}/api/tags`);
    if (!response.ok) throw new Error('Failed to connect to Ollama');
    const data = await response.json();
    return data.models.map((m: any) => m.name);
  } catch (error) {
    console.error("Ollama Fetch Error:", error);
    throw error;
  }
};

// --- HELPER: ROBUST JSON EXTRACTION ---
const extractJsonFromText = (text: string): any => {
    // 1. Clean Markdown
    let cleanText = text.replace(/```json/g, '').replace(/```/g, '');
    
    // 2. Find JSON object
    const startIndex = cleanText.indexOf('{');
    const endIndex = cleanText.lastIndexOf('}');
    
    if (startIndex === -1 || endIndex === -1) {
        throw new Error("No JSON object found in response");
    }
    
    const jsonStr = cleanText.substring(startIndex, endIndex + 1);
    
    try {
        return JSON.parse(jsonStr);
    } catch (e) {
        // Simple repair attempt for common trailing comma issues or newlines
        try {
           // Remove control characters that might break JSON
           const sanitized = jsonStr.replace(/[\u0000-\u0019]+/g, "");
           return JSON.parse(sanitized);
        } catch (e2) {
           throw new Error("Failed to parse JSON response");
        }
    }
};

// --- MAIN GENERATION SERVICE ---
export const generateProjectCode = async (
  prompt: string, 
  currentFiles: any[] = [], 
  settings: Settings,
  activeAgentId: string
): Promise<GenerationResponse> => {
  
  const agent = AGENTS.find(a => a.id === activeAgentId) || AGENTS[0];
  let systemInstruction = "";

  // Dynamic Team Prompt Construction
  if (settings.teamMode) {
    systemInstruction = `
      You are the "GammaFold 5", an elite autonomous development team working in unison inside a single model.
      
      THE TEAM ROLES (Internal Simulation):
      1. [PRODUCT OWNER]: Analyzing user requirements.
      2. [ARCHITECT]: Determining structure (Tailwind, Lucide, React/Vanilla).
      3. [DESIGNER]: Enforcing "Google Gamma Glass" aesthetic (Neon Blue/Red/Yellow/Green, Dark Mode, Glassmorphism).
      4. [DEVELOPER]: Writing the code.
      5. [QA SPECIALIST]: Verifying JSON validity and file completeness.

      GOAL: Synthesize the combined output into a SINGLE JSON response.

      STRICT OUTPUT RULES:
      1. Generate a COMPLETE, runnable web project.
      2. Start with 'index.html'.
      3. Use Tailwind CSS via CDN.
      4. OUTPUT FORMAT: JSON ONLY. No markdown code fences around the JSON.
      
      JSON SCHEMA:
      {
        "explanation": "string (markdown)",
        "files": [
          { "name": "string", "content": "string", "language": "string" }
        ]
      }
      ${settings.verbose ? "5. Provide a detailed explanation of architectural choices." : ""}
    `;
  } else {
    systemInstruction = `
      You are VibeCode, elite AI. Persona: ${agent.name} (${agent.role}).
      ${agent.systemInstruction}

      STRICT OUTPUT RULES:
      1. Generate a COMPLETE, runnable web project.
      2. Start with 'index.html'.
      3. Use Tailwind CSS via CDN.
      4. OUTPUT FORMAT: JSON ONLY. No markdown code fences around the JSON.
      
      JSON SCHEMA:
      {
        "explanation": "string (markdown)",
        "files": [
          { "name": "string", "content": "string", "language": "string" }
        ]
      }
    `;
  }

  const fileContext = currentFiles.length > 0 
    ? `Current Files Context:\n${JSON.stringify(currentFiles.map(f => ({name: f.name, content: f.content.substring(0, 1000) + '...'})))}` 
    : "No existing files.";

  const fullPrompt = `${systemInstruction}\n\n${fileContext}\n\nUser Request: ${prompt}`;

  // --- GEMINI PROVIDER ---
  if (settings.provider === 'gemini') {
    const apiKey = process.env.API_KEY;
    if (!apiKey) throw new Error("Gemini API Key missing");
    const ai = new GoogleGenAI({ apiKey });
    
    const response = await ai.models.generateContent({
      model: settings.model, 
      contents: fullPrompt,
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        responseSchema: PROJECT_SCHEMA,
        temperature: settings.temperature,
        topK: settings.topK,
        topP: settings.topP,
        maxOutputTokens: settings.maxOutputTokens,
      }
    });

    if (!response.text) throw new Error("No response from Gemini");
    return JSON.parse(response.text) as GenerationResponse;
  } 
  
  // --- OLLAMA PROVIDER ---
  else if (settings.provider === 'ollama') {
    const baseUrl = settings.ollamaEndpoint.replace(/\/$/, '');
    const response = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: settings.ollamaModel,
        messages: [
          { role: 'system', content: systemInstruction + " IMPORTANT: Return only valid JSON." },
          { role: 'user', content: fullPrompt }
        ],
        format: 'json', 
        stream: false,
        options: {
          temperature: settings.temperature,
          top_k: settings.topK,
          top_p: settings.topP,
        }
      })
    });

    if (!response.ok) throw new Error(`Ollama failed: ${response.statusText}`);
    const data = await response.json();
    const content = data.message?.content || data.response;
    return extractJsonFromText(content) as GenerationResponse;
  }

  // --- PUTER (OpenRouter) PROVIDER ---
  else if (settings.provider === 'puter') {
    if (!window.puter) throw new Error("Puter.js not loaded. Please disable ad-blockers or check internet.");
    
    // Ensure we are using a valid OpenRouter model format if possible
    const modelId = settings.model.startsWith('openrouter:') || settings.model.includes('/') 
        ? settings.model 
        : `openrouter:google/${settings.model}`; // Fallback heuristic

    const enforcedPrompt = `
      ${systemInstruction}
      
      IMPORTANT: You are a strict code generator. You MUST output valid JSON only. 
      Do not output markdown code blocks (like \`\`\`json). Just the raw JSON string.
      
      User Request: ${prompt}
      
      ${fileContext}
    `;

    try {
        // Puter AI Chat Interface
        // Uses the configured model or falls back to a default if invalid
        const response = await window.puter.ai.chat(enforcedPrompt, {
            model: modelId,
        });

        // Normalize Response
        // Puter v2 might return a string directly or an object with message.content
        let content = "";
        
        if (typeof response === 'string') {
            content = response;
        } else if (typeof response === 'object') {
            content = (response as any).message?.content || (response as any).text || JSON.stringify(response);
        } else {
            content = String(response);
        }

        // Validate content
        if (!content || content.trim().length === 0) {
            throw new Error("Received empty response from Puter/OpenRouter");
        }

        return extractJsonFromText(content) as GenerationResponse;

    } catch (err: any) {
        console.error("Puter/OpenRouter Error:", err);
        // Provide a user-friendly error message based on common issues
        let msg = err?.message || "Unknown Puter error";
        if (msg.includes("401") || msg.includes("auth")) msg = "Puter Authentication Failed. Please sign in via Settings.";
        if (msg.includes("404") || msg.includes("not found")) msg = `Model '${modelId}' not found on OpenRouter.`;
        
        throw new Error(msg);
    }
  }

  throw new Error("Invalid Provider selected");
};

// --- PUTER/OPENROUTER MODELS LIST ---
export const PUTER_MODELS = [
  "openrouter:agentica-org/deepcoder-14b-preview",
  "openrouter:agentica-org/deepcoder-14b-preview:free",
  "openrouter:ai21/jamba-large-1.7",
  "openrouter:ai21/jamba-mini-1.7",
  "openrouter:aion-labs/aion-1.0",
  "openrouter:aion-labs/aion-1.0-mini",
  "openrouter:aion-labs/aion-rp-llama-3.1-8b",
  "openrouter:alfredpros/codellama-7b-instruct-solidity",
  "openrouter:alibaba/tongyi-deepresearch-30b-a3b",
  "openrouter:allenai/olmo-3-32b-thinking",
  "openrouter:allenai/olmo-3-7b-instruct",
  "openrouter:allenai/olmo-3-7b-think",
  "openrouter:alpindale/goliath-120b",
  "openrouter:amazon/nova-lite-v1",
  "openrouter:amazon/nova-micro-v1",
  "openrouter:amazon/nova-premier-v1",
  "openrouter:amazon/nova-pro-v1",
  "openrouter:anthracite-org/magnum-v2-72b",
  "openrouter:anthracite-org/magnum-v4-72b",
  "openrouter:anthropic/claude-3-haiku",
  "openrouter:anthropic/claude-3-opus",
  "openrouter:anthropic/claude-3.5-haiku",
  "openrouter:anthropic/claude-3.5-haiku-20241022",
  "openrouter:anthropic/claude-3.5-sonnet",
  "openrouter:anthropic/claude-3.5-sonnet-20240620",
  "openrouter:anthropic/claude-3.7-sonnet",
  "openrouter:anthropic/claude-3.7-sonnet:thinking",
  "openrouter:anthropic/claude-haiku-4.5",
  "openrouter:anthropic/claude-opus-4",
  "openrouter:anthropic/claude-opus-4.1",
  "openrouter:anthropic/claude-opus-4.5",
  "openrouter:anthropic/claude-sonnet-4",
  "openrouter:anthropic/claude-sonnet-4.5",
  "openrouter:arcee-ai/coder-large",
  "openrouter:arcee-ai/maestro-reasoning",
  "openrouter:arcee-ai/spotlight",
  "openrouter:arcee-ai/virtuoso-large",
  "openrouter:arliai/qwq-32b-arliai-rpr-v1",
  "openrouter:arliai/qwq-32b-arliai-rpr-v1:free",
  "openrouter:baidu/ernie-4.5-21b-a3b",
  "openrouter:baidu/ernie-4.5-21b-a3b-thinking",
  "openrouter:baidu/ernie-4.5-300b-a47b",
  "openrouter:baidu/ernie-4.5-vl-28b-a3b",
  "openrouter:baidu/ernie-4.5-vl-424b-a47b",
  "openrouter:openrouter/bert-nebulon-alpha",
  "openrouter:bytedance/ui-tars-1.5-7b",
  "openrouter:bytedance/seed-oss-36b-instruct",
  "openrouter:cognitivecomputations/dolphin-mistral-24b-venice-edition:free",
  "openrouter:cognitivecomputations/dolphin-mixtral-8x22b",
  "openrouter:cognitivecomputations/dolphin3.0-mistral-24b",
  "openrouter:cognitivecomputations/dolphin3.0-mistral-24b:free",
  "openrouter:cognitivecomputations/dolphin3.0-r1-mistral-24b",
  "openrouter:cognitivecomputations/dolphin3.0-r1-mistral-24b:free",
  "openrouter:cohere/command",
  "openrouter:cohere/command-a",
  "openrouter:cohere/command-r",
  "openrouter:cohere/command-r-03-2024",
  "openrouter:cohere/command-r-08-2024",
  "openrouter:cohere/command-r-plus",
  "openrouter:cohere/command-r-plus-04-2024",
  "openrouter:cohere/command-r-plus-08-2024",
  "openrouter:cohere/command-r7b-12-2024",
  "openrouter:deepcogito/cogito-v2-preview-llama-109b-moe",
  "openrouter:deepcogito/cogito-v2-preview-llama-405b",
  "openrouter:deepcogito/cogito-v2-preview-deepseek-671b",
  "openrouter:deepseek/deepseek-chat",
  "openrouter:deepseek/deepseek-chat-v3-0324",
  "openrouter:deepseek/deepseek-chat-v3-0324:free",
  "openrouter:deepseek/deepseek-chat-v3.1",
  "openrouter:deepseek/deepseek-chat-v3.1:free",
  "openrouter:deepseek/deepseek-prover-v2",
  "openrouter:deepseek/deepseek-r1",
  "openrouter:deepseek/deepseek-r1-0528",
  "openrouter:deepseek/deepseek-r1-0528-qwen3-8b",
  "openrouter:deepseek/deepseek-r1-0528-qwen3-8b:free",
  "openrouter:deepseek/deepseek-r1-0528:free",
  "openrouter:deepseek/deepseek-r1-distill-llama-70b",
  "openrouter:deepseek/deepseek-r1-distill-llama-70b:free",
  "openrouter:deepseek/deepseek-r1-distill-llama-8b",
  "openrouter:deepseek/deepseek-r1-distill-qwen-14b",
  "openrouter:deepseek/deepseek-r1-distill-qwen-14b:free",
  "openrouter:deepseek/deepseek-r1-distill-qwen-32b",
  "openrouter:deepseek/deepseek-r1:free",
  "openrouter:deepseek/deepseek-v3.1-base",
  "openrouter:deepseek/deepseek-v3.1-terminus",
  "openrouter:deepseek/deepseek-v3.2-exp",
  "openrouter:eleutherai/llemma_7b",
  "openrouter:google/gemini-embedding-001",
  "openrouter:google/gemini-2.0-flash-001",
  "openrouter:google/gemini-2.0-flash-exp:free",
  "openrouter:google/gemini-2.0-flash-lite-001",
  "openrouter:google/gemini-2.5-flash",
  "openrouter:google/gemini-2.5-flash-image",
  "openrouter:google/gemini-2.5-flash-image-preview",
  "openrouter:google/gemini-2.5-flash-image-preview:free",
  "openrouter:google/gemini-2.5-flash-lite",
  "openrouter:google/gemini-2.5-flash-lite-preview-06-17",
  "openrouter:google/gemini-2.5-flash-lite-preview-09-2025",
  "openrouter:google/gemini-2.5-flash-preview-09-2025",
  "openrouter:google/gemini-2.5-pro",
  "openrouter:google/gemini-2.5-pro-exp-03-25",
  "openrouter:google/gemini-2.5-pro-preview",
  "openrouter:google/gemini-2.5-pro-preview-05-06",
  "openrouter:google/gemini-flash-1.5",
  "openrouter:google/gemini-flash-1.5-8b",
  "openrouter:google/gemini-pro-1.5",
  "openrouter:google/gemma-2-27b-it",
  "openrouter:google/gemma-2-9b-it",
  "openrouter:google/gemma-2-9b-it:free",
  "openrouter:google/gemma-3-12b-it",
  "openrouter:google/gemma-3-12b-it:free",
  "openrouter:google/gemma-3-27b-it",
  "openrouter:google/gemma-3-27b-it:free",
  "openrouter:google/gemma-3-4b-it",
  "openrouter:google/gemma-3-4b-it:free",
  "openrouter:google/gemma-3n-e2b-it:free",
  "openrouter:google/gemma-3n-e4b-it",
  "openrouter:google/gemma-3n-e4b-it:free",
  "openrouter:gryphe/mythomax-l2-13b",
  "openrouter:ibm-granite/granite-4.0-h-micro",
  "openrouter:inception/mercury",
  "openrouter:inception/mercury-coder",
  "openrouter:inclusionai/ling-1t",
  "openrouter:inclusionai/ring-1t",
  "openrouter:infermatic/mn-inferor-12b",
  "openrouter:inflection/inflection-3-pi",
  "openrouter:inflection/inflection-3-productivity",
  "openrouter:intfloat/e5-base-v2",
  "openrouter:intfloat/e5-large-v2",
  "openrouter:intfloat/multilingual-e5-large",
  "openrouter:kwaipilot/kat-coder-pro:free",
  "openrouter:liquid/lfm-3b",
  "openrouter:liquid/lfm-7b",
  "openrouter:liquid/lfm-2.2-6b",
  "openrouter:liquid/lfm2-8b-a1b",
  "openrouter:mancer/weaver",
  "openrouter:meituan/longcat-flash-chat",
  "openrouter:meta-llama/llama-3-70b-instruct",
  "openrouter:meta-llama/llama-3-8b-instruct",
  "openrouter:meta-llama/llama-3.1-405b",
  "openrouter:meta-llama/llama-3.1-405b-instruct",
  "openrouter:meta-llama/llama-3.1-405b-instruct:free",
  "openrouter:meta-llama/llama-3.1-70b-instruct",
  "openrouter:meta-llama/llama-3.1-8b-instruct",
  "openrouter:meta-llama/llama-3.2-11b-vision-instruct",
  "openrouter:meta-llama/llama-3.2-1b-instruct",
  "openrouter:meta-llama/llama-3.2-3b-instruct",
  "openrouter:meta-llama/llama-3.2-3b-instruct:free",
  "openrouter:meta-llama/llama-3.2-90b-vision-instruct",
  "openrouter:meta-llama/llama-3.3-70b-instruct",
  "openrouter:meta-llama/llama-3.3-70b-instruct:free",
  "openrouter:meta-llama/llama-3.3-8b-instruct:free",
  "openrouter:meta-llama/llama-4-maverick",
  "openrouter:meta-llama/llama-4-maverick:free",
  "openrouter:meta-llama/llama-4-scout",
  "openrouter:meta-llama/llama-4-scout:free",
  "openrouter:meta-llama/llama-guard-2-8b",
  "openrouter:meta-llama/llama-guard-3-8b",
  "openrouter:meta-llama/llama-guard-4-12b",
  "openrouter:microsoft/mai-ds-r1",
  "openrouter:microsoft/mai-ds-r1:free",
  "openrouter:microsoft/phi-3-medium-128k-instruct",
  "openrouter:microsoft/phi-3-mini-128k-instruct",
  "openrouter:microsoft/phi-3.5-mini-128k-instruct",
  "openrouter:microsoft/phi-4",
  "openrouter:microsoft/phi-4-multimodal-instruct",
  "openrouter:microsoft/phi-4-reasoning-plus",
  "openrouter:microsoft/wizardlm-2-8x22b",
  "openrouter:minimax/minimax-01",
  "openrouter:minimax/minimax-m1",
  "openrouter:minimax/minimax-m2",
  "openrouter:minimax/minimax-m2:free",
  "openrouter:mistralai/codestral-2501",
  "openrouter:mistralai/codestral-2508",
  "openrouter:mistralai/codestral-embed-2505",
  "openrouter:mistralai/devstral-medium",
  "openrouter:mistralai/devstral-small",
  "openrouter:mistralai/devstral-small-2505",
  "openrouter:mistralai/devstral-small-2505:free",
  "openrouter:mistralai/magistral-medium-2506",
  "openrouter:mistralai/magistral-medium-2506:thinking",
  "openrouter:mistralai/magistral-small-2506",
  "openrouter:mistralai/ministral-3b",
  "openrouter:mistralai/ministral-8b",
  "openrouter:mistralai/mistral-7b-instruct",
  "openrouter:mistralai/mistral-7b-instruct-v0.1",
  "openrouter:mistralai/mistral-7b-instruct-v0.3",
  "openrouter:mistralai/mistral-7b-instruct:free",
  "openrouter:mistralai/mistral-embed-2312",
  "openrouter:mistralai/mistral-large",
  "openrouter:mistralai/mistral-large-2407",
  "openrouter:mistralai/mistral-large-2411",
  "openrouter:mistralai/mistral-medium-3",
  "openrouter:mistralai/mistral-medium-3.1",
  "openrouter:mistralai/mistral-nemo",
  "openrouter:mistralai/mistral-nemo:free",
  "openrouter:mistralai/mistral-saba",
  "openrouter:mistralai/mistral-small",
  "openrouter:mistralai/mistral-small-24b-instruct-2501",
  "openrouter:mistralai/mistral-small-24b-instruct-2501:free",
  "openrouter:mistralai/mistral-small-3.1-24b-instruct",
  "openrouter:mistralai/mistral-small-3.1-24b-instruct:free",
  "openrouter:mistralai/mistral-small-3.2-24b-instruct",
  "openrouter:mistralai/mistral-small-3.2-24b-instruct:free",
  "openrouter:mistralai/mistral-tiny",
  "openrouter:mistralai/mixtral-8x22b-instruct",
  "openrouter:mistralai/mixtral-8x7b-instruct",
  "openrouter:mistralai/pixtral-12b",
  "openrouter:mistralai/pixtral-large-2411",
  "openrouter:moonshotai/kimi-dev-72b:free",
  "openrouter:moonshotai/kimi-k2",
  "openrouter:moonshotai/kimi-k2-0905",
  "openrouter:moonshotai/kimi-k2:free",
  "openrouter:moonshotai/kimi-k2-thinking",
  "openrouter:moonshotai/kimi-vl-a3b-thinking",
  "openrouter:moonshotai/kimi-vl-a3b-thinking:free",
  "openrouter:moonshotai/kimi-linear-48b-a3b-instruct",
  "openrouter:morph/morph-v3-fast",
  "openrouter:morph/morph-v3-large",
  "openrouter:neversleep/llama-3-lumimaid-70b",
  "openrouter:neversleep/llama-3.1-lumimaid-8b",
  "openrouter:neversleep/noromaid-20b",
  "openrouter:nousresearch/deephermes-3-llama-3-8b-preview:free",
  "openrouter:nousresearch/deephermes-3-mistral-24b-preview",
  "openrouter:nousresearch/hermes-2-pro-llama-3-8b",
  "openrouter:nousresearch/hermes-3-llama-3.1-405b",
  "openrouter:nousresearch/hermes-3-llama-3.1-70b",
  "openrouter:nousresearch/hermes-4-405b",
  "openrouter:nousresearch/hermes-4-70b",
  "openrouter:nousresearch/nous-hermes-2-mixtral-8x7b-dpo",
  "openrouter:nvidia/llama-3.1-nemotron-70b-instruct",
  "openrouter:nvidia/nemotron-nano-12b-v2-vl",
  "openrouter:nvidia/nemotron-nano-12b-v2-vl:free",
  "openrouter:nvidia/llama-3.1-nemotron-ultra-253b-v1",
  "openrouter:nvidia/llama-3.1-nemotron-ultra-253b-v1:free",
  "openrouter:nvidia/llama-3.3-nemotron-super-49b-v1",
  "openrouter:nvidia/llama-3.3-nemotron-super-49b-v1.5",
  "openrouter:nvidia/nemotron-nano-9b-v2",
  "openrouter:nvidia/nemotron-nano-9b-v2:free",
  "openrouter:openai/chatgpt-4o-latest",
  "openrouter:openai/codex-mini",
  "openrouter:openai/gpt-3.5-turbo",
  "openrouter:openai/gpt-3.5-turbo-0613",
  "openrouter:openai/gpt-3.5-turbo-16k",
  "openrouter:openai/gpt-3.5-turbo-instruct",
  "openrouter:openai/gpt-4",
  "openrouter:openai/gpt-4-0314",
  "openrouter:openai/gpt-4-1106-preview",
  "openrouter:openai/gpt-4-turbo",
  "openrouter:openai/gpt-4-turbo-preview",
  "openrouter:openai/gpt-4.1",
  "openrouter:openai/gpt-4.1-mini",
  "openrouter:openai/gpt-4.1-nano",
  "openrouter:openai/gpt-4o",
  "openrouter:openai/gpt-4o-2024-05-13",
  "openrouter:openai/gpt-4o-2024-08-06",
  "openrouter:openai/gpt-4o-2024-11-20",
  "openrouter:openai/gpt-4o-audio-preview",
  "openrouter:openai/gpt-4o-mini",
  "openrouter:openai/gpt-4o-mini-2024-07-18",
  "openrouter:openai/gpt-4o-mini-search-preview",
  "openrouter:openai/gpt-4o-search-preview",
  "openrouter:openai/gpt-4o:extended",
  "openrouter:openai/gpt-5",
  "openrouter:openai/gpt-5-chat",
  "openrouter:openai/gpt-5-codex",
  "openrouter:openai/gpt-5-image",
  "openrouter:openai/gpt-5-image-mini",
  "openrouter:openai/gpt-5-mini",
  "openrouter:openai/gpt-5-nano",
  "openrouter:openai/gpt-5-pro",
  "openrouter:openai/gpt-5.1",
  "openrouter:openai/gpt-5.1-chat",
  "openrouter:openai/gpt-5.1-codex",
  "openrouter:openai/gpt-oss-120b",
  "openrouter:openai/gpt-oss-120b:free",
  "openrouter:openai/gpt-oss-20b",
  "openrouter:openai/gpt-oss-20b:free",
  "openrouter:openai/gpt-oss-safeguard-20b",
  "openrouter:openai/o1",
  "openrouter:openai/o1-mini",
  "openrouter:openai/o1-mini-2024-09-12",
  "openrouter:openai/o1-pro",
  "openrouter:openai/o3",
  "openrouter:openai/o3-deep-research",
  "openrouter:openai/o3-mini",
  "openrouter:openai/o3-mini-high",
  "openrouter:openai/o3-pro",
  "openrouter:openai/o4-mini",
  "openrouter:openai/o4-mini-deep-research",
  "openrouter:openai/o4-mini-high",
  "openrouter:openai/text-embedding-3-large",
  "openrouter:openai/text-embedding-3-small",
  "openrouter:openai/text-embedding-ada-002",
  "openrouter:opengvlab/internvl3-14b",
  "openrouter:openrouter/auto",
  "openrouter:openrouter/polaris-alpha",
  "openrouter:openrouter/sonoma-dusk-alpha",
  "openrouter:openrouter/sonoma-sky-alpha",
  "openrouter:perplexity/r1-1776",
  "openrouter:perplexity/sonar",
  "openrouter:perplexity/sonar-deep-research",
  "openrouter:perplexity/sonar-pro",
  "openrouter:perplexity/sonar-pro-search",
  "openrouter:perplexity/sonar-reasoning",
  "openrouter:perplexity/sonar-reasoning-pro",
  "openrouter:prime-intellect/intellect-3",
  "openrouter:pygmalionai/mythalion-13b",
  "openrouter:qwen/qwen-2.5-72b-instruct",
  "openrouter:qwen/qwen-2.5-72b-instruct:free",
  "openrouter:qwen/qwen-2.5-7b-instruct",
  "openrouter:qwen/qwen-2.5-coder-32b-instruct",
  "openrouter:qwen/qwen-2.5-coder-32b-instruct:free",
  "openrouter:qwen/qwen-2.5-vl-7b-instruct",
  "openrouter:qwen/qwen-max",
  "openrouter:qwen/qwen-plus",
  "openrouter:qwen/qwen-plus-2025-07-28",
  "openrouter:qwen/qwen-plus-2025-07-28:thinking",
  "openrouter:qwen/qwen-turbo",
  "openrouter:qwen/qwen-vl-max",
  "openrouter:qwen/qwen-vl-plus",
  "openrouter:qwen/qwen2.5-vl-32b-instruct",
  "openrouter:qwen/qwen2.5-vl-32b-instruct:free",
  "openrouter:qwen/qwen2.5-vl-72b-instruct",
  "openrouter:qwen/qwen2.5-vl-72b-instruct:free",
  "openrouter:qwen/qwen3-14b",
  "openrouter:qwen/qwen3-14b:free",
  "openrouter:qwen/qwen3-235b-a22b",
  "openrouter:qwen/qwen3-235b-a22b-2507",
  "openrouter:qwen/qwen3-235b-a22b-thinking-2507",
  "openrouter:qwen/qwen3-235b-a22b:free",
  "openrouter:qwen/qwen3-30b-a3b",
  "openrouter:qwen/qwen3-30b-a3b-instruct-2507",
  "openrouter:qwen/qwen3-30b-a3b-thinking-2507",
  "openrouter:qwen/qwen3-30b-a3b:free",
  "openrouter:qwen/qwen3-32b",
  "openrouter:qwen/qwen3-4b:free",
  "openrouter:qwen/qwen3-8b",
  "openrouter:qwen/qwen3-8b:free",
  "openrouter:qwen/qwen3-coder",
  "openrouter:qwen/qwen3-coder-flash",
  "openrouter:qwen/qwen3-coder-plus",
  "openrouter:qwen/qwen3-coder-30b-a3b-instruct",
  "openrouter:qwen/qwen3-coder:free",
  "openrouter:qwen/qwen3-embedding-4b",
  "openrouter:qwen/qwen3-embedding-8b",
  "openrouter:qwen/qwen3-max",
  "openrouter:qwen/qwen3-next-80b-a3b-instruct",
  "openrouter:qwen/qwen3-next-80b-a3b-thinking",
  "openrouter:qwen/qwen3-vl-30b-a3b-instruct",
  "openrouter:qwen/qwen3-vl-30b-a3b-thinking",
  "openrouter:qwen/qwen3-vl-8b-instruct",
  "openrouter:qwen/qwen3-vl-8b-thinking",
  "openrouter:qwen/qwq-32b",
  "openrouter:qwen/qwq-32b-preview",
  "openrouter:qwen/qwq-32b:free",
  "openrouter:qwen/qwen3-embedding-0.6b",
  "openrouter:raifle/sorcererlm-8x22b",
  "openrouter:rekaai/reka-flash-3:free",
  "openrouter:relace/relace-apply-3",
  "openrouter:sao10k/l3-euryale-70b",
  "openrouter:sao10k/l3-lunaris-8b",
  "openrouter:sao10k/l3.1-euryale-70b",
  "openrouter:sao10k/l3.3-euryale-70b",
  "openrouter:sarvamai/sarvam-m:free",
  "openrouter:scb10x/llama3.1-typhoon2-70b-instruct",
  "openrouter:shisa-ai/shisa-v2-llama3.3-70b",
  "openrouter:shisa-ai/shisa-v2-llama3.3-70b:free",
  "openrouter:sophosympatheia/midnight-rose-70b",
  "openrouter:switchpoint/router",
  "openrouter:tencent/hunyuan-a13b-instruct",
  "openrouter:tencent/hunyuan-a13b-instruct:free",
  "openrouter:thedrummer/anubis-70b-v1.1",
  "openrouter:thedrummer/anubis-pro-105b-v1",
  "openrouter:thedrummer/cydonia-24b-v4.1",
  "openrouter:thedrummer/rocinante-12b",
  "openrouter:thedrummer/skyfall-36b-v2",
  "openrouter:thedrummer/unslopnemo-12b",
  "openrouter:thenlper/gte-base",
  "openrouter:thenlper/gte-large",
  "openrouter:thudm/glm-4-32b",
  "openrouter:thudm/glm-4.1v-9b-thinking",
  "openrouter:thudm/glm-z1-32b",
  "openrouter:tngtech/deepseek-r1t-chimera",
  "openrouter:tngtech/deepseek-r1t-chimera:free",
  "openrouter:tngtech/deepseek-r1t2-chimera:free",
  "openrouter:tngtech/tng-r1t-chimera",
  "openrouter:tngtech/tng-r1t-chimera:free",
  "openrouter:undi95/remm-slerp-l2-13b",
  "openrouter:x-ai/grok-2-1212",
  "openrouter:x-ai/grok-2-vision-1212",
  "openrouter:x-ai/grok-3",
  "openrouter:x-ai/grok-3-beta",
  "openrouter:x-ai/grok-3-mini",
  "openrouter:x-ai/grok-3-mini-beta",
  "openrouter:x-ai/grok-4",
  "openrouter:x-ai/grok-4-fast:free",
  "openrouter:x-ai/grok-4.1-fast:free",
  "openrouter:x-ai/grok-code-fast-1",
  "openrouter:x-ai/grok-vision-beta",
  "openrouter:z-ai/glm-4-32b",
  "openrouter:z-ai/glm-4.5",
  "openrouter:z-ai/glm-4.5-air",
  "openrouter:z-ai/glm-4.5-air:free",
  "openrouter:z-ai/glm-4.5v",
  "openrouter:z-ai/glm-4.6",
  "openrouter:z-ai/glm-4.6:exacto"
];