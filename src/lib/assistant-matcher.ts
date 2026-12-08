// Pure deterministic, typo-tolerant & rephrasing-tolerant knowledge-base matcher.
// Uses zero AI / external APIs: normalization, abbreviation expansion, stemming,
// synonym canonicalization, Damerau-Levenshtein fuzzy matching, and IDF-weighted scoring.

export interface MatchCandidate<T = unknown> {
  id: string;
  keywords: string[];
  title?: string;
  summary?: string;
  tags?: string[];
  suggestedQuestion?: string;
  kind: "knowledge" | "data" | "module";
  payload: T;
}

export interface MatchResult<T = unknown> {
  best: MatchCandidate<T> | null;
  score: number;
  confidence: "high" | "medium" | "low" | "none";
  alternatives: MatchCandidate<T>[];
}

const STOP_WORDS = new Set([
  "a", "an", "the", "is", "am", "are", "was", "were", "be", "been", "being",
  "to", "of", "in", "on", "at", "for", "with", "by", "from", "as", "into",
  "about", "it", "its", "this", "that", "these", "those", "i", "me", "my",
  "we", "our", "you", "your", "he", "she", "they", "them", "their", "do",
  "does", "did", "can", "could", "would", "should", "will", "shall", "may",
  "might", "please", "plz", "pls", "kindly", "just", "want", "need", "like",
  "tell", "know", "get", "make", "give", "let", "there", "here", "some",
  "any", "all", "also", "very", "really", "actually", "sir", "bro", "ok",
  "okay", "having", "have", "has", "had", "if", "or", "and", "but", "so",
  "then", "than", "when", "where", "which", "who", "whom", "what", "how",
  "why", "doesnt", "dont", "cant", "wont", "im", "ive", "id", "ill",
  "kaise", "kese", "kya", "hai", "hain", "karu", "kare", "karna", "ho",
  "gaya", "gya", "mein", "me", "pe", "ko", "ka", "ki", "ke", "se", "aur",
  "bhi", "mera", "meri", "mere", "apna", "apne", "chahiye", "batao", "bata",
  "dikhao", "dikha",
  // Casual filler and grammar noise typed by real users
  "wanna", "wana", "gonna", "gotta", "hv", "hve", "wud", "shud", "cud", "ya", "yaar",
  "yr", "bhai", "hey", "hi", "hello", "dear", "okk", "thnx", "thanks", "thx", "basically",
  "maybe", "um", "uh", "hmm", "like",
]);

