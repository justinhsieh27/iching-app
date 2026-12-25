import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { loadSavedLanguage, saveLanguage } from './lib/storage';

// Translations
const resources = {
  en: {
    translation: {
      "app": {
        "title": "I Ching",
        "subtitle": "The Book of Changes",
        "status": "Line {{line}} • Change {{change}}/3",
        "complete": "Complete",
        "askQuestion": "What would you like to divine?",
        "questionPlaceholder": "e.g., Will tomorrow's interview go well?",
        "startDivination": "Start Divination"
      },
      "control": {
        "reset": "Reset",
        "title": "The 50 Stalks",
        "descFirst": "First, one is removed (Taiji). 49 remain.",
        "descRemaining": "{{count}} stalks remaining.",
        "instruction": "Click the pile to divide them (Left vs Right).",
        "splitHere": "Split Here"
      },
      "generation": {
        "title": "Hexagram Formation",
        "generating": "Generating Line {{line}}...",
        "stalks": "(Stalks: {{count}})",
        "complete": "Hexagram Complete!"
      },
      "result": {
        "empty": "Complete the hexagram to see the prophecy.",
        "questionAsked": "Question Asked",
        "hexagramResult": "Hexagram Result",
        "originalHexagram": "Original Hexagram",
        "movingLines": "Moving Lines",
        "noMovingLines": "None (Focus on Original Hexagram's Judgment)",
        "aiAnalysis": "AI Analysis",
        "analyzing": "Analyzing...",
        "downloadResult": "Download Report",
        "keywords": "Keywords",
        "coreMeaning": "Core Meaning",
        "aspectHints": "Aspect Hints",
        "lineAnalysis": "Line Analysis",
        "career": "Career",
        "love": "Love",
        "health": "Health",
        "wealth": "Wealth",
        "lineFallback": "Line {{line}}",
        "emptyAiResponse": "The AI service returned an empty response.",
        "errorFetching": "Sorry, an error occurred while generating analysis: {{error}}"
      },
      "hexagrams": {
        "111111": "乾 (Qián) - The Creative",
        "000000": "坤 (Kūn) - The Receptive",
        "100010": "屯 (Zhūn) - Difficulty at the Beginning",
        "010001": "蒙 (Méng) - Youthful Folly",
        "111010": "需 (Xū) - Waiting",
        "010111": "訟 (Sòng) - Conflict",
        "010000": "師 (Shī) - The Army",
        "000010": "比 (Bǐ) - Holding Together",
        "111011": "小畜 (Xiǎo Chù) - The Taming Power of the Small",
        "110111": "履 (Lǚ) - Treading",
        "111000": "泰 (Tài) - Peace",
        "000111": "否 (Pǐ) - Standstill",
        "101111": "同人 (Tóng Rén) - Fellowship with Men",
        "111101": "大有 (Dà Yǒu) - Possession in Great Measure",
        "001000": "謙 (Qiān) - Modesty",
        "000100": "豫 (Yù) - Enthusiasm",
        "100110": "隨 (Suí) - Following",
        "011001": "蠱 (Gǔ) - Work on What Has Been Spoiled",
        "110000": "臨 (Lín) - Approach",
        "000011": "觀 (Guān) - Contemplation",
        "100101": "噬嗑 (Shì Kè) - Biting Through",
        "101001": "賁 (Bì) - Grace",
        "000001": "剝 (Bō) - Splitting Apart",
        "100000": "復 (Fù) - Return",
        "100111": "無妄 (Wú Wàng) - Innocence",
        "111001": "大畜 (Dà Chù) - The Taming Power of the Great",
        "100001": "頤 (Yí) - The Corners of the Mouth",
        "011110": "大過 (Dà Guò) - Preponderance of the Great",
        "010010": "坎 (Kǎn) - The Abysmal (Water)",
        "101101": "離 (Lí) - The Clinging (Fire)",
        "001110": "咸 (Xián) - Influence",
        "011100": "恆 (Héng) - Duration",
        "001111": "遯 (Dùn) - Retreat",
        "111100": "大壯 (Dà Zhuàng) - The Power of the Great",
        "000101": "晉 (Jìn) - Progress",
        "101000": "明夷 (Míng Yí) - Darkening of the Light",
        "101011": "家人 (Jiā Rén) - The Family",
        "110101": "睽 (Kuí) - Opposition",
        "001010": "蹇 (Jiǎn) - Obstruction",
        "010100": "解 (Xiè) - Deliverance",
        "110001": "損 (Sǔn) - Decrease",
        "100011": "益 (Yì) - Increase",
        "111110": "夬 (Guài) - Break-through",
        "011111": "姤 (Gòu) - Coming to Meet",
        "000110": "萃 (Cuì) - Gathering Together",
        "011000": "升 (Shēng) - Pushing Upward",
        "010110": "困 (Kùn) - Oppression",
        "011010": "井 (Jǐng) - The Well",
        "101110": "革 (Gé) - Revolution",
        "011101": "鼎 (Dǐng) - The Cauldron",
        "100100": "震 (Zhèn) - The Arousing (Thunder)",
        "001001": "艮 (Gèn) - Keeping Still (Mountain)",
        "001011": "漸 (Jiàn) - Development",
        "110100": "歸妹 (Guī Mèi) - The Marrying Maiden",
        "101100": "豐 (Fēng) - Abundance",
        "001101": "旅 (Lǚ) - The Wanderer",
        "011011": "巽 (Xùn) - The Gentle (Wind)",
        "110110": "兌 (Duì) - The Joyous (Lake)",
        "010011": "渙 (Huàn) - Dispersion",
        "110010": "節 (Jié) - Limitation",
        "110011": "中孚 (Zhōng Fú) - Inner Truth",
        "001100": "小過 (Xiǎo Guò) - Preponderance of the Small",
        "101010": "既濟 (Jì Jì) - After Completion",
        "010101": "未濟 (Wèi Jì) - Before Completion",
        "unknown": "Unknown Hexagram"
      }
    }
  },
  "zh-TW": {
    translation: {
      "app": {
        "title": "易經",
        "subtitle": "大衍之數",
        "status": "第 {{line}} 爻 • 第 {{change}}/3 變",
        "complete": "完成",
        "askQuestion": "請問您想占卜什麼？",
        "questionPlaceholder": "例如：明天的面試會順利嗎？",
        "startDivination": "開始起卦"
      },
      "control": {
        "reset": "重置",
        "title": "五十蓍草",
        "descFirst": "首先，取出一根（太極）。剩餘 49 根。",
        "descRemaining": "剩餘 {{count}} 根蓍草。",
        "instruction": "點擊草堆將其一分為二（左與右）。",
        "splitHere": "在此分開"
      },
      "generation": {
        "title": "演卦",
        "generating": "正在生成第 {{line}} 爻...",
        "stalks": "(蓍草: {{count}})",
        "complete": "本卦生成完畢！"
      },
      "result": {
        "empty": "完成排卦以顯示卦辭。",
        "questionAsked": "所問之事",
        "hexagramResult": "卦象",
        "originalHexagram": "本卦",
        "movingLines": "變爻",
        "noMovingLines": "無（以本卦卦辭為主）",
        "aiAnalysis": "AI 解析",
        "analyzing": "解析中...",
        "downloadResult": "下載占卦結果",
        "keywords": "卦辭關鍵字",
        "coreMeaning": "核心意涵",
        "aspectHints": "各面向提示",
        "lineAnalysis": "六爻解析",
        "career": "事業",
        "love": "感情",
        "health": "健康",
        "wealth": "財運",
        "lineFallback": "第 {{line}} 爻",
        "emptyAiResponse": "AI 服務回傳空白結果。",
        "errorFetching": "抱歉，AI 產生解析時發生錯誤：{{error}}"
      },
      "hexagrams": {
        "111111": "乾 - 剛健中正",
        "000000": "坤 - 柔順伸展",
        "100010": "屯 - 萬物始生",
        "010001": "蒙 - 啟蒙發奮",
        "111010": "需 - 守正待機",
        "010111": "訟 - 慎爭戒訟",
        "010000": "師 - 順勢度勢",
        "000010": "比 - 誠信團結",
        "111011": "小畜 - 蓄養待進",
        "110111": "履 - 腳踏實地",
        "111000": "泰 - 陰陽交媾",
        "000111": "否 - 陰陽不交",
        "101111": "同人 - 上下和同",
        "111101": "大有 - 順天依時",
        "001000": "謙 - 內高外低",
        "000100": "豫 - 順時應變",
        "100110": "隨 - 隨時變通",
        "011001": "蠱 - 振乏起衰",
        "110000": "臨 - 施恩布德",
        "000011": "觀 - 觀下瞻上",
        "100101": "噬嗑 - 咬折除梗",
        "101001": "賁 - 飾外揚質",
        "000001": "剝 - 剝落衰敗",
        "100000": "復 - 陽氣復辟",
        "100111": "無妄 - 順乎自然",
        "111001": "大畜 - 止而不止",
        "100001": "頤 - 純正以養",
        "011110": "大過 - 行事非凡",
        "010010": "坎 - 重重險陷",
        "101101": "離 - 附龢依託",
        "001110": "咸 - 感應溝通",
        "011100": "恆 - 恆心有成",
        "001111": "遯 - 遁世救道",
        "111100": "大壯 - 壯者當正",
        "000101": "晉 - 求進發展",
        "101000": "明夷 - 晦暗之初",
        "101011": "家人 - 誠威治業",
        "110101": "睽 - 異中求同",
        "001010": "蹇 - 險阻在前",
        "010100": "解 - 柔道致治",
        "110001": "損 - 損己利人",
        "100011": "益 - 損上益下",
        "111110": "夬 - 決而能和",
        "011111": "姤 - 遇而不遇",
        "000110": "萃 - 薈萃聚集",
        "011000": "升 - 柔弱而進",
        "010110": "困 - 困厄之極",
        "011010": "井 - 求泉引水",
        "101110": "革 - 順天應人",
        "011101": "鼎 - 穩重之寶",
        "100100": "震 - 臨危不亂",
        "001001": "艮 - 靜而有制",
        "001011": "漸 - 漸行漸進",
        "110100": "歸妹 - 違理必敗",
        "101100": "豐 - 豐盛偉大",
        "001101": "旅 - 依附喪志",
        "011011": "巽 - 隨順乘勢",
        "110110": "兌 - 和悅人心",
        "010011": "渙 - 拯救渙散",
        "110010": "節 - 萬物有節",
        "110011": "中孚 - 誠信和順",
        "001100": "小過 - 過而留滯",
        "101010": "既濟 - 功德完滿",
        "010101": "未濟 - 事業未竟",
        "unknown": "未知的卦象"
      }
    }
  }
};

i18n
  .use(initReactI18next) // passes i18n down to react-i18next
  .init({
    resources,
    lng: loadSavedLanguage() || "zh-TW", // default language
    fallbackLng: "en",

    interpolation: {
      escapeValue: false // react already safes from xss
    }
  });

i18n.on('languageChanged', (lng) => {
  saveLanguage(lng);
});

export default i18n;
