export const AI_INTERPRET_ENDPOINT = '/iching/api/interpret';

export function buildInterpretationPrompt({ language, question, hexName, movingStr }) {
    if (language === 'en') {
        const subject = question ? `the question "${question}"` : 'this hexagram';
        return `You are an I Ching expert. Regarding ${subject}, the original hexagram is "${hexName}", and the moving lines are "${movingStr}". Please provide a brief, professional, and specific I Ching interpretation and advice in English.`;
    }

    const subject = question ? `問題：「${question}」` : '這個卦象';
    return `你在這裡是易經專家。針對${subject}，本卦為「${hexName}」，變爻為「${movingStr}」，請給出一段簡短、專業且具體的易經解析與建議。`;
}

export async function requestAiInterpretation({ prompt, signal, emptyResponseMessage }) {
    const response = await fetch(AI_INTERPRET_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
        signal,
    });

    if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `HTTP error ${response.status}`);
    }

    const data = await response.json();
    const aiText = typeof data.text === 'string' ? data.text.trim() : '';
    if (!aiText) {
        throw new Error(emptyResponseMessage || 'Empty response from AI service.');
    }

    return aiText;
}
