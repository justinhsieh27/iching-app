import process from 'node:process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const AI_ENDPOINT = '/iching/api/interpret';
const AI_API_BASE_URL = (process.env.AI_API_BASE_URL || 'http://mac-studio:8000/v1').replace(/\/+$/, '');
const AI_MODEL = process.env.AI_MODEL || '';
const AI_API_KEY = process.env.AI_API_KEY || '';
const AI_MAX_TOKENS = Math.max(256, Number.parseInt(process.env.AI_MAX_TOKENS || '1536', 10) || 1536);
const AI_REASONING_EFFORT = process.env.AI_REASONING_EFFORT ?? 'low';
const AI_TEMPERATURE = Number.isFinite(Number.parseFloat(process.env.AI_TEMPERATURE))
  ? Number.parseFloat(process.env.AI_TEMPERATURE)
  : 0.6;
const MAX_BODY_SIZE = 16 * 1024;
const MODEL_CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_RESPONSE_CACHE_SIZE = 50;
const MAX_429_RETRIES = 2;

let cachedModel = { id: '', expiresAt: 0 };
let supportsReasoningEffort = Boolean(AI_REASONING_EFFORT);
const responseCache = new Map();

function buildAuthHeaders() {
  return AI_API_KEY ? { Authorization: `Bearer ${AI_API_KEY}` } : {};
}

function getCachedResponse(prompt) {
  if (!responseCache.has(prompt)) return null;
  const value = responseCache.get(prompt);
  responseCache.delete(prompt);
  responseCache.set(prompt, value);
  return value;
}

function setCachedResponse(prompt, text) {
  if (!text) return;
  if (responseCache.has(prompt)) {
    responseCache.delete(prompt);
  }
  responseCache.set(prompt, text);
  if (responseCache.size > MAX_RESPONSE_CACHE_SIZE) {
    const oldestKey = responseCache.keys().next().value;
    responseCache.delete(oldestKey);
  }
}

async function resolveModelName(signal) {
  if (AI_MODEL) return AI_MODEL;

  const now = Date.now();
  if (cachedModel.id && now < cachedModel.expiresAt) {
    return cachedModel.id;
  }

  try {
    const response = await fetch(`${AI_API_BASE_URL}/models`, {
      headers: buildAuthHeaders(),
      signal,
    });
    if (response.ok) {
      const data = await response.json();
      const firstModelId = Array.isArray(data.data) ? data.data[0]?.id : '';
      if (firstModelId) {
        cachedModel = { id: firstModelId, expiresAt: now + MODEL_CACHE_TTL_MS };
        return firstModelId;
      }
    }
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    console.warn('Failed to dynamically fetch models:', err.message);
  }

  return cachedModel.id || 'default';
}

function stripThinkingTags(text) {
  return text.replace(/<think>[\s\S]*?(?:<\/think>|$)/g, '').trim();
}

/**
 * Stateful stream filter that strips <think>...</think> blocks on the fly
 * without leaking partial opening/closing tags across chunk boundaries.
 */
function createThinkTagFilter() {
  let inThink = false;
  let pending = '';

  const OPEN_TAG = '<think>';
  const CLOSE_TAG = '</think>';

  const findPartialSuffix = (str, tag) => {
    const maxLen = Math.min(str.length, tag.length - 1);
    for (let len = maxLen; len > 0; len--) {
      if (str.endsWith(tag.slice(0, len))) {
        return len;
      }
    }
    return 0;
  };

  return {
    push(chunk) {
      if (!chunk) return '';
      pending += chunk;
      let output = '';

      while (pending.length > 0) {
        if (inThink) {
          const closeIdx = pending.indexOf(CLOSE_TAG);
          if (closeIdx !== -1) {
            pending = pending.slice(closeIdx + CLOSE_TAG.length);
            inThink = false;
          } else {
            const keep = findPartialSuffix(pending, CLOSE_TAG);
            pending = keep > 0 ? pending.slice(-keep) : '';
            break;
          }
        } else {
          const openIdx = pending.indexOf(OPEN_TAG);
          if (openIdx !== -1) {
            output += pending.slice(0, openIdx);
            pending = pending.slice(openIdx + OPEN_TAG.length);
            inThink = true;
          } else {
            const keep = findPartialSuffix(pending, OPEN_TAG);
            if (keep > 0) {
              output += pending.slice(0, -keep);
              pending = pending.slice(-keep);
            } else {
              output += pending;
              pending = '';
            }
            break;
          }
        }
      }

      return output;
    },
    flush() {
      if (inThink) {
        pending = '';
        return '';
      }
      const rest = pending;
      pending = '';
      return rest;
    },
  };
}

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

