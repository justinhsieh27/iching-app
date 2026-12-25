export const AI_INTERPRET_ENDPOINT = '/iching/api/interpret';

export function buildInterpretationPrompt({
    language,
    question,
    hexName,
    movingStr,
    coreMeaning,
    movingLineDetails = [],
}) {
    if (language === 'en') {
        const subject = question ? `the question "${question}"` : 'this hexagram';
        const contextParts = [];
        if (coreMeaning) {
            contextParts.push(`Core meaning: ${coreMeaning}`);
        }
        if (movingLineDetails.length > 0) {
            contextParts.push(`Moving line texts:\n${movingLineDetails.map((d) => `- ${d}`).join('\n')}`);
        }
        const contextBlock = contextParts.length > 0 ? `\n${contextParts.join('\n')}\n` : '\n';

        return `You are a seasoned I Ching expert. For ${subject}, the original hexagram is "${hexName}", and the moving lines are "${movingStr}".${contextBlock}Provide a thorough, insightful, and practical interpretation in about 250–350 words with clear headings:
1. Overall Situation & Omen (connect the hexagram directly to the question)
2. Key Turning Points (interpret the moving lines, or the main judgment if none)
3. Opportunities & Risks to Watch
4. Concrete Actionable Advice (2–3 specific steps)
Start directly with the interpretation without any thinking process or <think> tags.`;
    }

    const subject = question ? `問題：「${question}」` : '這個卦象';
    const contextParts = [];
    if (coreMeaning) {
        contextParts.push(`本卦核心意涵：${coreMeaning}`);
    }
    if (movingLineDetails.length > 0) {
        contextParts.push(`變爻爻辭參考：\n${movingLineDetails.map((d) => `- ${d}`).join('\n')}`);
    }
    const contextBlock = contextParts.length > 0 ? `\n${contextParts.join('\n')}\n` : '\n';

    return `你是資深易經解卦專家。針對${subject}，本卦為「${hexName}」，變爻為「${movingStr}」。${contextBlock}請給出深入、專業且具體實用的解析（約 350–500 字），依序分為四個段落：
1. 卦象總論與局勢判斷（緊扣所問之事，說明目前趨勢與吉凶）
2. 變爻與關鍵轉折（若有變爻，逐一解析其啟示；若無變爻，深入解讀本卦卦辭重點）
3. 優勢與潛在風險提醒（點出有利條件與需避開的盲點）
4. 具體行動建議（給出 2–3 項明確、可執行的做法）
請直接開始解析，不要輸出思考過程或 <think> 標籤。`;
}

export async function requestAiInterpretation({ prompt, signal, emptyResponseMessage, onDelta }) {
    const response = await fetch(AI_INTERPRET_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, stream: true }),
        signal,
    });

    if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `HTTP error ${response.status}`);
    }

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('text/event-stream') || !response.body) {
        const data = await response.json();
        const aiText = typeof data.text === 'string' ? data.text.trim() : '';
        if (!aiText) {
            throw new Error(emptyResponseMessage || 'Empty response from AI service.');
        }
        onDelta?.(aiText);
        return aiText;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let accumulated = '';
    let finalText = '';

    try {
        while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });

            const lines = buffer.split(/\r?\n/);
            buffer = lines.pop() || '';

            for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed.startsWith('data:')) continue;
                const dataStr = trimmed.slice(5).trim();
                if (!dataStr || dataStr === '[DONE]') continue;

                let payload;
                try {
                    payload = JSON.parse(dataStr);
                } catch {
                    continue;
                }

                if (payload.error) {
                    throw new Error(payload.error);
                }
                if (typeof payload.delta === 'string' && payload.delta.length > 0) {
                    accumulated += payload.delta;
                    onDelta?.(accumulated);
                }
                if (payload.done && typeof payload.text === 'string') {
                    finalText = payload.text.trim();
                }
            }
        }
    } finally {
        reader.releaseLock();
    }

    const aiText = (finalText || accumulated).trim();
    if (!aiText) {
        throw new Error(emptyResponseMessage || 'Empty response from AI service.');
    }

    return aiText;
}
