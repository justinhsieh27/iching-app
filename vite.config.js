import process from 'node:process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const AI_ENDPOINT = '/iching/api/interpret';
const AI_API_BASE_URL = (process.env.AI_API_BASE_URL || 'http://mac-studio:8000/v1').replace(/\/+$/, '');
const AI_MODEL = process.env.AI_MODEL || '';
const AI_API_KEY = process.env.AI_API_KEY || '';
const MAX_BODY_SIZE = 16 * 1024;

function buildAuthHeaders() {
  return AI_API_KEY ? { Authorization: `Bearer ${AI_API_KEY}` } : {};
}

async function resolveModelName() {
  if (AI_MODEL) return AI_MODEL;

  try {
    const response = await fetch(`${AI_API_BASE_URL}/models`, {
      headers: buildAuthHeaders(),
    });
    if (response.ok) {
      const data = await response.json();
      const firstModelId = Array.isArray(data.data) ? data.data[0]?.id : '';
      if (firstModelId) return firstModelId;
    }
  } catch (err) {
    console.warn('Failed to dynamically fetch models:', err.message);
  }

  return 'default';
}

function stripThinkingTags(text) {
  return text.replace(/<think>[\s\S]*?(?:<\/think>|$)/g, '').trim();
}

async function requestAiCompletion(prompt) {
  const model = await resolveModelName();
  const response = await fetch(`${AI_API_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...buildAuthHeaders(),
    },
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: prompt }],
      stream: false,
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`AI API error: ${response.status} ${response.statusText}${errText ? ` - ${errText}` : ''}`);
  }

  const data = await response.json();
  const firstChoice = data.choices?.[0];
  const rawText = typeof firstChoice?.message?.content === 'string'
    ? firstChoice.message.content
    : (typeof firstChoice?.text === 'string' ? firstChoice.text : '');

  const aiText = stripThinkingTags(rawText);
  if (!aiText) {
    throw new Error('Empty response from AI API.');
  }

  return aiText;
}

function aiInterpretMiddleware(req, res, next) {
  if (req.method !== 'POST') {
    next();
    return;
  }

  let body = '';
  let settled = false;

  const sendJson = (statusCode, payload) => {
    if (settled || res.writableEnded) return;
    settled = true;
    res.statusCode = statusCode;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(payload));
  };

  req.on('aborted', () => {
    settled = true;
  });

  req.on('error', (err) => {
    console.error('AI API Proxy Request Error:', err);
    sendJson(400, { error: 'Request stream failed.' });
  });

  req.on('data', (chunk) => {
    body += chunk.toString();
    if (body.length > MAX_BODY_SIZE) {
      sendJson(413, { error: 'Prompt is too large.' });
      req.destroy();
    }
  });

  req.on('end', async () => {
    if (settled) return;

    try {
      const data = JSON.parse(body || '{}');
      if (typeof data.prompt !== 'string' || data.prompt.trim().length === 0) {
        sendJson(400, { error: 'A non-empty prompt is required.' });
        return;
      }

      const aiText = await requestAiCompletion(data.prompt);
      sendJson(200, { text: aiText });
    } catch (err) {
      const isJsonError = err instanceof SyntaxError;
      const message = isJsonError ? 'Invalid JSON request body.' : err.message;
      console.error('AI API Proxy Error:', err);
      sendJson(isJsonError ? 400 : 500, { error: message });
    }
  });
}

function aiProxyPlugin() {
  return {
    name: 'ai-proxy-plugin',
    configureServer(server) {
      server.middlewares.use(AI_ENDPOINT, aiInterpretMiddleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(AI_ENDPOINT, aiInterpretMiddleware);
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), aiProxyPlugin()],
  base: '/iching/',
})
