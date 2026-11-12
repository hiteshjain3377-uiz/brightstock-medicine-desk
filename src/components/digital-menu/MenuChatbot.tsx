import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MessageCircle, X, Send, User, Sparkles, ShoppingCart, UtensilsCrossed } from "lucide-react";
import { cn } from "@/lib/utils";
import bisionnAssistantIcon from "@/assets/bisionn-assistant-icon.png";

interface CatalogItem {
  id: string;
  name: string;
  description: string | null;
  price: number;
  is_vegetarian: boolean | null;
  is_bestseller: boolean | null;
  category_id: string;
  recommended_pairing: string[] | null;
}

interface Category {
  id: string;
  name: string;
}

interface CartItem extends CatalogItem {
  quantity: number;
}

interface Message {
  id: string;
  type: "user" | "bot";
  text: string;
  suggestions?: string[];
  items?: CatalogItem[];
}

interface CatalogChatbotProps {
  catalogItems: CatalogItem[];
  categories: Category[];
  cart: CartItem[];
  storeName: string;
  onAddToCart: (item: CatalogItem) => void;
  theme?: string | null;
  swapped?: boolean;
  catalogPrimaryColor?: string | null;
  catalogBgColor?: string | null;
  catalogTextColor?: string | null;
  catalogCardColor?: string | null;

  currencySymbol?: string;}