// Common shorthand, SMS spellings, Hinglish & frequent typos mapped before tokenization
const TOKEN_ALIASES: Record<string, string> = {
  // Shorthand & casual
  "hw": "how",
  "pls": "please",
  "plz": "please",
  "u": "you",
  "ur": "your",
  "abt": "about",
  "info": "information",
  "qty": "quantity",
  "amt": "amount",
  "num": "number",
  "mob": "phone",
  "ph": "phone",
  "phn": "phone",
  "cust": "customer",
  "custs": "customer",
  "inv": "inventory",
  "med": "medicine",
  "meds": "medicine",
  "exp": "expiry",
  "disc": "discount",
  "sub": "subscription",
  "subs": "subscription",
  "txn": "transaction",
  "txns": "transaction",
  "recpt": "receipt",
  "rcpt": "receipt",
  "prnt": "print",
  "prntr": "printer",
  "bt": "bluetooth",
  "ble": "bluetooth",
  "wa": "whatsapp",
  "watsapp": "whatsapp",
  "whatsap": "whatsapp",
  "whatsup": "whatsapp",
  "wattsapp": "whatsapp",
  "pwd": "password",
  "pswd": "password",
  "pass": "password",
  "passwrd": "password",
  "pasword": "password",
  "passcode": "password",
  "todays": "today",
  "todya": "today",
  "msg": "message",
  "msgs": "message",
  "dl": "drug license",
  "bargin": "bargain",
  "khata": "khata",
  "khaata": "khata",
  "khatabook": "khata",
  "udhar": "khata",
  "udhaar": "khata",
  "galla": "cash register",
  "topup": "wallet recharge",
  "roundoff": "round off",
  "popups": "popup",
  "stockout": "stock out",
  "lowstock": "low stock",
  "deadstock": "dead stock",
  "nearexpiry": "near expiry",
  "multistore": "multi store",
  "stampcard": "stamp card",
  "druglicense": "drug license",
  "cashregister": "cash register",
  "billformat": "bill format",
  "rawbt": "rawbt",
  "geofence": "geo fence",
  "autofill": "suggestion",
  "bestsellers": "bestseller",
  "signout": "logout",
  "signin": "login",
  "reprint": "print",
  "restock": "add stock",
  "refill": "add stock",
  "haggle": "bargain",
  "negotiate": "bargain",
  "negotiation": "bargain",
  "negotiated": "bargain",
  "alternative": "substitute",
  "alternatives": "substitute",
  "replacement": "substitute",
  "generic": "substitute",
  "salt": "substitute",
  "composition": "substitute",
  "shortage": "low stock",
  "unsold": "dead stock",
  "nonmoving": "dead stock",
  "slowmoving": "dead stock",
  "wastage": "stock out",
  "damaged": "stock out",
  "damage": "stock out",
  "shop": "store",
  "shops": "store",
  "outlet": "store",
  "outlets": "store",
  "pharmacy": "store",
  "medical": "store",
  "franchise": "store",
  "invoice": "bill",
  "invoices": "bill",
  "slip": "receipt",
  "slips": "receipt",
  "chalan": "bill",
  "revenue": "sales",
  "income": "sales",
  "earning": "sales",
  "earnings": "sales",
  "turnover": "sales",
  "collection": "sales",
  "collections": "sales",
  "tablet": "medicine",
  "tablets": "medicine",
  "capsule": "medicine",
  "capsules": "medicine",
  "syrup": "medicine",
  "syrups": "medicine",
  "strip": "packing",
  "strips": "packing",
  "loose": "packing",
  "brand": "manufacturer",
  "brands": "manufacturer",
  "company": "manufacturer",
  "companies": "manufacturer",
  "shelf": "rack",
  "location": "rack",
  "drawer": "cash register",
  "till": "cash register",
  "unpaid": "khata",
  "owe": "khata",
  "owes": "khata",
  "owing": "khata",
  "credit": "khata",
  "prepay": "wallet",
  "prepaid": "wallet",
  "employee": "staff",
  "employees": "staff",
  "worker": "staff",
  "workers": "staff",
  "team": "staff",
  "price": "pricing",
  "prices": "pricing",
  "cost": "pricing",
  "package": "plan",
  "packages": "plan",
  "tier": "plan",
  "tiers": "plan",
  "pause": "hold",
  "paused": "hold",
  "suspend": "hold",
  "freeze": "frozen",
  "crowded": "peak",
  "rush": "peak",
  "busiest": "peak",
  "busy": "peak",
  "decimal": "round off",
  "decimals": "round off",
  "paise": "round off",
  "fraction": "round off",
  "cgst": "gst",
  "sgst": "gst",
  "igst": "gst",
  "vat": "gst",
  "tax": "gst",
  "taxes": "gst",
  "wireless": "bluetooth",
  "nudge": "reminder",
  "followup": "reminder",
  // Common spelling mistakes (so a misspelled question still lands on the right topic)
  "perpos": "purpose", "purpos": "purpose", "purpse": "purpose", "porpose": "purpose", "perpose": "purpose",
  "purpus": "purpose", "perpus": "purpose", "pourpose": "purpose",
  "solv": "solve", "slove": "solve", "solves": "solve", "solving": "solve", "solved": "solve",
  "softwar": "software", "sofware": "software", "softwere": "software", "sotware": "software",
  "softrware": "software", "softwear": "software", "saftware": "software", "softwre": "software",
  "inventry": "inventory", "inventary": "inventory", "invetory": "inventory", "inventroy": "inventory",
  "inventoy": "inventory", "invantory": "inventory", "inventery": "inventory", "invntory": "inventory", "stok": "stock", "stck": "stock", "stoc": "stock",
  "biling": "billing", "bilng": "billing", "bils": "bill", "bil": "bill", "biill": "bill",
  "walet": "wallet", "wallat": "wallet", "walett": "wallet", "wolet": "wallet",
  "membrship": "membership", "memebership": "membership", "mebership": "membership", "memership": "membership",
  "custmer": "customer", "costumer": "customer", "customar": "customer", "cutomer": "customer",
  "custumer": "customer", "customr": "customer", "costomer": "customer",
  "medcine": "medicine", "medicin": "medicine", "madicine": "medicine", "medisine": "medicine",
  "midicine": "medicine", "medicen": "medicine", "medecine": "medicine", "dawai": "medicine", "dawa": "medicine",
  "expairy": "expiry", "expery": "expiry", "expiri": "expiry", "expirey": "expiry", "expire": "expiry",
  "expired": "expiry", "expiring": "expiry",
  "loyality": "loyalty", "loyal": "loyalty", "loylty": "loyalty", "loyalti": "loyalty",
  "discout": "discount", "discoun": "discount", "dicount": "discount", "diskount": "discount",
  "reprt": "report", "reprot": "report", "rport": "report", "reportes": "report", "riport": "report", "reprts": "report", "rept": "report", "repts": "report",
  "setings": "settings", "settngs": "settings", "setting": "settings", "settin": "settings",
  "pritner": "printer", "printr": "printer", "prnter": "printer", "pinter": "printer", "printing": "print",
  "subscripton": "subscription", "subscrption": "subscription", "subcription": "subscription",
  "subscribtion": "subscription", "suscription": "subscription",
  "promtion": "promotion", "promotoin": "promotion", "promocode": "promo code", "promos": "promo",
  "dashbord": "dashboard", "dashboad": "dashboard", "dashbaord": "dashboard", "dasboard": "dashboard",
  "catalouge": "catalog", "catlog": "catalog", "catalogue": "catalog",
  "manufacter": "manufacturer", "manufactuer": "manufacturer", "manifacturer": "manufacturer",
  "balence": "balance", "balanc": "balance", "blnce": "balance", "balamce": "balance", "balanse": "balance",
  "shet": "sheet", "sheat": "sheet",
  "uniq": "unique", "unqiue": "unique", "uniuqe": "unique", "unike": "unique", "uniqe": "unique", "uneek": "unique",
  "itm": "item", "itms": "item", "itam": "item", "itams": "item",
  "expeness": "expense", "expences": "expense", "expence": "expense", "expens": "expense", "xpndly": "expense",
  "proft": "profit", "profitt": "profit", "pnl": "profit loss", "los": "loss", "loass": "loss",
  "gstr2b": "gstr 2b", "2b": "gstr 2b", "gstr1": "gst report", "gstr3b": "gst report",
  "reversl": "reversal", "reversel": "reversal", "itc": "itc",
  "retun": "return", "retuns": "return", "retrn": "return",
  "acounting": "accountancy", "acountancy": "accountancy", "accountng": "accountancy", "accounting": "accountancy",
  "vender": "vendor", "vendr": "vendor", "suplier": "vendor", "suppler": "vendor", "supplier": "vendor",
  "addd": "add", "creat": "create", "cretae": "create", "crate": "create",
  "exprot": "export", "exprt": "export", "downlaod": "download", "downlod": "download",
  "divison": "division", "divsion": "division", "tab": "tabs",
  "kaam": "work", "faida": "benefit", "faide": "benefit", "fayda": "benefit",
  "benifit": "benefit", "benifits": "benefit", "benefits": "benefit", "advantage": "benefit", "advantages": "benefit",
  "feture": "feature", "featuer": "feature", "fetures": "feature", "features": "feature",
  "usage": "use", "uses": "use", "usefull": "useful", "usfull": "useful",
  "problam": "problem", "problm": "problem", "problems": "problem", "prblm": "problem",
  "wats": "what", "wat": "what", "whats": "what", "wht": "what", "waht": "what",
  "dose": "does", "doo": "do", "wich": "which", "whihc": "which", "wihch": "which",
  "hu": "how", "hov": "how", "wil": "will", "wll": "will",
  // Misspellings of the assistant's own vocabulary (questions, modules, tabs)
  "hwo": "how", "hopw": "how", "hoe": "how",
  "whta": "what", "watt": "what", "what": "what", "shwo": "show", "sho": "show", "shw": "show",
  "hlep": "help", "hepl": "help", "halp": "help", "pleese": "please", "pleas": "please",
  "bisionn": "bisionn", "bissionn": "bisionn", "bisinn": "bisionn", "bisoon": "bisionn", "bisonn": "bisionn",
  "bisiion": "bisionn", "bisionm": "bisionn", "bisionnn": "bisionn", "bision": "bisionn", "bizionn": "bisionn",
  "medco": "medico", "medic0": "medico", "medikco": "medico", "medioc": "medico", "medico": "medico",
  "reciept": "receipt", "recipt": "receipt", "reciet": "receipt", "receit": "receipt", "recieept": "receipt",
  "recieve": "receive", "recive": "receive", "recevie": "receive", "reeceive": "receive",
  "cahs": "cash", "csh": "cash", "casg": "cash", "chas": "cash",
  "regester": "register", "registr": "register", "registor": "register", "registar": "register",
  "bach": "batch", "batc": "batch", "btch": "batch", "bactch": "batch",
  "sumary": "summary", "summary": "summary", "summry": "summary", "sumarry": "summary",
  "sale": "sales", "sails": "sales", "salse": "sales", "slaes": "sales", "saels": "sales",
  "stokc": "stock", "sotck": "stock", "stock": "stock", "stoke": "stock", "stwck": "stock",
  "stroe": "store", "sotre": "store", "stor": "store", "stoer": "store",
  "oder": "order", "orde": "order", "ordr": "order", "ordrs": "orders", "odrer": "order",
  "logut": "logout", "lgout": "logout", "lgin": "login", "logn": "login", "loginn": "login",
  "bluetoth": "bluetooth", "bluetooh": "bluetooth", "blutooth": "bluetooth", "bluetoooth": "bluetooth",
  "softwaer": "software", "softare": "software", "sofwtare": "software",
  "abuot": "about", "abotu": "about",
  "remider": "reminder", "reminde": "reminder", "remindr": "reminder", "remnd": "remind",
  "medicne": "medicine", "medicien": "medicine", "medicene": "medicine",
  "counr": "counter", "countr": "counter", "cuonter": "counter", "countter": "counter",
  "dus": "dues", "duse": "dues",
  "settng": "settings", "setigs": "settings", "settins": "settings",
  "wallett": "wallet", "walllet": "wallet", "wallet": "wallet",
  "batchs": "batches", "batchess": "batches",
  "r": "are",
  // Extended per-word spelling mistakes across store, pharmacy, billing, GST & settings vocabulary
  "invoce": "invoice", "invoic": "invoice", "invoise": "invoice", "invoicce": "invoice", "invoics": "invoice",
  "pharmcy": "pharmacy", "farmacy": "pharmacy", "phramacy": "pharmacy", "pharmasy": "pharmacy", "pharmaci": "pharmacy",
  "chemst": "chemist", "chemmist": "chemist", "kemist": "chemist",
  "barcod": "barcode", "barcde": "barcode", "barocde": "barcode", "barkode": "barcode", "barcodes": "barcode",
  "scannr": "scanner", "scaner": "scanner", "scner": "scanner", "scanr": "scanner",
  "analitics": "analytics", "anlytics": "analytics", "analytcs": "analytics", "anlytcs": "analytics",
  "revinue": "revenue", "revenu": "revenue", "revnue": "revenue", "revenew": "revenue",
  "notifcation": "notification", "notificaton": "notification", "notfication": "notification", "notifictions": "notification",
  "subscrib": "subscribe", "subscibe": "subscribe", "subcrib": "subscribe",
  "upgrde": "upgrade", "upgard": "upgrade", "upgraed": "upgrade", "upgrad": "upgrade",
  "downlooad": "download", "donwload": "download", "dwnload": "download", "downloaad": "download",
  "uplod": "upload", "upoad": "upload", "uplad": "upload", "uploaad": "upload",
  "templat": "template", "templet": "template", "templete": "template", "tamplate": "template", "templte": "template",
  "improt": "import", "imprt": "import", "impoort": "import",
  "backp": "backup", "bakup": "backup", "backap": "backup",
  "offlin": "offline", "ofline": "offline", "offlne": "offline", "offlie": "offline",
  "delet": "delete", "delte": "delete", "deleet": "delete", "dlt": "delete", "delelte": "delete",
  "audt": "audit", "auidt": "audit", "auditt": "audit",
  "reservaton": "reservation", "reservtion": "reservation", "resrvation": "reservation", "resrevation": "reservation",
  "tble": "table", "tabls": "table", "tabel": "table", "tabble": "table",
  "tokn": "token", "tokan": "token", "toekn": "token",
  "restok": "add stock", "restck": "add stock", "restokc": "add stock",
  "substitue": "substitute", "substitite": "substitute", "subtitute": "substitute", "substute": "substitute",
  "manufacurer": "manufacturer", "manufaturer": "manufacturer", "manufcturer": "manufacturer",
  "catgory": "category", "categry": "category", "categroy": "category", "catagory": "category", "catagories": "category",
  "varient": "variant", "varients": "variant", "varint": "variant", "varant": "variant",
  "modifer": "modifier", "modifers": "modifier", "modifeir": "modifier",
  "comb": "combo", "cmbo": "combo", "comobo": "combo",
  "roundof": "round off", "rounoff": "round off", "rondoff": "round off",
  "mrp": "mrp", "mpr": "mrp",
  "margn": "margin", "mrgin": "margin", "marjin": "margin",
  "purchse": "purchase", "purcase": "purchase", "purchas": "purchase", "puchase": "purchase", "perchase": "purchase",
  "operatonal": "operational", "opertional": "operational", "operatinoal": "operational",
  "refnd": "refund", "refud": "refund", "refun": "refund", "refaund": "refund",
  "cancl": "cancel", "cancle": "cancel", "cancell": "cancel", "cancled": "cancel", "canceld": "cancel",
  "pendng": "pending", "pnding": "pending", "pendin": "pending",
  "recnt": "recent", "rcent": "recent", "resnt": "recent",
  "wekly": "weekly", "weeky": "weekly", "wekely": "weekly",
  "mnthly": "monthly", "montly": "monthly", "mothly": "monthly",
  "yerly": "yearly", "yeary": "yearly", "yaerly": "yearly",
  "yestrday": "yesterday", "yesterdy": "yesterday", "ystrday": "yesterday",
  "alrt": "alert", "alart": "alert", "alrts": "alert",
  "threshld": "threshold", "thresold": "threshold", "treshold": "threshold",
  "minmum": "minimum", "minumum": "minimum", "minimun": "minimum", "minm": "minimum",
  "maxmum": "maximum", "maxumum": "maximum", "maximun": "maximum",
  "packge": "package", "pakage": "package", "packg": "package",
  "packng": "packing", "pakcing": "packing", "paking": "packing",
  "strp": "packing", "stirp": "packing",
  "tablt": "medicine", "tabet": "medicine", "tablte": "medicine",
  "capsl": "medicine", "capsul": "medicine", "capusle": "medicine",
  "syrap": "medicine", "syup": "medicine", "syrp": "medicine",
  "botle": "bottle", "botlle": "bottle", "bottel": "bottle",
  "rck": "rack", "rak": "rack", "racks": "rack",
  "shlf": "rack", "shelff": "rack",
  "licens": "license", "licnse": "license", "lisence": "license", "liscense": "license", "licence": "license",
  "drg": "drug", "drugg": "drug",
  "brnch": "branch", "brach": "branch", "barnch": "branch",
  "swich": "switch", "swtch": "switch", "switc": "switch",
  "theam": "theme", "thme": "theme", "tehme": "theme",
  "colr": "color", "colur": "color", "colour": "color",
  "logoo": "logo", "lgo": "logo",
  "bannr": "banner", "baner": "banner", "bannar": "banner",
  "taglne": "tagline", "taglin": "tagline",
  "geofnce": "geo fence", "geofens": "geo fence",
  "stmp": "stamp", "stmps": "stamp", "satmp": "stamp",
  "birtday": "birthday", "birthdy": "birthday", "brithday": "birthday",
  "mileston": "milestone", "milstone": "milestone", "mylestone": "milestone",
  "recharg": "recharge", "rechrge": "recharge", "rechaege": "recharge",
  "adjst": "adjust", "adjsut": "adjust", "ajdust": "adjust",
  "dedct": "deduct", "dedcut": "deduct", "duduct": "deduct",
  "editt": "edit", "edt": "edit",
  "updt": "update", "updaet": "update", "updte": "update",
  "remov": "remove", "rmove": "remove", "remve": "remove",
  "veiw": "view", "viw": "view", "vew": "view",
  "chekc": "check", "chck": "check", "chek": "check",
  "serch": "search", "seach": "search", "saerch": "search", "srch": "search",
  "shar": "share", "shre": "share", "saire": "share",
  "snd": "send", "sned": "send",
  "instal": "install", "instll": "install", "instl": "install", "intall": "install",
  "andriod": "android", "andoid": "android", "androdi": "android", "androd": "android",
  "iphne": "iphone", "ipone": "iphone", "ifone": "iphone",
  "windws": "windows", "wndows": "windows", "winodws": "windows",
  "desktp": "desktop", "dekstop": "desktop", "deskop": "desktop",
  "moble": "mobile", "mobil": "mobile", "mobl": "mobile",
  "synk": "sync", "scyn": "sync", "sycn": "sync",
  "queu": "queue", "qeue": "queue", "que": "queue",
  "clera": "clear", "cler": "clear", "claer": "clear",
  "rset": "reset", "resett": "reset", "reest": "reset",
  "forgt": "forgot", "frgot": "forgot", "fargot": "forgot",
  "recvr": "recover", "recovr": "recover", "recver": "recover",
  "acess": "access", "acces": "access", "accces": "access", "akcess": "access",
  "emal": "email", "emial": "email", "eamil": "email", "emil": "email",
  "fone": "phone", "phne": "phone", "pohne": "phone",
  "numbr": "number", "nmber": "number", "numebr": "number",
  "gstn": "gstin", "gstni": "gstin", "gsten": "gstin",
  "adres": "address", "adress": "address", "addres": "address", "addrss": "address",
  "formt": "format", "frmat": "format", "formatt": "format",
  "therml": "thermal", "thrmal": "thermal", "theraml": "thermal",
  "stiker": "sticker", "stickr": "sticker", "stikcer": "sticker",
  "labl": "label", "lable": "label", "lebel": "label",
  "khatta": "khata", "kahta": "khata", "khta": "khata",
  "duez": "dues", "deus": "dues", "duess": "dues",
  "cunter": "counter", "coutner": "counter", "countre": "counter",
  "staf": "staff", "stff": "staff", "sttaf": "staff",
  "pincde": "pincode", "pincod": "pincode",
  "coupn": "coupon", "cupn": "coupon", "coupan": "coupon", "copon": "coupon",
  "complain": "complaint", "complint": "complaint", "complnt": "complaint",
  "suport": "support", "supprt": "support", "suppport": "support",
  "tcket": "ticket", "tickt": "ticket", "tiket": "ticket",
  "guid": "guide", "giude": "guide", "gide": "guide",
  "tutrial": "tutorial", "tutoiral": "tutorial", "tuts": "tutorial",
  "explian": "explain", "explan": "explain", "expln": "explain",
  "trubleshoot": "troubleshoot", "troubleshot": "troubleshoot", "trbleshoot": "troubleshoot",
  "connet": "connect", "conect": "connect", "connct": "connect",
  "disconnet": "disconnect", "disconect": "disconnect", "disconnct": "disconnect",
  "reconnet": "reconnect", "reconect": "reconnect", "reconnct": "reconnect",
  "enble": "enable", "enabl": "enable", "enabel": "enable",
  "disble": "disable", "disabl": "disable", "disabel": "disable",
  "actvate": "activate", "activat": "activate", "actevate": "activate",
  "deactvate": "deactivate", "deactivat": "deactivate",
  "configur": "configure", "configre": "configure", "cnfigure": "configure", "confg": "configure",
  "customiz": "customize", "customise": "customize", "custmize": "customize",
  "delivry": "delivery", "delvery": "delivery", "delivary": "delivery", "dilivery": "delivery",
  "takeawy": "takeaway", "takaway": "takeaway", "takeway": "takeaway",
  "dinien": "dine in", "dinein": "dine in",
  "challn": "bill", "chllan": "bill",
  "hsnn": "hsn", "hns": "hsn",
  "fefoo": "fefo", "ffo": "fefo",
  "paymnt": "payment", "paymet": "payment", "pament": "payment", "paymnet": "payment", "payemnt": "payment",
  "upii": "upi", "uip": "upi",
  "crd": "card", "crad": "card",
  "wallt": "wallet", "walt": "wallet",
};

