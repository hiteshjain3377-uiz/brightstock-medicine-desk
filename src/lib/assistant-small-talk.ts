export interface SmallTalkMatch {
  answer: string;
  followUps: string[];
}

const DEFAULT_FOLLOW_UPS = [
  "Show me today's orders",
  "Show low stock alerts",
  "How do I use POS?",
];

const normalizeSmallTalk = (raw: string): string =>
  raw
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const RULES: Array<{
  patterns: RegExp[];
  answer: string;
  followUps?: string[];
}> = [
  {
    patterns: [
      /^good\s+morning(\s+(bisionn|assistant|there|friend))?$/,
    ],
    answer:
      "Good morning! Wishing you a bright, productive day ahead. How can I help you with your store today?",
  },
  {
    patterns: [
      /^good\s+afternoon(\s+(bisionn|assistant|there|friend))?$/,
    ],
    answer:
      "Good afternoon! I hope your day is going smoothly so far. What can I help you with in your store?",
  },
  {
    patterns: [
      /^good\s+evening(\s+(bisionn|assistant|there|friend))?$/,
    ],
    answer:
      "Good evening! I hope you've had a great day at the store. How can I assist you right now?",
  },
  {
    patterns: [
      /^(hi+|hello+|hey+|helo+|hlo+|namaste|hola|greetings|good\s+day)(\s+(there|bisionn|assistant|friend|team))?$/,
    ],
    answer:
      "Hello! Lovely to hear from you. I'm here whenever you need a hand with billing, stock, GST reports, or live store numbers—what would you like to do today?",
  },
  {
    patterns: [
      /^how\s+(are\s+you|r\s+u|are\s+u|is\s+everything|are\s+things)(\s+(doing|going))?(\s+today)?$/,
      /^how\s+(is|s)\s+your\s+day(\s+going)?$/,
      /^how\s+(is|s)\s+it\s+going$/,
      /^how\s+do\s+you\s+do$/,
      /^(what\s*s|whats)\s+up$|^sup$/,
      /^(i\s+)?hope\s+(you\s+are|youre)\s+(doing\s+)?(well|good|great)$/,
    ],
    answer:
      "I'm doing wonderfully, thank you so much for asking! Always happy and ready to help you keep your pharmacy running smoothly. How is your day going, and what can I help you with?",
  },
  {
    patterns: [
      /^who\s+(are\s+you|r\s+u)$/,
      /^what\s+(are\s+you|is\s+your\s+name|s\s+your\s+name)$/,
      /^whats\s+your\s+name$/,
      /^(tell\s+me\s+about\s+yourself|introduce\s+yourself)$/,
      /^are\s+you\s+(a\s+)?(bot|robot|human|person|assistant|ai)$/,
      /^what\s+can\s+you\s+do(\s+for\s+me)?$/,
    ],
    answer:
      "I'm the **Bisionn Assistant**, your friendly store helper! I'm here to guide you through MEDIco's features—from POS billing, inventory, and batch expiry to GST reports and accountancy—and I can also pull up live summaries like today's bills, low-stock alerts, and revenue whenever you ask.",
    followUps: [
      "Show me today's orders",
      "How to use POS?",
      "What are my top selling items?",
    ],
  },
  {
    patterns: [
      /^(thank\s+you|thanks|thank\s+u|thx|thnx|tysm|ty)(\s+(so\s+much|very\s+much|a\s+lot|dear|bisionn|assistant))?$/,
      /^(much\s+appreciated|i\s+appreciate\s+(it|that)|appreciate\s+it)$/,
      /^(that\s+was\s+|you\s+are\s+|very\s+)?(helpful|kind|sweet|awesome|great|amazing|wonderful)$/,
      /^(good\s+job|well\s+done|nice\s+job)$/,
    ],
    answer:
      "You're very welcome! I'm really glad I could help. Please feel free to reach out anytime you need anything else for your store.",
  },
  {
    patterns: [
      /^(sorry|my\s+bad|excuse\s+me|pardon(\s+me)?)$/,
    ],
    answer:
      "No worries at all! Take your time, and just let me know whenever you'd like help with anything.",
  },
  {
    patterns: [
      /^(bye+|goodbye|good\s+bye|see\s+(you|ya)|take\s+care|good\s+night|goodnight|cya|ttyl)(\s+(for\s+now|soon|later))?$/,
    ],
    answer:
      "Goodbye, and take care! Wishing you a smooth and successful day ahead. I'll be right here whenever you need me.",
  },
  {
    patterns: [
      /^(ok+|okay|alright|all\s+right|got\s+it|understood|cool|sure|fine|sounds\s+good)$/,
    ],
    answer:
      "Sounds good! Just let me know whenever you'd like to check something or need a hand.",
  },
];

export function matchSmallTalk(query: string): SmallTalkMatch | null {
  const normalized = normalizeSmallTalk(query);
  if (!normalized) return null;

  for (const rule of RULES) {
    if (rule.patterns.some((pattern) => pattern.test(normalized))) {
      return {
        answer: rule.answer,
        followUps: rule.followUps ?? DEFAULT_FOLLOW_UPS,
      };
    }
  }
  return null;
}