// Full theme styles for every supported theme
const getThemeConfig = (theme: string | null | undefined, swapped: boolean, catalogPrimaryColor?: string | null, catalogBgColor?: string | null, catalogTextColor?: string | null, catalogCardColor?: string | null) => {
  switch (theme) {
    case 'elegant':
      return {
        fab: { bg: '#D4AF37', fg: '#FFFFFF', shadow: '0 4px 20px rgba(212,175,55,0.3)' },
        window: { bg: swapped ? '#8B7332' : '#FFFDF7', fg: swapped ? '#FFFDF7' : '#2D2A24', border: 'rgba(212,175,55,0.3)' },
        header: { bg: swapped ? 'rgba(212,175,55,0.2)' : '#FFF9EE', fg: '#8B7332', sub: 'rgba(139,115,50,0.6)', borderB: 'rgba(212,175,55,0.2)' },
        botBubble: { bg: 'rgba(212,175,55,0.08)', fg: swapped ? '#FFFDF7' : '#2D2A24' },
        userBubble: { bg: '#D4AF37', fg: '#FFFFFF' },
        botIcon: { bg: 'rgba(212,175,55,0.15)', fg: '#D4AF37' },
        input: { bg: swapped ? 'rgba(255,255,255,0.08)' : '#FFFFFF', border: 'rgba(212,175,55,0.3)', fg: swapped ? '#FFFDF7' : '#2D2A24' },
        suggestion: { bg: swapped ? 'rgba(255,255,255,0.08)' : '#FFFFFF', border: 'rgba(212,175,55,0.2)', fg: '#8B7332' },
        itemCard: { bg: swapped ? 'rgba(255,255,255,0.06)' : 'rgba(212,175,55,0.05)', border: 'rgba(212,175,55,0.15)', fg: swapped ? '#FFFDF7' : '#2D2A24', price: '#B8962E' },
        font: "'Playfair Display', Georgia, serif",
        fontBody: "'Cormorant Garamond', Georgia, serif",
      };
    case 'coffee':
      return {
        fab: { bg: '#38220F', fg: '#ECE0D1', shadow: '0 4px 16px rgba(56,34,15,0.3)' },
        window: { bg: swapped ? '#5e2c1e' : '#ddc4a6', fg: swapped ? '#ECE0D1' : '#38220F', border: 'rgba(112,52,36,0.3)' },
        header: { bg: swapped ? 'rgba(112,52,36,0.3)' : '#703424', fg: swapped ? '#ECE0D1' : '#ddc4a6', sub: swapped ? 'rgba(236,224,209,0.6)' : 'rgba(221,196,166,0.7)', borderB: 'rgba(221,196,166,0.3)' },
        botBubble: { bg: 'rgba(112,52,36,0.1)', fg: swapped ? '#ECE0D1' : '#38220F' },
        userBubble: { bg: '#703424', fg: '#ECE0D1' },
        botIcon: { bg: 'rgba(112,52,36,0.15)', fg: '#703424' },
        input: { bg: swapped ? 'rgba(236,224,209,0.1)' : '#FFFFFF', border: 'rgba(112,52,36,0.2)', fg: swapped ? '#ECE0D1' : '#38220F' },
        suggestion: { bg: swapped ? 'rgba(236,224,209,0.08)' : 'rgba(112,52,36,0.06)', border: 'rgba(112,52,36,0.15)', fg: swapped ? '#ECE0D1' : '#703424' },
        itemCard: { bg: swapped ? 'rgba(236,224,209,0.06)' : 'rgba(112,52,36,0.06)', border: 'rgba(112,52,36,0.15)', fg: swapped ? '#ECE0D1' : '#38220F', price: 'rgba(112,52,36,0.5)' },
        font: "'Playfair Display', Georgia, serif",
        fontBody: "'Cormorant Garamond', Georgia, serif",
      };
    case 'minimal':
      return {
        fab: { bg: swapped ? '#FFFFFF' : '#111111', fg: swapped ? '#111111' : '#FFFFFF', shadow: '0 4px 20px rgba(0,0,0,0.1)' },
        window: { bg: swapped ? '#111111' : '#FFFFFF', fg: swapped ? '#FFFFFF' : '#111111', border: swapped ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)' },
        header: { bg: swapped ? '#1a1a1a' : '#FAFAFA', fg: swapped ? '#FFFFFF' : '#111111', sub: swapped ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.35)', borderB: swapped ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)' },
        botBubble: { bg: swapped ? 'rgba(255,255,255,0.06)' : '#F3F4F6', fg: swapped ? '#FFFFFF' : '#111111' },
        userBubble: { bg: swapped ? '#FFFFFF' : '#111111', fg: swapped ? '#111111' : '#FFFFFF' },
        botIcon: { bg: swapped ? 'rgba(255,255,255,0.1)' : '#F3F4F6', fg: swapped ? '#FFFFFF' : '#111111' },
        input: { bg: swapped ? 'rgba(255,255,255,0.08)' : '#FFFFFF', border: swapped ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.06)', fg: swapped ? '#FFFFFF' : '#111111' },
        suggestion: { bg: swapped ? 'rgba(255,255,255,0.06)' : '#F9FAFB', border: swapped ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)', fg: swapped ? '#FFFFFF' : '#111111' },
        itemCard: { bg: swapped ? 'rgba(255,255,255,0.05)' : '#F9FAFB', border: swapped ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)', fg: swapped ? '#FFFFFF' : '#111111', price: swapped ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.35)' },
        font: "system-ui, sans-serif",
        fontBody: "system-ui, sans-serif",
      };
    case 'comic':
      return {
        fab: { bg: '#FF1744', fg: '#FFFFFF', shadow: '3px 3px 0px #000', border: '3px solid #000' },
        window: { bg: '#FFFDE7', fg: '#000000', border: '#000' },
        header: { bg: '#FFD600', fg: '#000000', sub: 'rgba(0,0,0,0.5)', borderB: '#000' },
        botBubble: { bg: '#E3F2FD', fg: '#000000' },
        userBubble: { bg: '#FF1744', fg: '#FFFFFF' },
        botIcon: { bg: '#FFD600', fg: '#000000' },
        input: { bg: '#FFFFFF', border: '#000', fg: '#000000' },
        suggestion: { bg: '#FFFFFF', border: '#000', fg: '#000000' },
        itemCard: { bg: '#FFFFFF', border: '#000', fg: '#000000', price: 'rgba(0,0,0,0.5)' },
        font: "'Bangers', cursive",
        fontBody: "'Comic Sans MS', cursive",
      };
    case 'fresh':
      return {
        fab: { bg: swapped ? '#fff6d5' : '#134230', fg: swapped ? '#134230' : '#fff6d5', shadow: '0 4px 16px rgba(19,66,48,0.3)' },
        window: { bg: swapped ? '#fff6d5' : '#134230', fg: swapped ? '#134230' : '#fff6d5', border: swapped ? 'rgba(19,66,48,0.2)' : 'rgba(255,246,213,0.2)' },
        header: { bg: swapped ? 'rgba(19,66,48,0.08)' : 'rgba(255,246,213,0.1)', fg: swapped ? '#134230' : '#fff6d5', sub: swapped ? 'rgba(19,66,48,0.5)' : 'rgba(255,246,213,0.5)', borderB: swapped ? 'rgba(19,66,48,0.15)' : 'rgba(255,246,213,0.15)' },
        botBubble: { bg: swapped ? 'rgba(19,66,48,0.08)' : 'rgba(255,246,213,0.08)', fg: swapped ? '#134230' : '#fff6d5' },
        userBubble: { bg: swapped ? '#134230' : '#fff6d5', fg: swapped ? '#fff6d5' : '#134230' },
        botIcon: { bg: swapped ? 'rgba(19,66,48,0.12)' : 'rgba(255,246,213,0.12)', fg: swapped ? '#134230' : '#fff6d5' },
        input: { bg: swapped ? 'rgba(19,66,48,0.08)' : 'rgba(255,246,213,0.1)', border: swapped ? 'rgba(19,66,48,0.15)' : 'rgba(255,246,213,0.15)', fg: swapped ? '#134230' : '#fff6d5' },
        suggestion: { bg: swapped ? 'rgba(19,66,48,0.06)' : 'rgba(255,246,213,0.06)', border: swapped ? 'rgba(19,66,48,0.12)' : 'rgba(255,246,213,0.12)', fg: swapped ? '#134230' : '#fff6d5' },
        itemCard: { bg: swapped ? 'rgba(19,66,48,0.05)' : 'rgba(255,246,213,0.05)', border: swapped ? 'rgba(19,66,48,0.1)' : 'rgba(255,246,213,0.1)', fg: swapped ? '#134230' : '#fff6d5', price: swapped ? 'rgba(19,66,48,0.5)' : 'rgba(255,246,213,0.5)' },
        font: "system-ui, sans-serif",
        fontBody: "system-ui, sans-serif",
      };
    case 'cloud':
      return {
        fab: { bg: '#7CB9E8', fg: '#FFFFFF', shadow: '0 4px 16px rgba(124,185,232,0.35)' },
        window: { bg: swapped ? '#E8F4FD' : '#F5F0E8', fg: swapped ? '#4A6B82' : '#5A4E3C', border: 'rgba(124,185,232,0.2)' },
        header: { bg: swapped ? '#dbedf7' : '#faf5ed', fg: swapped ? '#4A6B82' : '#5A4E3C', sub: swapped ? 'rgba(74,107,130,0.5)' : 'rgba(90,78,60,0.5)', borderB: 'rgba(124,185,232,0.25)' },
        botBubble: { bg: 'rgba(124,185,232,0.1)', fg: swapped ? '#4A6B82' : '#5A4E3C' },
        userBubble: { bg: '#7CB9E8', fg: '#FFFFFF' },
        botIcon: { bg: 'rgba(124,185,232,0.15)', fg: '#7CB9E8' },
        input: { bg: '#FFFFFF', border: 'rgba(124,185,232,0.3)', fg: swapped ? '#4A6B82' : '#5A4E3C' },
        suggestion: { bg: 'rgba(124,185,232,0.06)', border: 'rgba(124,185,232,0.15)', fg: swapped ? '#4A6B82' : '#5A4E3C' },
        itemCard: { bg: 'rgba(124,185,232,0.06)', border: 'rgba(124,185,232,0.12)', fg: swapped ? '#4A6B82' : '#5A4E3C', price: 'rgba(90,78,60,0.5)' },
        font: "'Quicksand', sans-serif",
        fontBody: "'Quicksand', sans-serif",
      };
    default: {
      // Default theme with optional custom colors
      const primary = catalogPrimaryColor || 'hsl(var(--primary))';
      const bg = swapped ? '#FFFFFF' : (catalogBgColor || '#001635');
      const fg = swapped ? (catalogTextColor || '#111111') : (catalogTextColor || '#FFFFFF');
      const cardBg = catalogCardColor || (swapped ? '#F3F4F6' : 'rgba(255,255,255,0.06)');
      const fgAlpha = (a: number) => swapped ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`;
      return {
        fab: { bg: primary, fg: '#FFFFFF', shadow: `0 4px 16px ${primary}50` },
        window: { bg, fg, border: fgAlpha(0.1) },
        header: { bg: swapped ? '#F3F4F6' : `${bg}ee`, fg, sub: fgAlpha(0.5), borderB: fgAlpha(0.1) },
        botBubble: { bg: cardBg, fg },
        userBubble: { bg: primary, fg: '#FFFFFF' },
        botIcon: { bg: `${primary}20`, fg: primary },
        input: { bg: fgAlpha(0.06), border: fgAlpha(0.12), fg },
        suggestion: { bg: fgAlpha(0.05), border: fgAlpha(0.1), fg },
        itemCard: { bg: cardBg, border: fgAlpha(0.08), fg, price: fgAlpha(0.5) },
        font: "system-ui, sans-serif",
        fontBody: "system-ui, sans-serif",
      };
    }
  }
};

const CatalogChatbot = ({ catalogItems, categories, cart, storeName, onAddToCart, theme, swapped = false, catalogPrimaryColor, catalogBgColor, catalogTextColor, catalogCardColor ,
  currencySymbol = "₹"
}: CatalogChatbotProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const t = getThemeConfig(theme, swapped, catalogPrimaryColor, catalogBgColor, catalogTextColor, catalogCardColor);
  const isComic = theme === 'comic';

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (isOpen && messages.length === 0) {
      const greeting: Message = {
        id: Date.now().toString(),
        type: "bot",
        text: `Welcome to ${storeName}! 👋 I'm your catalog assistant. How can I help you today?`,
        suggestions: ["Show bestsellers", "Suggest a combo", "Vegetarian options", "What's in my cart?"]
      };
      setMessages([greeting]);
    }
  }, [isOpen, storeName]);

  const getBestsellers = (): CatalogItem[] => catalogItems.filter(item => item.is_bestseller).slice(0, 4);
  const getVegetarianItems = (): CatalogItem[] => catalogItems.filter(item => item.is_vegetarian).slice(0, 4);
  const getNonVegItems = (): CatalogItem[] => catalogItems.filter(item => !item.is_vegetarian).slice(0, 4);

  const getCategoryItems = (categoryName: string): CatalogItem[] => {
    const category = categories.find(c => c.name.toLowerCase().includes(categoryName.toLowerCase()));
    if (!category) return [];
    return catalogItems.filter(item => item.category_id === category.id).slice(0, 4);
  };

  const searchItems = (query: string): CatalogItem[] => {
    return catalogItems.filter(item =>
      item.name.toLowerCase().includes(query.toLowerCase()) ||
      (item.description && item.description.toLowerCase().includes(query.toLowerCase()))
    ).slice(0, 4);
  };

  const getRandomPairing = (): { main: CatalogItem; sides: CatalogItem[] } | null => {
    const itemsWithPairings = catalogItems.filter(item => item.recommended_pairing && item.recommended_pairing.length > 0);
    if (itemsWithPairings.length === 0) {
      const categoryIds = [...new Set(catalogItems.map(item => item.category_id))];
      if (categoryIds.length < 2) return null;
      const mainItem = catalogItems[Math.floor(Math.random() * catalogItems.length)];
      const sideItems = catalogItems.filter(item => item.category_id !== mainItem.category_id).slice(0, 2);
      return { main: mainItem, sides: sideItems };
    }
    const mainItem = itemsWithPairings[Math.floor(Math.random() * itemsWithPairings.length)];
    const sides = catalogItems.filter(item =>
      mainItem.recommended_pairing!.some(p => item.name.toLowerCase().includes(p.toLowerCase()))
    ).slice(0, 2);
    return { main: mainItem, sides };
  };

  const getComboSuggestion = (): { items: CatalogItem[]; message: string } => {
    const pairing = getRandomPairing();
    if (pairing && pairing.sides.length > 0) {
      const allItems = [pairing.main, ...pairing.sides];
      const totalPrice = allItems.reduce((sum, item) => sum + item.price, 0);
      return { items: allItems, message: `Here's a perfect combo for you! 🍽️\n\n**${pairing.main.name}** goes great with ${pairing.sides.map(s => s.name).join(" and ")}!\n\nTotal: ${currencySymbol}${totalPrice}` };
    }
    const popular = getBestsellers().slice(0, 3);
    if (popular.length > 0) {
      const totalPrice = popular.reduce((sum, item) => sum + item.price, 0);
      return { items: popular, message: `Try our popular picks! 🌟\n\n${popular.map(p => p.name).join(", ")}\n\nTotal: ${currencySymbol}${totalPrice}` };
    }
    return { items: [], message: "Sorry, I couldn't find any combos right now." };
  };

  const getCartSummary = (): string => {
    if (cart.length === 0) return "Your cart is empty! Would you like me to suggest something delicious? 🍽️";
    const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
    const totalPrice = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const itemList = cart.map(item => `• ${item.name} x${item.quantity}`).join("\n");
    return `Your cart (${totalItems} items):\n\n${itemList}\n\n**Total: ${currencySymbol}${totalPrice}**\n\nWould you like to add anything else?`;
  };

  const getCartRecommendations = (): CatalogItem[] => {
    if (cart.length === 0) return getBestsellers();
    const cartCategoryIds = new Set(cart.map(item => item.category_id));
    const recommendedNames = new Set<string>();
    cart.forEach(cartItem => {
      if (cartItem.recommended_pairing) {
        cartItem.recommended_pairing.forEach(p => recommendedNames.add(p.toLowerCase()));
      }
    });
    const recommendations = catalogItems.filter(item => {
      const notInCart = !cart.some(c => c.id === item.id);
      const matchesPairing = [...recommendedNames].some(r => item.name.toLowerCase().includes(r));
      const differentCategory = !cartCategoryIds.has(item.category_id);
      return notInCart && (matchesPairing || differentCategory);
    }).slice(0, 3);
    return recommendations.length > 0 ? recommendations : getBestsellers().filter(item => !cart.some(c => c.id === item.id)).slice(0, 3);
  };

  const processUserMessage = (text: string): Message => {
    const lowerText = text.toLowerCase();
    let responseText = "";
    let suggestions: string[] = [];
    let items: CatalogItem[] = [];

    if (lowerText.match(/^(hi|hello|hey|hola|namaste)/)) {
      responseText = `Hello! 👋 Welcome to ${storeName}! I'm here to help you explore our catalog and find the perfect meal. What are you in the mood for?`;
      suggestions = ["Show bestsellers", "Vegetarian options", "Suggest a combo", "Browse categories"];
    } else if (lowerText.includes("bestseller") || lowerText.includes("popular") || lowerText.includes("best")) {
      items = getBestsellers();
      responseText = items.length > 0 ? "Here are our most popular items! 🌟 These are customer favorites:" : "I couldn't find any bestsellers marked. Let me show you some great options!";
      suggestions = ["Suggest a combo", "Vegetarian options", "Add to cart"];
    } else if (lowerText.includes("veg") && !lowerText.includes("non")) {
      items = getVegetarianItems();
      responseText = items.length > 0 ? "Here are our delicious vegetarian options! 🥗" : "Sorry, I couldn't find vegetarian items at the moment.";
      suggestions = ["Show bestsellers", "Suggest a combo", "Non-veg options"];
    } else if (lowerText.includes("non-veg") || lowerText.includes("nonveg") || lowerText.includes("meat") || lowerText.includes("chicken")) {
      items = getNonVegItems();
      responseText = items.length > 0 ? "Here are our non-vegetarian specialties! 🍗" : "Sorry, I couldn't find non-vegetarian items at the moment.";
      suggestions = ["Show bestsellers", "Vegetarian options", "Suggest a combo"];
    } else if (lowerText.includes("combo") || lowerText.includes("pair") || lowerText.includes("suggest") || lowerText.includes("recommend")) {
      const combo = getComboSuggestion();
      responseText = combo.message;
      items = combo.items;
      suggestions = ["Another combo", "Vegetarian combo", "Show bestsellers"];
    } else if (lowerText.includes("cart") || lowerText.includes("order") || (lowerText.includes("what") && lowerText.includes("have"))) {
      responseText = getCartSummary();
      items = getCartRecommendations();
      if (items.length > 0 && cart.length > 0) responseText += "\n\n**You might also like:**";
      suggestions = cart.length > 0 ? ["Suggest more", "View full cart", "Place order"] : ["Show bestsellers", "Suggest a combo"];
    } else if (lowerText.includes("categor") || lowerText.includes("browse") || lowerText.includes("catalog")) {
      const categoryNames = categories.map(c => c.name).slice(0, 4);
      responseText = `Here are our catalog categories:\n\n${categoryNames.map(c => `• ${c}`).join("\n")}\n\nWhich category interests you?`;
      suggestions = categoryNames.slice(0, 4);
    } else if (lowerText.includes("price") || lowerText.includes("cost") || lowerText.includes("how much")) {
      const searchTerm = text.replace(/price|cost|how much|is|the|of|for|\?/gi, "").trim();
      if (searchTerm) {
        items = searchItems(searchTerm);
        responseText = items.length > 0 ? `Here's what I found for "${searchTerm}":\n\n${items.map(i => `• ${i.name}: ${currencySymbol}${i.price}`).join("\n")}` : `I couldn't find items matching "${searchTerm}". Would you like to browse our catalog?`;
      } else {
        responseText = "Which item's price would you like to know? Just ask me!";
      }
      suggestions = ["Show bestsellers", "Browse categories"];
    } else if (lowerText.includes("spicy") || lowerText.includes("hot")) {
      responseText = "Looking for something spicy? 🌶️ I'd recommend checking our main productes! You can also add spice level notes when ordering.";
      suggestions = ["Show main productes", "Mild options", "Suggest a combo"];
    } else if (lowerText.includes("dessert") || lowerText.includes("sweet") || lowerText.includes("ice")) {
      items = getCategoryItems("dessert");
      if (items.length === 0) items = getCategoryItems("sweet");
      responseText = items.length > 0 ? "Here are our sweet treats! 🍰" : "I couldn't find desserts, but let me show you our bestsellers!";
      if (items.length === 0) items = getBestsellers();
      suggestions = ["Show beverages", "Suggest a combo"];
    } else if (lowerText.includes("drink") || lowerText.includes("beverage") || lowerText.includes("juice") || lowerText.includes("coffee") || lowerText.includes("tea")) {
      items = getCategoryItems("beverage");
      if (items.length === 0) items = getCategoryItems("drink");
      responseText = items.length > 0 ? "Here are our refreshing beverages! 🥤" : "I couldn't find beverages, but let me show you our bestsellers!";
      if (items.length === 0) items = getBestsellers();
      suggestions = ["Show desserts", "Suggest a combo"];
    } else if (lowerText.match(/(thank|bye|goodbye|see you)/)) {
      responseText = "You're welcome! 😊 Enjoy your meal at " + storeName + "! Feel free to ask if you need anything else.";
      suggestions = ["Start over", "Show catalog"];
    } else if (lowerText.includes("help") || lowerText === "?") {
      responseText = `I can help you with:\n\n• Finding productes (vegetarian, non-veg, desserts)\n• Suggesting combos and pairings\n• Showing bestsellers\n• Checking your cart\n• Browsing categories\n\nJust ask away! 🍽️`;
      suggestions = ["Show bestsellers", "Suggest a combo", "Browse categories"];
    } else {
      items = searchItems(text);
      if (items.length > 0) {
        responseText = `Here's what I found for "${text}":`;
        suggestions = ["Add to cart", "Suggest similar", "Show bestsellers"];
      } else {
        const categoryItems = getCategoryItems(text);
        if (categoryItems.length > 0) {
          items = categoryItems;
          responseText = `Here are items from ${text}:`;
        } else {
          responseText = `I couldn't find "${text}" in our catalog. Would you like me to suggest something else?`;
          suggestions = ["Show bestsellers", "Browse categories", "Suggest a combo"];
        }
      }
    }

    return { id: Date.now().toString(), type: "bot", text: responseText, suggestions: suggestions.length > 0 ? suggestions : undefined, items: items.length > 0 ? items : undefined };
  };

  const handleSend = () => {
    if (!inputText.trim()) return;
    const userMessage: Message = { id: Date.now().toString(), type: "user", text: inputText };
    setMessages(prev => [...prev, userMessage]);
    setInputText("");
    setIsTyping(true);
    setTimeout(() => {
      const botResponse = processUserMessage(inputText);
      setMessages(prev => [...prev, botResponse]);
      setIsTyping(false);
    }, 500 + Math.random() * 500);
  };

  const handleSuggestionClick = (suggestion: string) => {
    const userMessage: Message = { id: Date.now().toString(), type: "user", text: suggestion };
    setMessages(prev => [...prev, userMessage]);
    setIsTyping(true);
    setTimeout(() => {
      const botResponse = processUserMessage(suggestion);
      setMessages(prev => [...prev, botResponse]);
      setIsTyping(false);
    }, 500 + Math.random() * 500);
  };

  const handleItemClick = (item: CatalogItem) => {
    onAddToCart(item);
    const confirmMessage: Message = {
      id: Date.now().toString(),
      type: "bot",
      text: `Added **${item.name}** to your cart! 🛒\n\nWould you like anything else?`,
      suggestions: ["Suggest a pairing", "View cart", "Show more options"]
    };
    setMessages(prev => [...prev, confirmMessage]);
  };

  return (
    <>
      {/* FAB */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="fixed bottom-24 right-4 z-50 w-14 h-14 rounded-full flex items-center justify-center transition-all duration-300"
        style={{
          backgroundColor: t.fab.bg,
          color: t.fab.fg,
          boxShadow: t.fab.shadow,
          border: isComic ? '3px solid #000' : 'none',
          transform: isOpen ? 'rotate(90deg)' : 'rotate(0deg)',
        }}
      >
        {isOpen ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
      </button>

      {/* Chat Window */}
      <div
        className={cn(
          "fixed bottom-40 right-4 z-50 w-[340px] max-w-[calc(100vw-2rem)]",
          "transition-all duration-300 transform origin-bottom-right",
          "flex flex-col overflow-hidden",
          isOpen ? "scale-100 opacity-100" : "scale-95 opacity-0 pointer-events-none"
        )}
        style={{
          maxHeight: "min(450px, calc(100vh - 250px))",
          backgroundColor: t.window.bg,
          color: t.window.fg,
          border: isComic ? '3px solid #000' : `1px solid ${t.window.border}`,
          borderRadius: isComic ? '16px' : '16px',
          boxShadow: isComic ? '6px 6px 0px #000' : '0 8px 32px rgba(0,0,0,0.15)',
          backdropFilter: 'blur(20px)',
          fontFamily: t.fontBody,
        }}
      >
        {/* Header */}
        <div
          className="p-4 flex items-center gap-3"
          style={{
            backgroundColor: t.header.bg,
            borderBottom: isComic ? '3px solid #000' : `1px solid ${t.header.borderB}`,
          }}
        >
          <div className="w-10 h-10 rounded-full flex items-center justify-center overflow-hidden" style={{ backgroundColor: t.botIcon.bg }}>
            <span
              role="img"
              aria-label="Bisionn Assistant"
              className="h-6 w-6 inline-block"
              style={{
                backgroundColor: t.botIcon.fg,
                WebkitMaskImage: `url(${bisionnAssistantIcon})`,
                maskImage: `url(${bisionnAssistantIcon})`,
                WebkitMaskRepeat: 'no-repeat',
                maskRepeat: 'no-repeat',
                WebkitMaskPosition: 'center',
                maskPosition: 'center',
                WebkitMaskSize: 'contain',
                maskSize: 'contain',
              }}
            />
          </div>
          <div className="flex-1">
            <h3 className="font-semibold text-sm tracking-wide" style={{ color: t.header.fg, fontFamily: t.font }}>
              BISIONN ASSISTANT
            </h3>
            <p className="text-xs" style={{ color: t.header.sub }}>
              Ask me anything about our catalog!
            </p>
          </div>
          <button
            className="h-8 w-8 rounded-full flex items-center justify-center transition-opacity hover:opacity-70"
            style={{ color: t.header.sub }}
            onClick={() => setIsOpen(false)}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map((message) => (
            <div key={message.id} className={cn("flex gap-2", message.type === "user" ? "justify-end" : "justify-start")}>
              {message.type === "bot" && (
                <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 overflow-hidden" style={{ backgroundColor: t.botIcon.bg }}>
                  <span
                    role="img"
                    aria-label="Bisionn Assistant"
                    className="h-5 w-5 inline-block"
                    style={{
                      backgroundColor: t.botIcon.fg,
                      WebkitMaskImage: `url(${bisionnAssistantIcon})`,
                      maskImage: `url(${bisionnAssistantIcon})`,
                      WebkitMaskRepeat: 'no-repeat',
                      maskRepeat: 'no-repeat',
                      WebkitMaskPosition: 'center',
                      maskPosition: 'center',
                      WebkitMaskSize: 'contain',
                      maskSize: 'contain',
                    }}
                  />
                </div>
              )}
              <div
                className="max-w-[80%] rounded-2xl px-4 py-2.5"
                style={{
                  backgroundColor: message.type === "user" ? t.userBubble.bg : t.botBubble.bg,
                  color: message.type === "user" ? t.userBubble.fg : t.botBubble.fg,
                  borderBottomRightRadius: message.type === "user" ? '4px' : undefined,
                  borderBottomLeftRadius: message.type === "bot" ? '4px' : undefined,
                  border: isComic ? '2px solid #000' : 'none',
                  boxShadow: isComic ? '2px 2px 0px #000' : 'none',
                  fontFamily: t.fontBody,
                }}
              >
                <p className="text-sm whitespace-pre-wrap">{message.text}</p>

                {/* Item suggestions */}
                {message.items && message.items.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {message.items.map((item) => (
                      <button
                        key={item.id}
                        onClick={() => handleItemClick(item)}
                        className="w-full rounded-lg p-2.5 text-left transition-all group hover:scale-[1.01]"
                        style={{
                          backgroundColor: t.itemCard.bg,
                          border: isComic ? '2px solid #000' : `1px solid ${t.itemCard.border}`,
                          borderRadius: isComic ? '10px' : '8px',
                          boxShadow: isComic ? '2px 2px 0px #000' : 'none',
                        }}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className={cn("w-2 h-2 rounded-full flex-shrink-0", item.is_vegetarian ? "bg-green-500" : "bg-red-500")} />
                              <span className="text-sm font-medium truncate" style={{ color: t.itemCard.fg, fontFamily: t.font }}>{item.name}</span>
                              {item.is_bestseller && <Sparkles className="h-3 w-3 text-yellow-500 flex-shrink-0" />}
                            </div>
                            <p className="text-xs mt-0.5" style={{ color: t.itemCard.price }}>{currencySymbol}{item.price}</p>
                          </div>
                          <div className="ml-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            <ShoppingCart className="h-4 w-4" style={{ color: t.botIcon.fg }} />
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {/* Quick suggestions */}
                {message.suggestions && message.suggestions.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {message.suggestions.map((suggestion, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleSuggestionClick(suggestion)}
                        className="text-xs px-2.5 py-1.5 rounded-full transition-all hover:scale-[1.02]"
                        style={{
                          backgroundColor: t.suggestion.bg,
                          border: isComic ? '2px solid #000' : `1px solid ${t.suggestion.border}`,
                          color: t.suggestion.fg,
                          fontFamily: t.fontBody,
                        }}
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {message.type === "user" && (
                <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: t.botBubble.bg }}>
                  <User className="h-4 w-4" style={{ color: t.botBubble.fg }} />
                </div>
              )}
            </div>
          ))}

          {/* Typing indicator */}
          {isTyping && (
            <div className="flex gap-2 justify-start">
              <div className="w-8 h-8 rounded-full flex items-center justify-center overflow-hidden" style={{ backgroundColor: t.botIcon.bg }}>
                <span
                  role="img"
                  aria-label="Bisionn Assistant"
                  className="h-5 w-5 inline-block"
                  style={{
                    backgroundColor: t.botIcon.fg,
                    WebkitMaskImage: `url(${bisionnAssistantIcon})`,
                    maskImage: `url(${bisionnAssistantIcon})`,
                    WebkitMaskRepeat: 'no-repeat',
                    maskRepeat: 'no-repeat',
                    WebkitMaskPosition: 'center',
                    maskPosition: 'center',
                    WebkitMaskSize: 'contain',
                    maskSize: 'contain',
                  }}
                />
              </div>
              <div className="rounded-2xl rounded-bl-md px-4 py-3" style={{ backgroundColor: t.botBubble.bg }}>
                <div className="flex gap-1">
                  {[0, 150, 300].map(delay => (
                    <span key={delay} className="w-2 h-2 rounded-full animate-bounce" style={{ backgroundColor: t.header.sub, animationDelay: `${delay}ms` }} />
                  ))}
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className="p-3" style={{ borderTop: isComic ? '3px solid #000' : `1px solid ${t.header.borderB}`, backgroundColor: t.window.bg }}>
          <form onSubmit={(e) => { e.preventDefault(); handleSend(); }} className="flex gap-2">
            <input
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Ask about our catalog..."
              className="flex-1 h-10 px-3 text-sm rounded-lg outline-none"
              style={{
                backgroundColor: t.input.bg,
                border: isComic ? '2px solid #000' : `1px solid ${t.input.border}`,
                color: t.input.fg,
                fontFamily: t.fontBody,
              }}
            />
            <button
              type="submit"
              disabled={!inputText.trim()}
              className="h-10 w-10 rounded-lg flex items-center justify-center transition-opacity disabled:opacity-40"
              style={{
                backgroundColor: t.fab.bg,
                color: t.fab.fg,
                border: isComic ? '2px solid #000' : 'none',
                boxShadow: isComic ? '2px 2px 0px #000' : 'none',
              }}
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </>
  );
};

export default CatalogChatbot;
