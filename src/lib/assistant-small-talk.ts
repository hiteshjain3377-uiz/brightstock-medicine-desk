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
      /^(good\s+morning|morning|gm)(\s+(bisionn|assistant|there|friend|team))?$/,
    ],
    answer:
      "Good morning! Wishing you a bright, productive day ahead. How can I help you with your store today?",
  },
  {
    patterns: [
      /^(good\s+afternoon|afternoon)(\s+(bisionn|assistant|there|friend|team))?$/,
    ],
    answer:
      "Good afternoon! I hope your day is going smoothly so far. What can I help you with in your store?",
  },
  {
    patterns: [
      /^(good\s+evening|evening)(\s+(bisionn|assistant|there|friend|team))?$/,
    ],
    answer:
      "Good evening! I hope you've had a great day at the store. How can I assist you right now?",
  },
  {
    patterns: [
      /^(hi+|hello+|hey+|helo+|hlo+|howdy|yo|namaste|hola|greetings|good\s+day)(\s+(there|bisionn|assistant|friend|team|all|everyone))?$/,
    ],
    answer:
      "Hello! Lovely to hear from you. I'm here whenever you need a hand with billing, stock, GST reports, or live store numbers—what would you like to do today?",
  },
  {
    patterns: [
      /^how\s+(are\s+you|r\s+u|are\s+u|is\s+everything|are\s+things)(\s+(doing|going))?(\s+today)?$/,
      /^how\s+(have\s+you\s+been|ve\s+you\s+been)$/,
      /^how\s+(is|s)\s+(your\s+day|life|work|it)(\s+going)?$/,
      /^how\s+do\s+you\s+do$/,
      /^(what\s*s|whats)\s+up$|^sup$|^wassup$/,
      /^(all\s+good|you\s+good|doing\s+(good|well|okay|ok)|are\s+you\s+(good|well|okay|ok))$/,
      /^(i\s+)?hope\s+(you\s+are|youre)\s+(doing\s+)?(well|good|great)$/,
    ],
    answer:
      "I'm doing wonderfully, thank you so much for asking! Always happy and ready to help you keep your pharmacy running smoothly. How is your day going, and what can I help you with?",
  },
  {
    patterns: [
      /^(i\s+am|im|doing|feeling)\s+(good|great|well|fine|awesome|fantastic|wonderful|happy|amazing|okay|ok|alright|not\s+bad)$/,
      /^(all\s+good\s+here|going\s+(well|great|good)|having\s+a\s+(good|great|wonderful)\s+day|pretty\s+(good|well))$/,
    ],
    answer:
      "That's wonderful to hear! I'm glad things are going well for you today. Whenever you're ready, just let me know if you'd like to check your orders, stock, or anything else.",
  },
  {
    patterns: [
      /^(i\s+am|im|feeling)\s+(tired|exhausted|busy|swamped|stressed|sleepy|worn\s+out)$/,
      /^(it\s+has\s+been\s+a\s+|its\s+been\s+a\s+|what\s+a\s+|having\s+a\s+)?(busy|long|tough|rough|hard|hectic)\s+day$/,
    ],
    answer:
      "It sounds like you've been working really hard today—please remember to take a breather when you can! Tell me what you need and I'll handle the quick lookups for you so your day feels a little lighter.",
  },
  {
    patterns: [
      /^who\s+(are\s+you|r\s+u)$/,
      /^what\s+(are\s+you|is\s+your\s+name|s\s+your\s+name)$/,
      /^whats\s+your\s+name$/,
      /^(tell\s+me\s+about\s+yourself|introduce\s+yourself)$/,
      /^are\s+you\s+(a\s+)?(bot|robot|human|person|real|assistant|ai)$/,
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
      /^who\s+(made|created|built|developed|designed)\s+(you|this)$/,
      /^where\s+(are\s+you\s+from|do\s+you\s+live|do\s+you\s+work)$/,
    ],
    answer:
      "I was built right into your Bisionn MEDIco workspace to be your dedicated pharmacy and store companion! I live right here in your dashboard, ready whenever you need a quick answer or live store summary.",
  },
  {
    patterns: [
      /^(do\s+you\s+(sleep|eat|rest|get\s+tired)|how\s+old\s+are\s+you|do\s+you\s+like\s+your\s+job)$/,
    ],
    answer:
      "I never need sleep or coffee, so I'm always awake and happy to help whenever your store is open! Helping you run your pharmacy smoothly is my favorite thing to do.",
  },
  {
    patterns: [
      /^(help|help\s+me|i\s+need\s+help|can\s+you\s+help(\s+me)?|assist\s+me|what\s+do\s+you\s+know|guide\s+me|where\s+do\s+i\s+start|im\s+new(\s+here)?|i\s+am\s+new(\s+here)?)$/,
    ],
    answer:
      "Of course, I'd be delighted to help! You can ask me how to use any feature—like POS billing, adding medicines, batch expiry, GST reports, or expenses—or ask for live store numbers like today's orders and low-stock alerts. Pick a quick question below or type anything you'd like to know!",
  },
  {
    patterns: [
      /^(are\s+you\s+there|anybody\s+there|anyone\s+there|ping|test|testing|just\s+testing|hello\s+there)$/,
    ],
    answer:
      "Yes, I'm right here and ready to help! Go ahead and ask me anything about your store, billing, inventory, or reports.",
  },
  {
    patterns: [
      /^(thank\s+you|thanks|thank\s+u|thx|thnx|tysm|ty|cheers)(\s+(so\s+much|very\s+much|a\s+lot|dear|bisionn|assistant))?$/,
      /^(much\s+appreciated|i\s+appreciate\s+(it|that)|appreciate\s+it)$/,
      /^(that\s+was\s+|you\s+are\s+|youre\s+|very\s+|so\s+)?(helpful|kind|sweet|awesome|great|amazing|wonderful|smart|clever|the\s+best|nice)$/,
      /^(good\s+job|well\s+done|nice\s+job|bravo|love\s+you|i\s+love\s+you)$/,
    ],
    answer:
      "You're very welcome! I'm really glad I could help. Please feel free to reach out anytime you need anything else for your store.",
  },
  {
    patterns: [
      /^(sorry|my\s+bad|excuse\s+me|pardon(\s+me)?|oops)$/,
    ],
    answer:
      "No worries at all! Take your time, and just let me know whenever you'd like help with anything.",
  },
  {
    patterns: [
      /^(have\s+a\s+(nice|good|great|wonderful|lovely)\s+(day|evening|night|weekend|one)|take\s+it\s+easy|stay\s+safe)$/,
    ],
    answer:
      "Thank you so much—wishing you a wonderful day ahead as well! I'll be right here whenever you need me.",
  },
  {
    patterns: [
      /^(tell\s+me\s+a\s+joke|make\s+me\s+laugh|say\s+something\s+funny|joke)$/,
    ],
    answer:
      "Here's a quick one for you: Why did the pharmacist cross the road? To check on the other *side* effects! Hope that brought a smile to your face—let me know how I can help with your store today.",
  },
  {
    patterns: [
      /^(motivate\s+me|inspire\s+me|give\s+me\s+a\s+quote|say\s+something\s+nice)$/,
    ],
    answer:
      "\"Every small act of care makes a big difference.\" Running a pharmacy takes real dedication, and you're doing great work for your community! Let me know if I can make your day any easier.",
  },
  {
    patterns: [
      /^(bye+|goodbye|good\s+bye|see\s+(you|ya)(\s+(soon|later|tomorrow))?|take\s+care|good\s+night|goodnight|gn|cya|ttyl|catch\s+you\s+later|talk\s+soon|signing\s+off)(\s+(for\s+now|soon|later))?$/,
    ],
    answer:
      "Goodbye, and take care! Wishing you a smooth and successful day ahead. I'll be right here whenever you need me.",
  },
  {
    patterns: [
      /^(ok+|okay|alright|all\s+right|got\s+it|understood|cool|sure|fine|sounds\s+good|yes|yeah|yep|yup|no\s+problem|np|all\s+set|thats\s+all|that\s+is\s+all|nothing\s+else|never\s+mind|nevermind)$/,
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