// Lightweight English stemmer tailored for retail/pharmacy/POS vocabulary
export function stemToken(word: string): string {
  if (word.length <= 3) return word;
  let w = word;

  if (w.endsWith("ies") && w.length > 4) {
    w = w.slice(0, -3) + "y";
  } else if (w.endsWith("ves") && w.length > 4) {
    w = w.slice(0, -3) + "f";
  } else if (w.endsWith("ches") || w.endsWith("shes") || w.endsWith("xes") || w.endsWith("zes") || w.endsWith("ses")) {
    if (w.length > 4) w = w.slice(0, -2);
  } else if (w.endsWith("s") && !w.endsWith("ss") && !w.endsWith("us") && !w.endsWith("is") && w.length > 3) {
    w = w.slice(0, -1);
  }

  if (w.endsWith("ing") && w.length > 5) {
    w = w.slice(0, -3);
    if (w.length > 2 && w[w.length - 1] === w[w.length - 2]) {
      w = w.slice(0, -1);
    }
  } else if (w.endsWith("ied") && w.length > 4) {
    w = w.slice(0, -3) + "y";
  } else if (w.endsWith("ed") && w.length > 4) {
    w = w.slice(0, -2);
    if (w.length > 2 && w[w.length - 1] === w[w.length - 2]) {
      w = w.slice(0, -1);
    }
  } else if (w.endsWith("tion") && w.length > 6) {
    w = w.slice(0, -3);
  } else if (w.endsWith("ment") && w.length > 6) {
    w = w.slice(0, -4);
  }

  return w;
}

