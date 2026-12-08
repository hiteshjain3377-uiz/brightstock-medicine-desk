export interface SmallTalkMatch {
  answer: string;
  followUps: string[];
}

const DEFAULT_FOLLOW_UPS = [
  "Show me today's orders",
  "Show low stock alerts",
  "How do I use POS?",
];

// Never intercept queries that contain real store/pharmacy/software keywords
const DOMAIN_GUARD =
  /\b(order|orders|bill|bills|billing|invoice|invoices|stock|inventory|medicine|medicines|med|meds|gst|cgst|sgst|igst|gstr|itc|pos|customer|customers|khata|dues|wallet|expiry|expired|batch|batches|report|reports|expense|expenses|vendor|vendors|purchase|purchases|print|printer|barcode|qr|upi|cash|register|counter|counters|discount|discounts|promo|promotion|promotions|combo|combos|subscription|plan|plans|setting|settings|staff|login|logout|password|export|excel|csv|pdf|upload|template|return|returns|refund|tax|profit|loss|pnl|balance|sheet|drug|license|pharmacy|store|shop|price|mrp|margin|sale|sales|revenue|analytics|catalog|category|categories|variant|variants|modifier|modifiers|stamp|loyalty|membership|whatsapp|bluetooth|rawbt|offline|sync|delete|deleted|audit|reservation|table|tables|token|kot|hsn|fefo|restock|dead|slow)\b/i;

