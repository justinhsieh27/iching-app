const SESSION_STORAGE_KEY = 'iching_divination_session_v1';
const LANGUAGE_STORAGE_KEY = 'iching_language_v1';

const VALID_LINE_VALUES = new Set([6, 7, 8, 9]);
const VALID_LANGUAGES = new Set(['en', 'zh-TW']);

export const DEFAULT_GAME_STATE = {
  lines: [],
  currentStalks: 49,
  changeCount: 0,
  history: [],
};

export const DEFAULT_SESSION_STATE = {
  isStarted: false,
  question: '',
  gameState: DEFAULT_GAME_STATE,
  aiResults: {},
};

function getStorage() {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function sanitizeGameState(raw) {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_GAME_STATE };
  }

  const lines = Array.isArray(raw.lines)
    ? raw.lines.filter((v) => VALID_LINE_VALUES.has(v)).slice(0, 6)
    : [];

  const changeCount =
    Number.isInteger(raw.changeCount) && raw.changeCount >= 0 && raw.changeCount <= 2
      ? raw.changeCount
      : 0;

  const currentStalks =
    Number.isInteger(raw.currentStalks) && raw.currentStalks >= 1 && raw.currentStalks <= 49
      ? raw.currentStalks
      : 49;

  const history = Array.isArray(raw.history) ? raw.history : [];

  return {
    lines,
    currentStalks: lines.length >= 6 ? 49 : currentStalks,
    changeCount: lines.length >= 6 ? 0 : changeCount,
    history,
  };
}

function sanitizeAiResults(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }

  const sanitized = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof key === 'string' && typeof value === 'string' && value.trim().length > 0) {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

export function buildAiCacheKey({ language, lines, question }) {
  const safeLang = typeof language === 'string' ? language : 'zh-TW';
  const safeLines = Array.isArray(lines) ? lines.join(',') : '';
  const safeQuestion = typeof question === 'string' ? question.trim() : '';
  return `${safeLang}|${safeLines}|${safeQuestion}`;
}

export function loadSessionState() {
  const storage = getStorage();
  if (!storage) {
    return {
      ...DEFAULT_SESSION_STATE,
      gameState: { ...DEFAULT_GAME_STATE },
      aiResults: {},
    };
  }

  try {
    const raw = storage.getItem(SESSION_STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_SESSION_STATE,
        gameState: { ...DEFAULT_GAME_STATE },
        aiResults: {},
      };
    }

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return {
        ...DEFAULT_SESSION_STATE,
        gameState: { ...DEFAULT_GAME_STATE },
        aiResults: {},
      };
    }

    const gameState = sanitizeGameState(parsed.gameState);
    const hasProgress =
      gameState.lines.length > 0 ||
      gameState.changeCount > 0 ||
      gameState.currentStalks !== 49;

    return {
      isStarted: Boolean(parsed.isStarted) || hasProgress,
      question: typeof parsed.question === 'string' ? parsed.question : '',
      gameState,
      aiResults: sanitizeAiResults(parsed.aiResults),
    };
  } catch {
    return {
      ...DEFAULT_SESSION_STATE,
      gameState: { ...DEFAULT_GAME_STATE },
      aiResults: {},
    };
  }
}

export function saveSessionState(session) {
  const storage = getStorage();
  if (!storage) return;

  try {
    const payload = {
      isStarted: Boolean(session.isStarted),
      question: typeof session.question === 'string' ? session.question : '',
      gameState: sanitizeGameState(session.gameState),
      aiResults: sanitizeAiResults(session.aiResults),
    };
    storage.setItem(SESSION_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function clearSessionState() {
  const storage = getStorage();
  if (!storage) return;

  try {
    storage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function loadSavedLanguage() {
  const storage = getStorage();
  if (!storage) return null;

  try {
    const lang = storage.getItem(LANGUAGE_STORAGE_KEY);
    return VALID_LANGUAGES.has(lang) ? lang : null;
  } catch {
    return null;
  }
}

export function saveLanguage(lang) {
  const storage = getStorage();
  if (!storage || !VALID_LANGUAGES.has(lang)) return;

  try {
    storage.setItem(LANGUAGE_STORAGE_KEY, lang);
  } catch {
    // Ignore storage errors
  }
}