export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’]s\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function expandAliases(normalized: string): string {
  if (!normalized) return "";
  const rawTokens = normalized.split(" ");
  const expanded: string[] = [];
  for (const t of rawTokens) {
    // Users often stretch letters ("stockkk", "helppp", "heyyy"): collapse runs of 3+ into one
    const collapsed = t.replace(/(.)\1{2,}/g, "$1");
    const alias = TOKEN_ALIASES[t] ?? TOKEN_ALIASES[collapsed];
    if (alias) {
      expanded.push(...alias.split(" "));
    } else {
      expanded.push(collapsed);
    }
  }
  return expanded.join(" ");
}

export function extractTokens(text: string, keepStopWords = false): string[] {
  const norm = expandAliases(normalizeText(text));
  if (!norm) return [];
  const parts = norm.split(" ").filter(Boolean);
  const filtered = keepStopWords ? parts : parts.filter((t) => !STOP_WORDS.has(t));
  return filtered.length > 0 ? filtered : parts;
}

// Optimal String Alignment (Damerau-Levenshtein) distance:
// Treats insertion, deletion, substitution, AND adjacent transposition as cost 1.
export function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  if (a === b) return 0;

  // Quick lower bound on length difference
  if (Math.abs(m - n) > 3) return Math.abs(m - n);

  const d: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) d[i][0] = i;
  for (let j = 0; j <= n; j++) d[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(
        d[i - 1][j] + 1,      // deletion
        d[i][j - 1] + 1,      // insertion
        d[i - 1][j - 1] + cost // substitution
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, d[i - 2][j - 2] + 1); // transposition
      }
      d[i][j] = val;
    }
  }
  return d[m][n];
}