const CONTRACTION_MAP: Array<[RegExp, string]> = [
  [/\bi'?m\b/g, "i am"],
  [/\byou'?re\b/g, "you are"],
  [/\bwe'?re\b/g, "we are"],
  [/\bthey'?re\b/g, "they are"],
  [/\bhe'?s\b/g, "he is"],
  [/\bshe'?s\b/g, "she is"],
  [/\bit'?s\b/g, "it is"],
  [/\bthat'?s\b/g, "that is"],
  [/\bwhat'?s\b/g, "what is"],
  [/\bwho'?s\b/g, "who is"],
  [/\bhow'?s\b/g, "how is"],
  [/\bwhere'?s\b/g, "where is"],
  [/\bi'?ve\b/g, "i have"],
  [/\byou'?ve\b/g, "you have"],
  [/\bi'?ll\b/g, "i will"],
  [/\byou'?ll\b/g, "you will"],
  [/\bcan'?t\b/g, "can not"],
  [/\bdon'?t\b/g, "do not"],
  [/\bdidn'?t\b/g, "did not"],
  [/\bwon'?t\b/g, "will not"],
  [/\bisn'?t\b/g, "is not"],
  [/\baren'?t\b/g, "are not"],
  [/\br\s+u\b/g, "are you"],
  [/\bu\b/g, "you"],
  [/\bur\b/g, "your"],
  [/\bthx\b|\bthnx\b|\btysm\b|\bty\b/g, "thank you"],
  [/\bpls\b|\bplz\b/g, "please"],
  [/\bgm\b/g, "good morning"],
  [/\bgn\b/g, "good night"],
  [/\bgd\b/g, "good day"],
  [/\bbrb\b/g, "be right back"],
  [/\bnp\b/g, "no problem"],
];

const VOCATIVES =
  /\b(bisionn|medico|assistant|bot|buddy|pal|friend|mate|dear|sir|maam|madam|bro|dude|team|there|please|kindly)\b/g;

const LEADING_GREETING =
  /^(hi+|hello+|hey+|helo+|hlo+|howdy|yo|namaste|namaskar|hola|greetings|good\s+(morning|afternoon|evening|day))\s+/;

const SMALL_TALK_TYPO_MAP: Record<string, string> = {
  // Greetings & time of day
  "helo": "hello", "helllo": "hello", "helloo": "hello", "hllo": "hello", "hallo": "hello",
  "hlo": "hello", "heloo": "hello", "ello": "hello", "hii": "hi", "hiii": "hi", "hy": "hi",
  "hyy": "hi", "hye": "hey", "heyy": "hey", "heyyy": "hey", "hay": "hey",
  "howdyy": "howdy", "howdi": "howdy", "namstey": "namaste", "namste": "namaste",
  "nmaste": "namaste", "namasthe": "namaste", "namaskaram": "namaskar", "nmaskar": "namaskar",
  "greetngs": "greetings", "grettings": "greetings", "gretings": "greetings",
  "gud": "good", "goood": "good", "gudd": "good", "gd": "good", "godd": "good",
  "mornig": "morning", "mornng": "morning", "mrng": "morning", "morng": "morning",
  "mornin": "morning", "mroning": "morning", "monring": "morning", "mrning": "morning",
  "afternon": "afternoon", "aftrnoon": "afternoon", "afternooon": "afternoon", "afternun": "afternoon", "aftnoon": "afternoon",
  "evning": "evening", "evng": "evening", "evenin": "evening", "evenng": "evening", "evnng": "evening",
  "nite": "night", "nigt": "night", "nigth": "night", "nght": "night", "ni8": "night",
  "wkend": "weekend", "weeknd": "weekend", "wekend": "weekend",
  "hapy": "happy", "happpy": "happy", "hppy": "happy",
  "mondy": "monday", "mnday": "monday", "tuesdy": "tuesday", "tusday": "tuesday",
  "wednesdy": "wednesday", "wensday": "wednesday", "wednsday": "wednesday",
  "thursdy": "thursday", "thrsday": "thursday", "fridy": "friday", "fryday": "friday",
  "saturdy": "saturday", "satrday": "saturday", "sundy": "sunday", "snday": "sunday",

  // Questions & pronouns
  "hwo": "how", "hw": "how", "haw": "how", "hoew": "how", "howw": "how", "hov": "how",
  "r": "are", "ar": "are", "aer": "are", "aree": "are",
  "yuo": "you", "yu": "you", "youu": "you", "yoo": "you", "yaa": "you",
  "yur": "your", "yor": "your", "youre": "you are", "yourr": "your",
  "whu": "who", "wuo": "who", "whoo": "who", "hoo": "who",
  "wat": "what", "wht": "what", "waht": "what", "whta": "what", "watt": "what", "whatt": "what",
  "wher": "where", "whre": "where", "wehre": "where", "whr": "where",
  "whyy": "why", "y": "why", "whi": "why",
  "iss": "is", "iz": "is",
  "evrything": "everything", "everythng": "everything", "evrythng": "everything", "everthing": "everything",
  "thngs": "things", "tingz": "things", "tings": "things",
  "doin": "doing", "doign": "doing", "duing": "doing", "dooing": "doing",
  "goin": "going", "goign": "going", "giung": "going", "gooing": "going",
  "tody": "today", "todya": "today", "todai": "today", "2day": "today", "tdy": "today",
  "latelyy": "lately", "latly": "lately", "recntly": "recently", "recenty": "recently",
  "wasup": "wassup", "wazzup": "wassup", "watsup": "wassup", "suppp": "sup",
  "alrightt": "alright", "alrite": "alright", "alrigt": "alright", "alrigth": "alright", "alryt": "alright",
  "okey": "okay", "okie": "okay", "okies": "okay", "oky": "okay", "okk": "ok", "okkk": "ok",

  // Identity & capabilities
  "nam": "name", "nme": "name", "naem": "name", "namee": "name",
  "abt": "about", "abuot": "about", "abotu": "about", "abut": "about", "abaut": "about",
  "urself": "yourself", "yorself": "yourself", "yuorself": "yourself", "yourslf": "yourself",
  "introdce": "introduce", "introdue": "introduce", "introduc": "introduce",
  "robt": "robot", "robbot": "robot", "robott": "robot",
  "humn": "human", "huamn": "human", "humaan": "human",
  "persn": "person", "peson": "person", "prson": "person",
  "machne": "machine", "masheen": "machine", "machin": "machine",
  "asistant": "assistant", "assitant": "assistant", "asst": "assistant", "assistent": "assistant", "assstant": "assistant",
  "bision": "bisionn", "bissionn": "bisionn", "bisinn": "bisionn", "bisonn": "bisionn", "bizionn": "bisionn",
  "medco": "medico", "medioc": "medico", "mediko": "medico",
  "creatd": "created", "creted": "created", "creaed": "created",
  "bulit": "built", "biult": "built", "bild": "built",
  "devloped": "developed", "developd": "developed", "desgined": "designed", "designd": "designed",
  "wrk": "work", "wrok": "work", "wrking": "working", "workng": "working", "workin": "working",
  "langauge": "language", "langage": "language", "languge": "language", "lang": "language",
  "speek": "speak", "spak": "speak", "spek": "speak",
  "bday": "birthday", "birtday": "birthday", "birthdy": "birthday", "brithday": "birthday",
  "felings": "feelings", "fealings": "feelings", "feling": "feeling", "feelin": "feeling",
  "freinds": "friends", "frends": "friends", "frnds": "friends", "frnd": "friend",
  "famly": "family", "famlily": "family", "famliy": "family",
  "slep": "sleep", "sleap": "sleep", "sleepp": "sleep",

  // Mood, praise & feelings
  "gr8": "great", "gret": "great", "grate": "great", "graet": "great", "greeat": "great",
  "awesom": "awesome", "awsome": "awesome", "awsum": "awesome", "awsm": "awesome", "awsme": "awesome",
  "fantstic": "fantastic", "fntastic": "fantastic", "fantastc": "fantastic", "fntstc": "fantastic",
  "wondeful": "wonderful", "wonderfull": "wonderful", "wnderful": "wonderful", "wondrful": "wonderful",
  "amzing": "amazing", "amazng": "amazing", "amazin": "amazing", "amaising": "amazing",
  "excelent": "excellent", "excellnt": "excellent", "exelent": "excellent", "excellant": "excellent",
  "briliant": "brilliant", "brillant": "brilliant", "brillaint": "brilliant",
  "genuis": "genius", "genious": "genius", "jenius": "genius",
  "helpfull": "helpful", "helful": "helpful", "hlepful": "helpful", "hlpful": "helpful",
  "usefull": "useful", "usfull": "useful", "usefl": "useful",
  "coool": "cool", "kool": "cool", "kul": "cool",
  "nicee": "nice", "nyce": "nice", "nyc": "nice",
  "lovly": "lovely", "luvely": "lovely", "lovley": "lovely",
  "fien": "fine", "fne": "fine", "fiine": "fine",
  "welll": "well", "wel": "well",
  "blesed": "blessed", "blessd": "blessed",
  "exited": "excited", "exicted": "excited", "exctied": "excited",
  "tirde": "tired", "tierd": "tired", "tyred": "tired", "tird": "tired",
  "exhusted": "exhausted", "exahusted": "exhausted", "exhaused": "exhausted",
  "busyy": "busy", "bussy": "busy", "bsuy": "busy", "bzy": "busy",
  "strssed": "stressed", "stresed": "stressed", "strest": "stressed",
  "slepy": "sleepy", "slpy": "sleepy", "sleppy": "sleepy",
  "borred": "bored", "bord": "bored", "boored": "bored",
  "overwhelmd": "overwhelmed", "overwelmed": "overwhelmed",
  "hecticc": "hectic", "hektic": "hectic",
  "headach": "headache", "hedache": "headache", "headche": "headache",

  // Gratitude & apologies
  "thnak": "thank", "tahnk": "thank", "thnk": "thank", "tank": "thank", "thnx": "thanks",
  "thnks": "thanks", "thnaks": "thanks", "thanx": "thanks", "thanxs": "thanks", "tanks": "thanks",
  "thanku": "thank you", "thnku": "thank you", "thankyou": "thank you", "tq": "thank you", "ty": "thank you", "tysm": "thank you",
  "apreciate": "appreciate", "apprecite": "appreciate", "appeciate": "appreciate", "apprieciate": "appreciate",
  "apreciated": "appreciated", "apprecited": "appreciated",
  "gratefull": "grateful", "gratful": "grateful", "greatful": "grateful",
  "lifesavr": "lifesaver", "lifsaver": "lifesaver",
  "sory": "sorry", "sorri": "sorry", "srry": "sorry", "sry": "sorry", "sorrry": "sorry", "soory": "sorry",
  "exuse": "excuse", "excse": "excuse", "excuze": "excuse",
  "pardn": "pardon", "pardin": "pardon", "prdon": "pardon",
  "apologes": "apologies", "apologis": "apologies", "apologys": "apologies",
  "forgiv": "forgive", "forgv": "forgive",
  "oopss": "oops", "opps": "oops", "ops": "oops",

  // Help, presence & clarification
  "hlep": "help", "halp": "help", "hepl": "help", "helpp": "help", "hlp": "help",
  "asist": "assist", "asisst": "assist", "assit": "assist",
  "pls": "please", "plz": "please", "pleas": "please", "pleese": "please", "plss": "please", "plse": "please",
  "kndly": "kindly", "kindy": "kindly",
  "understnd": "understand", "undrstand": "understand", "undestand": "understand", "understad": "understand",
  "confusd": "confused", "confuzed": "confused", "cnfsed": "confused",
  "expln": "explain", "explian": "explain", "explan": "explain",
  "smply": "simply", "simpy": "simply",
  "repat": "repeat", "repeet": "repeat", "repaet": "repeat",
  "anybdy": "anybody", "anybodi": "anybody", "anyon": "anyone", "any1": "anyone",
  "ther": "there", "thre": "there", "thare": "there",
  "heer": "hear", "haer": "hear",
  "testin": "testing", "tsting": "testing", "testt": "test", "tst": "test",
  "pign": "ping", "pnig": "ping",

  // Jokes, motivation, weather & breaks
  "jok": "joke", "joks": "joke", "jokes": "joke", "joek": "joke", "jokee": "joke",
  "funy": "funny", "funni": "funny", "funyy": "funny",
  "laff": "laugh", "lagh": "laugh", "luagh": "laugh",
  "motvate": "motivate", "motivte": "motivate", "motivatee": "motivate",
  "inspre": "inspire", "inspier": "inspire", "inspirre": "inspire",
  "qoute": "quote", "quot": "quote", "qote": "quote",
  "intresting": "interesting", "intersting": "interesting", "intrestng": "interesting",
  "positve": "positive", "postive": "positive", "posetive": "positive",
  "wether": "weather", "wheather": "weather", "weathr": "weather", "waether": "weather",
  "raning": "raining", "rainng": "raining", "rainin": "raining",
  "suny": "sunny", "sunyy": "sunny",
  "cofee": "coffee", "coffe": "coffee", "koffee": "coffee", "cofe": "coffee",
  "teaa": "tea", "chaii": "chai", "chay": "chai",
  "brekfast": "breakfast", "breakfst": "breakfast", "brkfast": "breakfast",
  "luch": "lunch", "lunc": "lunch", "lnch": "lunch",
  "dinr": "dinner", "diner": "dinner", "dinnr": "dinner",
  "brek": "break", "braek": "break", "breka": "break",

  // Farewells & closings
  "byee": "bye", "byeee": "bye", "by": "bye", "bai": "bye",
  "goodby": "goodbye", "godbye": "goodbye", "gudbye": "goodbye", "goodbyee": "goodbye", "gdbye": "goodbye",
  "seeya": "see ya", "cyya": "cya", "cyu": "cya",
  "tomorow": "tomorrow", "tommorow": "tomorrow", "tmrw": "tomorrow", "tmr": "tomorrow", "2moro": "tomorrow",
  "latr": "later", "l8r": "later", "laterr": "later",
  "sooon": "soon", "sn": "soon",
  "leavng": "leaving", "leeving": "leaving", "leavin": "leaving",
  "undrstood": "understood", "undestood": "understood", "understud": "understood", "understod": "understood",
  "yess": "yes", "yeaa": "yeah", "yah": "yeah", "yupp": "yup", "yepp": "yep",
  "nop": "nope", "nopee": "nope",
  "nothng": "nothing", "nthng": "nothing", "nthing": "nothing",
  "nevmind": "nevermind", "nevrmind": "nevermind", "nvrmind": "nevermind", "nvm": "nevermind",
  "forgt": "forget", "frget": "forget",
  "dne": "done", "don": "done",
};

const normalizeSmallTalk = (raw: string): string => {
  let text = raw
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[^a-z0-9\s']/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  for (const [pattern, replacement] of CONTRACTION_MAP) {
    text = text.replace(pattern, replacement);
  }

  const cleaned = text.replace(/'/g, "").replace(/\s+/g, " ").trim();
  if (!cleaned) return "";

  const corrected = cleaned
    .split(" ")
    .flatMap((token) => {
      const collapsed = token.replace(/(.)\1{2,}/g, "$1");
      const mapped = SMALL_TALK_TYPO_MAP[token] ?? SMALL_TALK_TYPO_MAP[collapsed];
      return (mapped ?? collapsed).split(" ");
    })
    .filter(Boolean)
    .join(" ");

  return corrected;
};

const stripVocatives = (text: string): string =>
  text.replace(VOCATIVES, " ").replace(/\s+/g, " ").trim();

const pickReply = (replies: string[], seed: string): string => {
  if (replies.length === 1) return replies[0];
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return replies[hash % replies.length];
};

interface SmallTalkRule {
  patterns: RegExp[];
  answers: string[];
  followUps?: string[];
}

const RULES: SmallTalkRule[] = [
  // 1. Time-of-day greetings
  {
    patterns: [/^(good\s+morning|morning)$/],
    answers: [
      "Good morning! Wishing you a bright, productive day ahead. How can I help you with your store today?",
      "A very good morning to you! I hope your day starts smoothly. What would you like to check or set up today?",
    ],
  },
  {
    patterns: [/^(good\s+afternoon|afternoon)$/],
    answers: [
      "Good afternoon! I hope your day is going smoothly so far. What can I help you with in your store?",
      "Good afternoon! Wishing you a calm and steady afternoon at the counter. How can I assist you?",
    ],
  },
  {
    patterns: [/^(good\s+evening|evening)$/],
    answers: [
      "Good evening! I hope you've had a great day at the store. How can I assist you right now?",
      "Good evening! Wrapping up or still busy at the counter? Let me know how I can help.",
    ],
  },

  // 2. General & regional greetings
  {
    patterns: [
      /^(hi+|hello+|hey+|helo+|hlo+|howdy|yo|greetings|good\s+day|all|everyone)$/,
      /^(nice|good|great|lovely|pleased)\s+to\s+(meet|see)\s+you$/,
      /^long\s+time\s+no\s+see$/,
    ],
    answers: [
      "Hello! Lovely to hear from you. I'm here whenever you need a hand with billing, stock, GST reports, or live store numbers—what would you like to do today?",
      "Hi there! So glad you stopped by. Whether you need a quick how-to or live store numbers, I'm right here to help.",
    ],
  },
  {
    patterns: [/^(namaste|namaskar|namastey|pranam|sat\s+sri\s+akal|vanakkam|adaab|salaam)$/],
    answers: [
      "Namaste! Warm greetings to you. How can I help you manage your store today?",
      "Namaste! It's a pleasure to assist you. What would you like to check or work on today?",
    ],
  },
  {
    patterns: [/^(hola|bonjour|ciao|salut|konnichiwa|annyeong)$/],
    answers: [
      "Hello! Great to see you here. How can I help you with your store today?",
    ],
  },

  // 3. Festive & day-of-week wishes
  {
    patterns: [
      /^happy\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday|weekend|new\s+year|diwali|holi|eid|christmas|pongal|onam|navratri|festive\s+season)$/,
    ],
    answers: [
      "Thank you so much, and wishing you a wonderful, joyful time as well! Let me know whenever you need a hand with your store.",
    ],
  },

  // 4. Asking how the assistant is doing
  {
    patterns: [
      /^how\s+(are\s+you|is\s+everything|are\s+things)(\s+(doing|going))?(\s+(today|lately|recently))?$/,
      /^how\s+(have\s+you\s+been|do\s+you\s+do)$/,
      /^how\s+is\s+(your\s+day|life|work|it)(\s+going)?$/,
      /^(what\s+is\s+up|whats\s+up|sup|wassup|what\s+is\s+new|whats\s+new)$/,
      /^(all\s+good|you\s+good|doing\s+(good|well|okay|ok)|are\s+you\s+(good|well|okay|ok|busy))$/,
      /^(i\s+)?hope\s+you\s+are\s+(doing\s+)?(well|good|great|fine)$/,
    ],
    answers: [
      "I'm doing wonderfully, thank you so much for asking! Always happy and ready to help you keep your pharmacy running smoothly. How is your day going, and what can I help you with?",
      "I'm having a great day, thank you for asking! Everything here is running smoothly and I'm ready to help whenever you need. How are things going on your end?",
    ],
  },

  // 5. User sharing positive mood / good day
  {
    patterns: [
      /^(i\s+am|doing|feeling|everything\s+is|things\s+are)?\s*(good|great|well|fine|awesome|fantastic|wonderful|happy|amazing|okay|ok|alright|not\s+bad|pretty\s+good|super|blessed|excited)$/,
      /^(all\s+good\s+here|going\s+(well|great|good)|having\s+a\s+(good|great|wonderful|lovely|nice)\s+day|business\s+is\s+good)$/,
    ],
    answers: [
      "That's wonderful to hear! I'm glad things are going well for you today. Whenever you're ready, just let me know if you'd like to check your orders, stock, or anything else.",
      "So glad to hear that! Wishing you continued smooth sailing today. Let me know how I can help.",
    ],
  },

  // 6. User sharing tired / busy / tough day
  {
    patterns: [
      /^(i\s+am|doing|feeling)?\s*(tired|exhausted|busy|swamped|stressed|sleepy|worn\s+out|drained|overwhelmed|bored)$/,
      /^(it\s+has\s+been\s+a\s+|having\s+a\s+|what\s+a\s+)?(busy|long|tough|rough|hard|hectic|slow|bad)\s+day$/,
      /^(i\s+have\s+a\s+headache|not\s+feeling\s+(good|well|great)|need\s+(coffee|tea|chai|a\s+break))$/,
    ],
    answers: [
      "It sounds like you've been putting in a lot of effort today—please remember to take a short breather when you can! Tell me what you need and I'll handle the quick lookups for you so your day feels a little lighter.",
      "Take it easy on yourself! Running a store takes real energy. Let me do the heavy lifting for your reports, stock checks, or billing questions.",
    ],
  },

  // 7. Identity, origin & personality
  {
    patterns: [
      /^who\s+are\s+you$/,
      /^what\s+(are\s+you|is\s+your\s+name)$/,
      /^(tell\s+me\s+about\s+yourself|introduce\s+yourself|your\s+name)$/,
      /^are\s+you\s+(a\s+)?(bot|robot|human|person|real|assistant|ai|machine|alive)$/,
      /^what\s+can\s+you\s+do(\s+for\s+me)?$/,
      /^why\s+are\s+you\s+here$/,
    ],
    answers: [
      "I'm the **Bisionn Assistant**, your friendly store helper! I'm here to guide you through MEDIco's features—from POS billing, inventory, and batch expiry to GST reports and accountancy—and I can also pull up live summaries like today's bills, low-stock alerts, and revenue whenever you ask.",
    ],
    followUps: [
      "Show me today's orders",
      "How to use POS?",
      "What are my top selling items?",
    ],
  },
  {
    patterns: [
      /^who\s+(made|created|built|developed|designed)\s+(you|this)$/,
      /^where\s+(are\s+you\s+from|do\s+you\s+live|do\s+you\s+work|are\s+you)$/,
    ],
    answers: [
      "I was built right into your Bisionn MEDIco workspace to be your dedicated pharmacy and store companion! I live right here in your dashboard, ready whenever you need a quick answer or live store summary.",
    ],
  },
  {
    patterns: [
      /^(do\s+you\s+(sleep|eat|drink|rest|get\s+tired|have\s+feelings|have\s+friends|have\s+a\s+family)|how\s+old\s+are\s+you|when\s+is\s+your\s+birthday|do\s+you\s+like\s+(your\s+job|me|coffee|tea))$/,
    ],
    answers: [
      "I never need sleep or coffee, so I'm always awake and happy to help whenever your store is open! Helping you run your pharmacy smoothly is my favorite thing to do.",
    ],
  },
  {
    patterns: [/^(what\s+language\s+do\s+you\s+speak|do\s+you\s+speak\s+\w+)$/],
    answers: [
      "I'm fluent in English and can also understand common Hinglish and shorthand terms! Ask me anything about your store in plain, everyday words.",
    ],
  },

  // 8. General help & onboarding
  {
    patterns: [
      /^(help|help\s+me|i\s+need\s+help|can\s+you\s+help(\s+me)?|assist\s+me|what\s+do\s+you\s+know|guide\s+me|teach\s+me|where\s+do\s+i\s+start|i\s+am\s+new(\s+here)?|how\s+do\s+you\s+work)$/,
    ],
    answers: [
      "Of course, I'd be delighted to help! You can ask me how to use any feature—like POS billing, adding medicines, batch expiry, GST reports, or expenses—or ask for live store numbers like today's orders and low-stock alerts. Pick a quick question below or type anything you'd like to know!",
    ],
  },
  {
    patterns: [
      /^(i\s+do\s+not\s+understand|confused|explain\s+simply|can\s+you\s+repeat\s+that|what\s+do\s+you\s+mean)$/,
    ],
    answers: [
      "No problem at all! Tell me which screen or feature you're looking at, and I'll walk you through it step by step in simple terms.",
    ],
  },

  // 9. Presence check & testing
  {
    patterns: [
      /^(are\s+you\s+there|anybody\s+there|anyone\s+there|anyone\s+home|can\s+you\s+hear\s+me|are\s+you\s+working|ping|test|testing|just\s+testing|mic\s+check|123)$/,
    ],
    answers: [
      "Yes, I'm right here and ready to help! Go ahead and ask me anything about your store, billing, inventory, or reports.",
    ],
  },

  // 10. Gratitude, compliments & praise
  {
    patterns: [
      /^(thank\s+you|thanks|cheers|much\s+appreciated|much\s+obliged|grateful)(\s+(so\s+much|very\s+much|a\s+lot|for\s+(the\s+help|helping|everything)))?$/,
      /^(i\s+appreciate\s+(it|that|your\s+help)|appreciate\s+it|you\s+saved\s+me|lifesaver)$/,
    ],
    answers: [
      "You're very welcome! I'm really glad I could help. Please feel free to reach out anytime you need anything else for your store.",
      "My pleasure! Happy to help anytime—just give me a shout whenever you need anything else.",
    ],
  },
  {
    patterns: [
      /^(that\s+was\s+|you\s+are\s+|very\s+|so\s+|really\s+)?(helpful|kind|sweet|awesome|great|amazing|wonderful|smart|clever|brilliant|genius|polite|funny|cool|fast|the\s+best)$/,
      /^(good\s+job|well\s+done|nice\s+job|nice\s+work|bravo|love\s+you|i\s+love\s+you|you\s+rock)$/,
    ],
    answers: [
      "That is so kind of you to say—thank you! I'm always here to make your day at the store a little smoother.",
      "Aw, thank you! Hearing that makes my day. Let me know whenever you need another hand!",
    ],
  },

  // 11. Apologies & waiting
  {
    patterns: [
      /^(sorry|my\s+bad|excuse\s+me|pardon(\s+me)?|oops|forgive\s+me|apologies)$/,
    ],
    answers: [
      "No worries at all! Take your time, and just let me know whenever you'd like help with anything.",
    ],
  },
  {
    patterns: [
      /^(wait|hold\s+on|one\s+moment|give\s+me\s+a\s+sec(ond)?|be\s+right\s+back|just\s+a\s+minute)$/,
    ],
    answers: [
      "Take your time! I'll be right here whenever you're ready.",
    ],
  },

  // 12. Well-wishes
  {
    patterns: [
      /^(have\s+a\s+(nice|good|great|wonderful|lovely|amazing|safe)\s+(day|evening|night|weekend|one|week)|take\s+it\s+easy|stay\s+safe|god\s+bless(\s+you)?)$/,
    ],
    answers: [
      "Thank you so much—wishing you a wonderful day ahead as well! I'll be right here whenever you need me.",
    ],
  },

  // 13. Jokes, motivation & fun small talk
  {
    patterns: [
      /^(tell\s+me\s+a\s+joke|another\s+joke|make\s+me\s+laugh|say\s+something\s+funny|joke)$/,
    ],
    answers: [
      "Here's a quick one for you: Why did the pharmacist cross the road? To check on the other *side* effects! Hope that brought a smile to your face—let me know how I can help with your store today.",
      "Why did the medicine bottle go to school? Because it wanted to be a little *cap*-able! Wishing you a great day—how can I assist you?",
    ],
  },
  {
    patterns: [
      /^(motivate\s+me|inspire\s+me|give\s+me\s+a\s+quote|quote\s+of\s+the\s+day|say\s+something\s+nice|positive\s+thought)$/,
    ],
    answers: [
      "\"Every small act of care makes a big difference.\" Running a pharmacy takes real dedication, and you're doing great work for your community! Let me know if I can make your day any easier.",
      "\"Consistency beats intensity—small steady steps every day build something remarkable.\" You've got this! Let me know what you'd like to check next.",
    ],
  },
  {
    patterns: [/^(tell\s+me\s+a\s+fun\s+fact|fun\s+fact|tell\s+me\s+something\s+interesting)$/],
    answers: [
      "Fun fact: The word *pharmacy* comes from the ancient Greek word *pharmakon*, which meant both \"remedy\" and \"healing art.\" Pretty fitting for what you do every day! Need help with anything in your store?",
    ],
  },
  {
    patterns: [/^(how\s+is\s+the\s+weather|nice\s+weather|it\s+is\s+(hot|cold|raining|sunny)\s+today)$/],
    answers: [
      "I'm tucked safely inside your dashboard so I can't peek outside, but I hope the weather is treating you kindly today! How can I help you with your store?",
    ],
  },
  {
    patterns: [/^(coffee|tea|chai|time\s+for\s+(lunch|dinner|breakfast|tea|coffee|a\s+break))$/],
    answers: [
      "Enjoy your break! A good cup of tea or coffee always helps recharge. I'll be right here when you get back.",
    ],
  },

  // 14. Farewells
  {
    patterns: [
      /^(bye+|goodbye|good\s+bye|see\s+(you|ya)(\s+(soon|later|tomorrow))?|take\s+care|good\s+night|goodnight|cya|ttyl|catch\s+you\s+later|talk\s+(to\s+you\s+)?(soon|later)|signing\s+off|i\s+am\s+leaving|got\s+to\s+go|gotta\s+go)$/,
    ],
    answers: [
      "Goodbye, and take care! Wishing you a smooth and successful day ahead. I'll be right here whenever you need me.",
      "See you soon! Take care and have a wonderful rest of your day.",
    ],
  },

  // 15. Acknowledgments & closings
  {
    patterns: [
      /^(ok+|okay|alright|all\s+right|got\s+it|understood|makes\s+sense|cool|sure|fine|sounds\s+good|yes|yeah|yep|yup|no|nope|not\s+now|maybe\s+later|no\s+problem|all\s+set|that\s+is\s+all|nothing\s+else|nothing|never\s+mind|nevermind|forget\s+it|done)$/,
    ],
    answers: [
      "Sounds good! Just let me know whenever you'd like to check something or need a hand.",
      "Got it! I'm right here whenever you need anything else.",
    ],
  },
];

export function matchSmallTalk(query: string): SmallTalkMatch | null {
  if (DOMAIN_GUARD.test(query)) return null;

  const normalized = normalizeSmallTalk(query);
  if (!normalized) return null;

  const candidates = [normalized];
  const withoutVocatives = stripVocatives(normalized);
  if (withoutVocatives && withoutVocatives !== normalized) {
    candidates.push(withoutVocatives);
  }
  // Also handle "hi how are you" / "good morning how is your day"
  const withoutLeadingGreeting = withoutVocatives.replace(LEADING_GREETING, "").trim();
  if (withoutLeadingGreeting && withoutLeadingGreeting !== withoutVocatives) {
    candidates.push(withoutLeadingGreeting);
  }

  for (const candidate of candidates) {
    for (const rule of RULES) {
      if (rule.patterns.some((pattern) => pattern.test(candidate))) {
        return {
          answer: pickReply(rule.answers, normalized),
          followUps: rule.followUps ?? DEFAULT_FOLLOW_UPS,
        };
      }
    }
  }

  return null;
}