async function fetchUpstreamCompletion({ prompt, model, stream, useReasoningEffort, signal }) {
  const payload = {
    model,
    messages: [{ role: 'user', content: prompt }],
    stream,
    max_tokens: AI_MAX_TOKENS,
    temperature: AI_TEMPERATURE,
  };

  if (useReasoningEffort && AI_REASONING_EFFORT) {
    payload.reasoning_effort = AI_REASONING_EFFORT;
  }

  return fetch(`${AI_API_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...buildAuthHeaders(),
    },
    body: JSON.stringify(payload),
    signal,
  });
}

async function openUpstreamCompletion({ prompt, stream, signal }) {
  const model = await resolveModelName(signal);
  let useReasoningEffort = supportsReasoningEffort;

  for (let attempt = 0; attempt <= MAX_429_RETRIES; attempt++) {
    let response = await fetchUpstreamCompletion({
      prompt,
      model,
      stream,
      useReasoningEffort,
      signal,
    });

    // If upstream rejects reasoning_effort, fall back to standard OpenAI payload.
    if ((response.status === 400 || response.status === 422) && useReasoningEffort) {
      supportsReasoningEffort = false;
      useReasoningEffort = false;
      response = await fetchUpstreamCompletion({
        prompt,
        model,
        stream,
        useReasoningEffort: false,
        signal,
      });
    }

    if (response.status === 429 && attempt < MAX_429_RETRIES) {
      const retryAfterSec = Number.parseFloat(response.headers.get('retry-after') || '1');
      const delayMs = Math.min(4000, Math.max(500, (Number.isFinite(retryAfterSec) ? retryAfterSec : 1) * 1000));
      await sleep(delayMs, signal);
      continue;
    }

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`AI API error: ${response.status} ${response.statusText}${errText ? ` - ${errText}` : ''}`);
    }

    return response;
  }

  throw new Error('AI API error: 429 Too Many Requests');
}

function writeSseEvent(res, payload) {
  if (res.writableEnded || res.destroyed) return;
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

async function streamAiResponse({ prompt, res, signal }) {
  const cached = getCachedResponse(prompt);
  if (cached) {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
    writeSseEvent(res, { delta: cached });
    writeSseEvent(res, { done: true, text: cached });
    res.end();
    return;
  }

  const upstream = await openUpstreamCompletion({ prompt, stream: true, signal });
  const contentType = upstream.headers.get('content-type') || '';

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  // Fallback if upstream ignored stream: true and returned JSON
  if (!contentType.includes('text/event-stream') || !upstream.body) {
    const data = await upstream.json();
    const firstChoice = data.choices?.[0];
    const rawText = typeof firstChoice?.message?.content === 'string'
      ? firstChoice.message.content
      : (typeof firstChoice?.text === 'string' ? firstChoice.text : '');
    const aiText = stripThinkingTags(rawText);
    if (!aiText) {
      throw new Error('Empty response from AI API.');
    }
    setCachedResponse(prompt, aiText);
    writeSseEvent(res, { delta: aiText });
    writeSseEvent(res, { done: true, text: aiText });
    res.end();
    return;
  }

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  const thinkFilter = createThinkTagFilter();
  let sseBuffer = '';
  let fullText = '';
  let leadingTrimmed = false;

  const emitChunk = (rawChunk) => {
    let filtered = thinkFilter.push(rawChunk);
    if (!filtered) return;
    if (!leadingTrimmed) {
      filtered = filtered.replace(/^\s+/, '');
      if (!filtered) return;
      leadingTrimmed = true;
    }
    fullText += filtered;
    writeSseEvent(res, { delta: filtered });
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      sseBuffer += decoder.decode(value, { stream: true });

      const lines = sseBuffer.split(/\r?\n/);
      sseBuffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const dataStr = trimmed.slice(5).trim();
        if (!dataStr || dataStr === '[DONE]') continue;

        try {
          const parsed = JSON.parse(dataStr);
          const choice = parsed.choices?.[0];
          const deltaText = typeof choice?.delta?.content === 'string'
            ? choice.delta.content
            : (typeof choice?.text === 'string' ? choice.text : '');
          if (deltaText) {
            emitChunk(deltaText);
          }
        } catch {
          // Ignore malformed SSE keep-alive lines
        }
      }
    }

    const tail = thinkFilter.flush();
    if (tail) {
      const cleanTail = leadingTrimmed ? tail : tail.replace(/^\s+/, '');
      if (cleanTail) {
        fullText += cleanTail;
        writeSseEvent(res, { delta: cleanTail });
      }
    }

    const finalText = fullText.trim();
    if (!finalText) {
      writeSseEvent(res, { error: 'Empty response from AI API.' });
      res.end();
      return;
    }

    setCachedResponse(prompt, finalText);
    writeSseEvent(res, { done: true, text: finalText });
    res.end();
  } finally {
    reader.releaseLock();
  }
}

async function requestAiCompletionJson(prompt, signal) {
  const cached = getCachedResponse(prompt);
  if (cached) return cached;

  const response = await openUpstreamCompletion({ prompt, stream: false, signal });
  const data = await response.json();
  const firstChoice = data.choices?.[0];
  const rawText = typeof firstChoice?.message?.content === 'string'
    ? firstChoice.message.content
    : (typeof firstChoice?.text === 'string' ? firstChoice.text : '');

  const aiText = stripThinkingTags(rawText);
  if (!aiText) {
    throw new Error('Empty response from AI API.');
  }

  setCachedResponse(prompt, aiText);
  return aiText;
}

function aiInterpretMiddleware(req, res, next) {
  if (req.method !== 'POST') {
    next();
    return;
  }

  let body = '';
  let settled = false;
  const upstreamController = new AbortController();

  const sendJson = (statusCode, payload) => {
    if (settled || res.writableEnded || res.headersSent) return;
    settled = true;
    res.statusCode = statusCode;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(payload));
  };

  const abortUpstream = () => {
    settled = true;
    if (!upstreamController.signal.aborted) {
      upstreamController.abort();
    }
  };

  req.on('aborted', abortUpstream);
  res.on('close', () => {
    if (!res.writableEnded) {
      abortUpstream();
    }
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

      const wantsStream = Boolean(data.stream);
      if (wantsStream) {
        await streamAiResponse({
          prompt: data.prompt,
          res,
          signal: upstreamController.signal,
        });
        settled = true;
      } else {
        const aiText = await requestAiCompletionJson(data.prompt, upstreamController.signal);
        sendJson(200, { text: aiText });
      }
    } catch (err) {
      if (err.name === 'AbortError' || upstreamController.signal.aborted) {
        return;
      }
      const isJsonError = err instanceof SyntaxError;
      const message = isJsonError ? 'Invalid JSON request body.' : err.message;
      console.error('AI API Proxy Error:', err);
      if (res.headersSent) {
        writeSseEvent(res, { error: message });
        if (!res.writableEnded) res.end();
      } else {
        sendJson(isJsonError ? 400 : 500, { error: message });
      }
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