function consonantSkeleton(word: string): string {
  const first = word[0];
  const rest = word.slice(1).replace(/[aeiouy]/g, "").replace(/(.)\1+/g, "$1");
  return first + rest;
}

// Returns similarity in [0, 1] between two tokens, with typo, stem, and prefix tolerance.
export function tokenSimilarity(queryToken: string, targetToken: string): number {
  if (!queryToken || !targetToken) return 0;
  if (queryToken === targetToken) return 1.0;

  const qs = stemToken(queryToken);
  const ts = stemToken(targetToken);
  if (qs === ts) return 0.96;

  // Prefix match for truncated words (e.g. "subscr" -> "subscription", "bluet" -> "bluetooth")
  const minLen = Math.min(queryToken.length, targetToken.length);
  const maxLen = Math.max(queryToken.length, targetToken.length);
  if (minLen >= 4 && (targetToken.startsWith(queryToken) || queryToken.startsWith(targetToken))) {
    return 0.88 * (minLen / maxLen) + 0.1;
  }
  if (Math.min(qs.length, ts.length) >= 4 && (ts.startsWith(qs) || qs.startsWith(ts))) {
    return 0.85;
  }

  // Allow 1 edit on 3-char words when starting letter matches or letters are transposed (e.g. "gst"/"gts", "pnl"/"pln")
  if (minLen <= 3) {
    if (
      maxLen <= 4 &&
      damerauLevenshtein(queryToken, targetToken) === 1 &&
      (queryToken[0] === targetToken[0] ||
        (queryToken.length === targetToken.length &&
          queryToken.split("").sort().join("") === targetToken.split("").sort().join("")))
    ) {
      return 0.72;
    }
    return 0;
  }

  // Sound-alike spelling mistakes: same first letter and same consonant skeleton
  // (e.g. "perpos" ~ "purpose", "solv" ~ "solve", "inventry" ~ "inventory")
  if (queryToken[0] === targetToken[0] && maxLen - minLen <= 2) {
    const qk = consonantSkeleton(queryToken);
    if (qk.length >= 3 && qk === consonantSkeleton(targetToken)) return 0.72;
  }

  // Compare both raw and stemmed forms and take the smaller edit distance
  const rawDist = damerauLevenshtein(queryToken, targetToken);
  const stemDist = damerauLevenshtein(qs, ts);
  const dist = Math.min(rawDist, stemDist);
  const refLen = rawDist <= stemDist ? maxLen : Math.max(qs.length, ts.length);

  // Adaptive threshold
  if (refLen === 4) {
    // Allow 1 edit on 4-char words (higher score if first char matches or transposed)
    if (dist === 1) {
      const sameStart = queryToken[0] === targetToken[0];
      const isTransposition =
        queryToken.length === targetToken.length &&
        queryToken.split("").sort().join("") === targetToken.split("").sort().join("");
      return sameStart || isTransposition ? 0.8 : 0.7;
    }
    return 0;
  }

  const maxAllowed = refLen <= 6 ? 1 : refLen <= 9 ? 2 : 3;
  // Also allow dist=2 on 5-6 char words when first char matches (e.g., "bargin" vs "bargain" is 1, "prblm" vs "problem" is 2)
  const relaxedAllowed =
    refLen >= 5 && refLen <= 6 && queryToken[0] === targetToken[0] ? 2 : maxAllowed;

  if (dist <= relaxedAllowed) {
    return Math.max(0.55, 1 - dist / (refLen + 0.5));
  }

  return 0;
}

// Detects whether the user is asking for live store data vs how-to guidance
export function detectQueryIntent(rawQuery: string): "data" | "guidance" | "neutral" {
  const norm = expandAliases(normalizeText(rawQuery));

  const dataPatterns = [
    /\b(how many|how much)\b/,
    /\b(today|this week|weekly|this month|monthly|last month|yesterday|last 5|last five|recent|latest|right now|currently)\b/,
    /\b(show|tell|give|check|list|get|view|see|fetch)\s+(me\s+)?(my\s+|the\s+)?(today|pending|recent|last|latest|active|total|current|top|best|low|out of|peak|busiest|cash|sales|order|orders|bill|bills|customer|customers|stock|promo|combo|reservation|subscription|plan|store|payment)\b/,
    /\b(what is my|what are my|whats my|which is my|who are my|when does my|when will my|when expire)\b/,
    /\b(summary|breakdown|count|status|total sales|total order|total revenue|total customer|peak hour|busiest hour|top selling|best selling|low stock|out of stock|running low|pending order|active promo|active combo|my plan|current plan)\b/,
  ];

  const guidancePatterns = [
    /\b(how to|how do i|how can i|how i can|how we|steps to|step by step|guide|explain|tutorial|way to|help me|tell me how|show me how)\b/,
    /\b(where to|where do i|where can i|where is|can i|can we|is there a way|what is a|what does|meaning of)\b/,
    /\b(set up|setup|configure|enable|disable|turn on|turn off|switch on|switch off|activate|deactivate|add|create|make|edit|change|update|delete|remove|cancel|install|download|connect|pair|reconnect|upload|customize|print|send|share|link|unlink|reset|recover|forgot)\b/,
    /\b(not working|issue|problem|error|bug|broken|fix|troubleshoot|failed|failing)\b/,
  ];

  let dataHits = 0;
  let guidanceHits = 0;

  for (const p of dataPatterns) if (p.test(norm)) dataHits++;
  for (const p of guidancePatterns) if (p.test(norm)) guidanceHits++;

  // "how many orders today" / "how much cash" is strongly data even if "how" appears
  if (/\b(how many|how much)\b/.test(norm)) dataHits += 2;
  // "how to ..." / "how do i ..." / "what is ..." is strongly guidance
  if (/\b(how to|how do i|how can i|what is|what are|steps to|guide|set up|setup|enable|disable|configure|install|download|connect|change password|forgot password|add stock|add inventory|add item|add unique item)\b/.test(norm)) {
    guidanceHits += 2;
  }

  if (dataHits > guidanceHits) return "data";
  if (guidanceHits > dataHits) return "guidance";
  return "neutral";
}

interface IndexedCandidate<T> {
  candidate: MatchCandidate<T>;
  normalizedKeywords: { raw: string; joined: string; tokens: string[] }[];
  secondaryTokens: string[];
  allStems: Set<string>;
}

export class KnowledgeBaseMatcher<T = unknown> {
  private indexed: IndexedCandidate<T>[] = [];
  private idf: Map<string, number> = new Map();

  constructor(candidates: MatchCandidate<T>[]) {
    const docFreq = new Map<string, number>();

    this.indexed = candidates.map((candidate) => {
      const normalizedKeywords = candidate.keywords
        .map((kw) => {
          const norm = expandAliases(normalizeText(kw));
          const tokens = extractTokens(kw, false);
          return {
            raw: norm,
            joined: norm.replace(/\s+/g, ""),
            tokens,
          };
        })
        .filter((k) => k.raw.length > 0);

      const secondaryText = [candidate.title, candidate.summary, ...(candidate.tags ?? [])]
        .filter(Boolean)
        .join(" ");
      const secondaryTokens = Array.from(new Set(extractTokens(secondaryText, false)));

      const allStems = new Set<string>();
      for (const kw of normalizedKeywords) {
        for (const t of kw.tokens) allStems.add(stemToken(t));
      }
      for (const t of secondaryTokens) allStems.add(stemToken(t));

      for (const s of allStems) {
        docFreq.set(s, (docFreq.get(s) ?? 0) + 1);
      }

      return { candidate, normalizedKeywords, secondaryTokens, allStems };
    });

    const totalDocs = Math.max(1, this.indexed.length);
    for (const [stem, df] of docFreq.entries()) {
      // Smooth IDF: rare domain terms get ~2.5-3.5x weight, ubiquitous terms get ~1.0x
      this.idf.set(stem, 1 + Math.log((totalDocs + 1) / (df + 1)));
    }
  }

  private weightFor(token: string): number {
    return this.idf.get(stemToken(token)) ?? 2.0;
  }

  public match(rawQuery: string): MatchResult<T> {
    const normQuery = expandAliases(normalizeText(rawQuery));
    if (!normQuery) {
      return { best: null, score: 0, confidence: "none", alternatives: [] };
    }

    const joinedQuery = normQuery.replace(/\s+/g, "");
    const queryTokens = extractTokens(rawQuery, false);
    const paddedQuery = ` ${normQuery} `;
    const intent = detectQueryIntent(rawQuery);

    // Also build adjacent merged query tokens so "round off" matches "roundoff" and vice-versa
    const mergedQueryTokens = [...queryTokens];
    for (let i = 0; i < queryTokens.length - 1; i++) {
      mergedQueryTokens.push(queryTokens[i] + queryTokens[i + 1]);
    }

    const scored: { candidate: MatchCandidate<T>; score: number }[] = [];

    for (const entry of this.indexed) {
      let bestKeywordScore = 0;
      let totalKeywordScore = 0;
      let matchedKeywordCount = 0;

      for (const kw of entry.normalizedKeywords) {
        let kwScore = 0;

        // 1. Exact phrase / exact tab or feature name match with word boundaries
        if (paddedQuery.includes(` ${kw.raw} `)) {
          const idfSum = kw.tokens.reduce((s, t) => s + this.weightFor(t), 0);
          kwScore = (4.5 + idfSum) * Math.max(1, kw.tokens.length * 0.95);
        }
        // 2. Concatenated phrase match (handles missing/extra spaces like "roundoff", "lowstock")
        else if (kw.joined.length >= 5 && joinedQuery.includes(kw.joined)) {
          const idfSum = kw.tokens.reduce((s, t) => s + this.weightFor(t), 0);
          kwScore = (2.8 + idfSum) * Math.max(1, kw.tokens.length * 0.8);
        }
        // 3. Out-of-order + fuzzy token match ("twist and turn" + spelling mistakes)
        else if (kw.tokens.length > 0) {
          let matchedWeight = 0;
          let totalWeight = 0;
          let matchedTokens = 0;

          for (const kwTok of kw.tokens) {
            const w = this.weightFor(kwTok);
            totalWeight += w;

            let bestSim = 0;
            for (const qTok of mergedQueryTokens) {
              const sim = tokenSimilarity(qTok, kwTok);
              if (sim > bestSim) bestSim = sim;
              if (bestSim === 1) break;
            }

            if (bestSim > 0) {
              matchedTokens++;
              matchedWeight += w * bestSim;
            }
          }

          if (matchedTokens > 0) {
            const coverage = matchedTokens / kw.tokens.length;
            const weightedCoverage = totalWeight > 0 ? matchedWeight / totalWeight : 0;

            if (coverage === 1) {
              // All words of the keyword appeared (even out of order / misspelled)
              kwScore = (2.0 + matchedWeight) * Math.max(1, kw.tokens.length * 0.78);
            } else if (kw.tokens.length >= 2 && coverage >= 0.5 && weightedCoverage >= 0.45) {
              // Partial match on a multi-word keyword — scale down so full matches win
              kwScore = matchedWeight * weightedCoverage * 0.85;
            }
          }
        }

        if (kwScore > 0) {
          matchedKeywordCount++;
          if (kwScore > bestKeywordScore) bestKeywordScore = kwScore;
          totalKeywordScore += kwScore;
        }
      }

      // 4. Secondary text (title / summary / tags) fuzzy token overlap
      let secondaryScore = 0;
      if (entry.secondaryTokens.length > 0) {
        let secMatched = 0;
        let secWeight = 0;
        for (const qTok of queryTokens) {
          let bestSim = 0;
          for (const sTok of entry.secondaryTokens) {
            const sim = tokenSimilarity(qTok, sTok);
            if (sim > bestSim) bestSim = sim;
            if (bestSim === 1) break;
          }
          if (bestSim > 0) {
            secMatched++;
            secWeight += this.weightFor(qTok) * bestSim;
          }
        }
        if (secMatched > 0) {
          const queryCoverage = secMatched / Math.max(1, queryTokens.length);
          secondaryScore = secWeight * (0.45 + 0.55 * queryCoverage);
        }
      }

      // A very short question that matched only title/summary text (no keyword) is weak evidence
      if (bestKeywordScore === 0 && queryTokens.length <= 2) {
        secondaryScore *= 0.5;
      }

      // Combine best keyword + diminishing bonus from additional matching keywords + secondary overlap
      let score =
        bestKeywordScore +
        Math.max(0, totalKeywordScore - bestKeywordScore) * 0.18 +
        secondaryScore * 0.55;

      // Slight boost when multiple distinct keywords of the same topic matched
      if (matchedKeywordCount >= 2) {
        score *= 1 + Math.min(0.25, (matchedKeywordCount - 1) * 0.08);
      }

      // Apply intent preference cleanly
      if (score > 0) {
        if (intent === "data") {
          score *= entry.candidate.kind === "data" ? 1.32 : 0.88;
        } else if (intent === "guidance") {
          score *= entry.candidate.kind === "data" ? 0.8 : 1.25;
        }
      }

      if (score > 0) {
        scored.push({ candidate: entry.candidate, score });
      }
    }

    scored.sort((a, b) => b.score - a.score);

    const top = scored[0];
    if (!top || top.score < 1.35) {
      return {
        best: null,
        score: top?.score ?? 0,
        confidence: "none",
        alternatives: scored.slice(0, 3).map((s) => s.candidate),
      };
    }

    const confidence: MatchResult<T>["confidence"] =
      top.score >= 4.2 ? "high" : top.score >= 2.3 ? "medium" : "low";

    const alternatives = scored
      .slice(1, 4)
      .filter((s) => s.score >= Math.max(1.2, top.score * 0.45))
      .map((s) => s.candidate);

    return {
      best: top.candidate,
      score: top.score,
      confidence,
      alternatives,
    };
  }
}
