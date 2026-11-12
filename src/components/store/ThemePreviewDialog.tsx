import { SOFTWARE_PRIMARY_COLOR, SOFTWARE_SURFACE_COLOR } from "@/lib/brand";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ShoppingCart, Star, Search, Plus, Minus, ChevronLeft, Wifi, Battery, Signal, X, Trash2, StickyNote, CheckCircle2, ArrowRight, Package } from "lucide-react";
import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface ThemePreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  theme: string;
  storeName: string;
  swapped?: boolean;
  onApply?: () => void;
}

interface CartItem {
  name: string;
  price: number;
  qty: number;
  note: string;
  veg: boolean;
}

const MENU_ITEMS = [
  { name: "Classic Burger", price: 199, desc: "Juicy patty with fresh veggies", veg: false, best: true },
  { name: "Margherita Pizza", price: 249, desc: "Fresh mozzarella & basil", veg: true, best: false },
  { name: "Caesar Salad", price: 179, desc: "Crisp romaine, parmesan", veg: true, best: false },
  { name: "Grilled Chicken", price: 329, desc: "Herb-marinated & smoky", veg: false, best: true },
  { name: "Pasta Alfredo", price: 269, desc: "Creamy white sauce pasta", veg: true, best: false },
  { name: "Chocolate Shake", price: 149, desc: "Rich & creamy milkshake", veg: true, best: false },
];

const CATEGORIES = ["All", "🥬 Veg", "🍖 Non-Veg", "⭐ Best"];

type Screen = "catalog" | "cart" | "order-placed";

const ThemePreviewDialog = ({ open, onOpenChange, theme, storeName, swapped = false, onApply }: ThemePreviewDialogProps) => {
  const [activeCategory, setActiveCategory] = useState("All");
  const [cart, setCart] = useState<Record<string, CartItem>>({});
  const [screen, setScreen] = useState<Screen>("catalog");
  const [editingNote, setEditingNote] = useState<string | null>(null);
  const [noteText, setNoteText] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const displayName = storeName || "Your Store";

  const filteredItems = MENU_ITEMS.filter(item => {
    const catMatch = activeCategory === "All" ||
      (activeCategory === "🥬 Veg" && item.veg) ||
      (activeCategory === "🍖 Non-Veg" && !item.veg) ||
      (activeCategory === "⭐ Best" && item.best);
    const searchMatch = !searchQuery || item.name.toLowerCase().includes(searchQuery.toLowerCase());
    return catMatch && searchMatch;
  });

  const cartItems = Object.values(cart);
  const cartCount = cartItems.reduce((a, b) => a + b.qty, 0);
  const cartTotal = cartItems.reduce((t, i) => t + i.price * i.qty, 0);

  const addToCart = useCallback((item: typeof MENU_ITEMS[0]) => {
    setCart(prev => {
      const existing = prev[item.name];
      return { ...prev, [item.name]: { name: item.name, price: item.price, qty: (existing?.qty || 0) + 1, note: existing?.note || "", veg: item.veg } };
    });
  }, []);

  const updateQty = useCallback((name: string, delta: number) => {
    setCart(prev => {
      const existing = prev[name];
      if (!existing) return prev;
      const newQty = existing.qty + delta;
      if (newQty <= 0) {
        const next = { ...prev };
        delete next[name];
        return next;
      }
      return { ...prev, [name]: { ...existing, qty: newQty } };
    });
  }, []);

  const removeFromCart = useCallback((name: string) => {
    setCart(prev => {
      const next = { ...prev };
      delete next[name];
      return next;
    });
  }, []);

  const saveNote = useCallback((name: string) => {
    setCart(prev => ({
      ...prev,
      [name]: { ...prev[name], note: noteText },
    }));
    setEditingNote(null);
    setNoteText("");
  }, [noteText]);

  const resetAll = useCallback(() => {
    setCart({});
    setScreen("catalog");
    setActiveCategory("All");
    setSearchQuery("");
    setEditingNote(null);
    setNoteText("");
  }, []);

  const placeOrder = useCallback(() => {
    setScreen("order-placed");
  }, []);

  const getThemeStyles = () => {
    switch (theme) {
      case "comic": {
        if (swapped) {
          return {
            bg: "#FFF5E6", headerBg: "#f0ae3a", fg: "#2a0f16", accent: "#812d48",
            accentSecondary: "#358484", cardBg: "#FFFBF0", border: "#3a1a24",
            fgMuted: "rgba(42,15,22,0.5)", fontHeader: "'Bangers', cursive",
            fontBody: "'Comic Sans MS', cursive", headerBorder: "4px solid #3a1a24",
            cardBorder: "2px solid #3a1a24", cardShadow: "3px 3px 0px #3a1a24",
            cartBg: "#812d48", cartFg: "#FFF", filterActive: "#358484",
            filterActiveFg: "#FFF", filterBorder: "1.5px solid #3a1a24", rounded: "12px",
          };
        }
        return {
          bg: "#FFF9C4", headerBg: "#FFD600", fg: "#000000", accent: "#FF1744",
          accentSecondary: "#2979FF", cardBg: "#FFF", border: "#000",
          fgMuted: "rgba(0,0,0,0.5)", fontHeader: "'Bangers', cursive",
          fontBody: "'Comic Sans MS', cursive", headerBorder: "4px solid #000",
          cardBorder: "2px solid #000", cardShadow: "3px 3px 0px #000",
          cartBg: "#FF1744", cartFg: "#FFF", filterActive: "#2979FF",
          filterActiveFg: "#FFF", filterBorder: "1.5px solid #000", rounded: "12px",
        };
      }
      case "minimal": {
        const bg = swapped ? '#111111' : '#FFFFFF';
        const fg = swapped ? '#FFFFFF' : '#111111';
        const fgMuted = swapped ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.35)';
        const border = swapped ? 'rgba(255,255,255,0.1)' : '#e5e7eb';
        const cardBg = swapped ? 'rgba(255,255,255,0.05)' : '#FFFFFF';
        return {
          bg, fg, fgMuted, border, cardBg, accent: fg,
          headerBg: bg, cartBg: fg, cartFg: bg, fontHeader: "inherit",
          fontBody: "inherit", headerBorder: `1px solid ${border}`,
          cardBorder: `1px solid ${border}`, cardShadow: "none",
          filterActive: fg, filterActiveFg: bg, filterBorder: `1px solid ${border}`,
          rounded: "9999px",
        };
      }
      case "elegant": {
        const bg = swapped ? '#8B7332' : '#FFFDF7';
        const fg = swapped ? '#FFFDF7' : '#8B7332';
        const fgMuted = swapped ? 'rgba(255,253,247,0.45)' : 'rgba(0,0,0,0.35)';
        const accent = '#D4AF37';
        const border = swapped ? 'rgba(255,253,247,0.25)' : 'rgba(212,175,55,0.25)';
        const cardBg = swapped ? 'rgba(255,253,247,0.1)' : '#FFFFFF';
        return {
          bg, fg, fgMuted, border, cardBg, accent,
          headerBg: bg, cartBg: accent, cartFg: "#FFF",
          fontHeader: "'Playfair Display', Georgia, serif",
          fontBody: "'Cormorant Garamond', serif",
          headerBorder: `1px solid ${border}`, cardBorder: `1px solid ${border}`,
          cardShadow: "none", filterActive: accent, filterActiveFg: "#FFF",
          filterBorder: `1px solid ${border}`, rounded: "8px",
        };
      }
      case "coffee": {
        const bg = swapped ? '#5e2c1e' : '#d9bd9c';
        const fg = swapped ? '#d9bd9c' : '#5e2c1e';
        const fgMuted = swapped ? 'rgba(217,189,156,0.5)' : 'rgba(94,44,30,0.5)';
        const border = swapped ? 'rgba(217,189,156,0.22)' : 'rgba(94,44,30,0.22)';
        const cardBg = swapped ? 'rgba(217,189,156,0.06)' : '#d4b592';
        return {
          bg, fg, fgMuted, border, cardBg, accent: fg,
          headerBg: bg, cartBg: fg, cartFg: bg,
          fontHeader: "'Playfair Display', Georgia, serif",
          fontBody: "'Cormorant Garamond', serif",
          headerBorder: `2px solid ${border}`, cardBorder: `1px solid ${border}`,
          cardShadow: "none", filterActive: fg, filterActiveFg: bg,
          filterBorder: `1px solid ${border}`, rounded: "8px",
        };
      }
      case "fresh": {
        const bg = swapped ? '#fff6d5' : '#134230';
        const fg = swapped ? '#134230' : '#fff6d5';
        const fgMuted = swapped ? 'rgba(19,66,48,0.5)' : 'rgba(255,246,213,0.5)';
        const border = swapped ? 'rgba(19,66,48,0.25)' : 'rgba(255,246,213,0.25)';
        return {
          bg, fg, fgMuted, border, cardBg: bg, accent: fg,
          headerBg: bg, cartBg: fg, cartFg: bg,
          fontHeader: "inherit", fontBody: "inherit",
          headerBorder: `2px solid ${fg}`, cardBorder: `1px solid ${border}`,
          cardShadow: "none", filterActive: fg, filterActiveFg: bg,
          filterBorder: `1px solid ${border}`, rounded: "9999px",
        };
      }
      case "cloud": {
        const bg = swapped ? '#E8F4FD' : '#F5F0E8';
        const fg = swapped ? '#4A6B82' : '#5A4E3C';
        const accent = '#7CB9E8';
        return {
          bg, fg, fgMuted: `${fg}60`, border: `${accent}30`, cardBg: "#FFFFFF",
          accent, headerBg: bg, cartBg: accent, cartFg: "#FFF",
          fontHeader: "'Quicksand', sans-serif", fontBody: "'Quicksand', sans-serif",
          headerBorder: `1.5px solid ${accent}30`, cardBorder: `1px solid ${accent}25`,
          cardShadow: `0 2px 8px ${accent}15`, filterActive: accent,
          filterActiveFg: "#FFF", filterBorder: `1px solid ${accent}40`,
          rounded: "9999px",
        };
      }
      default: {
        const bg = swapped ? '#FFFFFF' : '#001635';
        const fg = swapped ? '#001635' : '#FFFFFF';
        const fgMuted = swapped ? 'rgba(0,22,53,0.35)' : 'rgba(255,255,255,0.3)';
        const border = swapped ? 'rgba(0,22,53,0.15)' : 'rgba(255,255,255,0.1)';
        const cardBg = swapped ? 'rgba(0,22,53,0.05)' : 'rgba(255,255,255,0.05)';
        const accent = SOFTWARE_PRIMARY_COLOR;
        return {
          bg, fg, fgMuted, border, cardBg, accent,
          headerBg: bg, cartBg: accent, cartFg: "#FFF",
          fontHeader: "inherit", fontBody: "inherit",
          headerBorder: `1px solid ${border}`, cardBorder: `1px solid ${border}`,
          cardShadow: "none", filterActive: accent, filterActiveFg: "#FFF",
          filterBorder: `1px solid ${border}`, rounded: "8px",
        };
      }
    }
  };

  const s = getThemeStyles();
  const cardRadius = s.rounded === "9999px" ? "16px" : "12px";

  const renderCatalogScreen = () => (
    <>
      {/* Header */}
      <div className="px-4 py-3 flex items-center justify-between shrink-0" style={{ borderBottom: s.headerBorder }}>
        <div className="w-6" />
        <span className="text-sm font-bold tracking-wide" style={{ color: theme === "default" ? s.accent : s.fg, fontFamily: s.fontHeader }}>
          {displayName}
        </span>
        <div className="relative">
          <ShoppingCart className="h-4 w-4 cursor-pointer" style={{ color: s.fg }} onClick={() => cartCount > 0 && setScreen("cart")} />
          {cartCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full text-[7px] font-bold flex items-center justify-center"
              style={{ backgroundColor: s.accent, color: s.cartFg }}>
              {cartCount}
            </span>
          )}
        </div>
      </div>

      {/* Search + Filters */}
      <div className="px-3 pt-2 pb-1 shrink-0" style={{ borderBottom: `1px solid ${s.border}` }}>
        <div className="flex items-center gap-2 rounded-lg px-3 py-1.5" style={{ backgroundColor: s.cardBg, border: s.cardBorder }}>
          <Search className="h-3 w-3 shrink-0" style={{ color: s.fgMuted }} />
          <input
            type="text"
            placeholder="Search catalog..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="text-[11px] bg-transparent border-none outline-none w-full placeholder:opacity-50"
            style={{ color: s.fg, fontFamily: s.fontBody }}
          />
          {searchQuery && (
            <X className="h-3 w-3 shrink-0 cursor-pointer" style={{ color: s.fgMuted }} onClick={() => setSearchQuery("")} />
          )}
        </div>
        <div className="flex gap-1.5 mt-2 pb-2 overflow-x-auto no-scrollbar">
          {CATEGORIES.map(cat => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className="px-2.5 py-1 text-[9px] font-semibold whitespace-nowrap shrink-0 transition-all duration-200"
              style={{
                backgroundColor: activeCategory === cat ? s.filterActive : 'transparent',
                color: activeCategory === cat ? s.filterActiveFg : s.fgMuted,
                border: s.filterBorder,
                borderRadius: s.rounded,
                fontFamily: s.fontBody,
                transform: activeCategory === cat ? 'scale(1.05)' : 'scale(1)',
              }}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Catalog Items */}
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-2">
        {filteredItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 gap-2">
            <Search className="h-6 w-6" style={{ color: s.fgMuted }} />
            <span className="text-[11px]" style={{ color: s.fgMuted, fontFamily: s.fontBody }}>No items found</span>
          </div>
        ) : (
          filteredItems.map(item => {
            const inCart = cart[item.name];
            return (
              <motion.div
                key={item.name}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-2.5 transition-all"
                style={{
                  backgroundColor: s.cardBg,
                  border: s.cardBorder,
                  borderRadius: cardRadius,
                  boxShadow: s.cardShadow,
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      {item.best && <Star className="h-2.5 w-2.5 shrink-0 fill-current" style={{ color: s.accent }} />}
                      <span className="text-[11px] font-bold truncate" style={{ color: s.fg, fontFamily: s.fontHeader }}>
                        {item.name}
                      </span>
                      <span className="w-2.5 h-2.5 shrink-0 rounded-sm border flex items-center justify-center"
                        style={{ borderColor: item.veg ? '#22c55e' : '#ef4444' }}>
                        <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: item.veg ? '#22c55e' : '#ef4444' }} />
                      </span>
                    </div>
                    <p className="text-[9px] mt-0.5 line-clamp-1" style={{ color: s.fgMuted, fontFamily: s.fontBody }}>{item.desc}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[11px] font-bold" style={{ color: theme === "default" ? s.accent : s.fg, fontFamily: s.fontHeader }}>₹{item.price}</span>
                    {inCart ? (
                      <div className="flex items-center gap-0.5 rounded-full px-1" style={{ backgroundColor: `${s.accent}15`, border: `1px solid ${s.accent}40` }}>
                        <button onClick={() => updateQty(item.name, -1)}
                          className="w-5 h-5 rounded-full flex items-center justify-center"
                          style={{ backgroundColor: s.accent, color: s.cartFg }}>
                          <Minus className="h-2.5 w-2.5" />
                        </button>
                        <span className="text-[10px] font-bold w-4 text-center" style={{ color: s.fg }}>{inCart.qty}</span>
                        <button onClick={() => addToCart(item)}
                          className="w-5 h-5 rounded-full flex items-center justify-center"
                          style={{ backgroundColor: s.accent, color: s.cartFg }}>
                          <Plus className="h-2.5 w-2.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => addToCart(item)}
                        className="w-5 h-5 rounded-full flex items-center justify-center transition-transform hover:scale-110 active:scale-95"
                        style={{ backgroundColor: s.accent, border: `1px solid ${s.accent}` }}
                      >
                        <Plus className="h-3 w-3" style={{ color: s.cartFg }} />
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })
        )}
        {/* Spacer for floating cart bar */}
        {cartCount > 0 && <div className="h-14" />}
      </div>

      {/* Floating Cart Bar */}
      <AnimatePresence>
        {cartCount > 0 && (
          <motion.div
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 60, opacity: 0 }}
            className="absolute bottom-8 left-3 right-3 z-20 cursor-pointer"
            onClick={() => setScreen("cart")}
          >
            <div className="flex items-center justify-between px-4 py-2.5 text-[11px] font-bold"
              style={{
                backgroundColor: s.cartBg, color: s.cartFg,
                borderRadius: s.rounded === "9999px" ? "9999px" : "14px",
                fontFamily: s.fontHeader,
                boxShadow: '0 6px 24px rgba(0,0,0,0.3)',
              }}>
              <div className="flex items-center gap-2">
                <ShoppingCart className="h-3.5 w-3.5" />
                <span>{cartCount} {cartCount === 1 ? 'item' : 'items'}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span>₹{cartTotal}</span>
                <ArrowRight className="h-3 w-3" />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );

  const renderCartScreen = () => (
    <>
      {/* Cart Header */}
      <div className="px-4 py-3 flex items-center gap-3 shrink-0" style={{ borderBottom: s.headerBorder }}>
        <ChevronLeft className="h-4 w-4 cursor-pointer" style={{ color: s.fg }} onClick={() => setScreen("catalog")} />
        <span className="text-sm font-bold flex-1" style={{ color: s.fg, fontFamily: s.fontHeader }}>Your Order</span>
        <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold" style={{ backgroundColor: `${s.accent}20`, color: s.accent }}>
          {cartCount} items
        </span>
      </div>

      {/* Cart Items */}
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-2">
        {cartItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 gap-3">
            <ShoppingCart className="h-8 w-8" style={{ color: s.fgMuted }} />
            <span className="text-xs font-medium" style={{ color: s.fgMuted, fontFamily: s.fontBody }}>Your cart is empty</span>
            <button
              onClick={() => setScreen("catalog")}
              className="text-[10px] font-semibold px-3 py-1.5 rounded-full"
              style={{ backgroundColor: s.accent, color: s.cartFg }}
            >
              Browse Catalog
            </button>
          </div>
        ) : (
          <>
            {cartItems.map(item => (
              <motion.div
                key={item.name}
                layout
                className="p-2.5 space-y-1.5"
                style={{ backgroundColor: s.cardBg, border: s.cardBorder, borderRadius: cardRadius, boxShadow: s.cardShadow }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 shrink-0 rounded-sm border flex items-center justify-center"
                        style={{ borderColor: item.veg ? '#22c55e' : '#ef4444' }}>
                        <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: item.veg ? '#22c55e' : '#ef4444' }} />
                      </span>
                      <span className="text-[11px] font-bold truncate" style={{ color: s.fg, fontFamily: s.fontHeader }}>{item.name}</span>
                    </div>
                    {item.note && (
                      <p className="text-[8px] mt-0.5 italic pl-4" style={{ color: s.fgMuted }}>📝 {item.note}</p>
                    )}
                  </div>
                  <button onClick={() => removeFromCart(item.name)} className="p-1 rounded-full hover:opacity-70">
                    <Trash2 className="h-3 w-3" style={{ color: '#ef4444' }} />
                  </button>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1 rounded-full px-1" style={{ backgroundColor: `${s.accent}15`, border: `1px solid ${s.accent}30` }}>
                    <button onClick={() => updateQty(item.name, -1)} className="w-5 h-5 rounded-full flex items-center justify-center" style={{ backgroundColor: s.accent, color: s.cartFg }}>
                      <Minus className="h-2.5 w-2.5" />
                    </button>
                    <span className="text-[10px] font-bold w-4 text-center" style={{ color: s.fg }}>{item.qty}</span>
                    <button onClick={() => addToCart({ name: item.name, price: item.price, desc: "", veg: item.veg, best: false })} className="w-5 h-5 rounded-full flex items-center justify-center" style={{ backgroundColor: s.accent, color: s.cartFg }}>
                      <Plus className="h-2.5 w-2.5" />
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => { setEditingNote(item.name); setNoteText(item.note); }}
                      className="p-1 rounded-full hover:opacity-70"
                      title="Add note"
                    >
                      <StickyNote className="h-3 w-3" style={{ color: s.fgMuted }} />
                    </button>
                    <span className="text-[11px] font-bold" style={{ color: s.fg, fontFamily: s.fontHeader }}>₹{item.price * item.qty}</span>
                  </div>
                </div>
                {/* Inline note editor */}
                <AnimatePresence>
                  {editingNote === item.name && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                      <div className="flex gap-1.5 pt-1">
                        <input
                          type="text"
                          value={noteText}
                          onChange={(e) => setNoteText(e.target.value)}
                          placeholder="e.g. Less spicy, no onion..."
                          className="flex-1 text-[9px] px-2 py-1 rounded-md bg-transparent border outline-none"
                          style={{ borderColor: s.border, color: s.fg, fontFamily: s.fontBody }}
                          autoFocus
                        />
                        <button
                          onClick={() => saveNote(item.name)}
                          className="text-[8px] font-semibold px-2 py-1 rounded-md"
                          style={{ backgroundColor: s.accent, color: s.cartFg }}
                        >
                          Save
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            ))}

            {/* Order Summary */}
            <div className="p-2.5 space-y-1.5" style={{ backgroundColor: s.cardBg, border: s.cardBorder, borderRadius: cardRadius }}>
              <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: s.fgMuted }}>Bill Summary</span>
              <div className="flex justify-between text-[10px]" style={{ color: s.fg }}>
                <span style={{ fontFamily: s.fontBody }}>Subtotal</span>
                <span className="font-semibold">₹{cartTotal}</span>
              </div>
              <div className="flex justify-between text-[10px]" style={{ color: s.fgMuted }}>
                <span style={{ fontFamily: s.fontBody }}>Taxes (5%)</span>
                <span>₹{Math.round(cartTotal * 0.05)}</span>
              </div>
              <div className="border-t my-1" style={{ borderColor: s.border }} />
              <div className="flex justify-between text-[11px] font-bold" style={{ color: s.fg }}>
                <span style={{ fontFamily: s.fontHeader }}>Total</span>
                <span>₹{cartTotal + Math.round(cartTotal * 0.05)}</span>
              </div>
            </div>
            <div className="h-14" />
          </>
        )}
      </div>

      {/* Place Order Button */}
      {cartItems.length > 0 && (
        <div className="absolute bottom-8 left-3 right-3 z-20">
          <button
            onClick={placeOrder}
            className="w-full flex items-center justify-between px-4 py-2.5 text-[11px] font-bold transition-transform active:scale-[0.98]"
            style={{
              backgroundColor: s.cartBg, color: s.cartFg,
              borderRadius: s.rounded === "9999px" ? "9999px" : "14px",
              fontFamily: s.fontHeader,
              boxShadow: '0 6px 24px rgba(0,0,0,0.3)',
            }}
          >
            <span>Place Order</span>
            <span>₹{cartTotal + Math.round(cartTotal * 0.05)}</span>
          </button>
        </div>
      )}
    </>
  );

  const renderOrderPlaced = () => (
    <div className="flex-1 flex flex-col items-center justify-center px-6 gap-4">
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 200, damping: 15 }}
      >
        <div className="w-16 h-16 rounded-full flex items-center justify-center" style={{ backgroundColor: `${s.accent}20` }}>
          <CheckCircle2 className="h-8 w-8" style={{ color: s.accent }} />
        </div>
      </motion.div>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="text-center space-y-1.5">
        <h3 className="text-sm font-bold" style={{ color: s.fg, fontFamily: s.fontHeader }}>Order Placed! 🎉</h3>
        <p className="text-[10px]" style={{ color: s.fgMuted, fontFamily: s.fontBody }}>
          {cartCount} items • ₹{cartTotal + Math.round(cartTotal * 0.05)}
        </p>
        <p className="text-[9px]" style={{ color: s.fgMuted, fontFamily: s.fontBody }}>
          Order #DEMO-{Math.floor(Math.random() * 9000 + 1000)}
        </p>
      </motion.div>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} className="flex gap-2 mt-2">
        <button
          onClick={() => { resetAll(); }}
          className="text-[10px] font-semibold px-4 py-1.5 rounded-full border"
          style={{ borderColor: s.border, color: s.fg, fontFamily: s.fontBody }}
        >
          New Order
        </button>
        <button
          onClick={() => setScreen("catalog")}
          className="text-[10px] font-semibold px-4 py-1.5 rounded-full"
          style={{ backgroundColor: s.accent, color: s.cartFg, fontFamily: s.fontBody }}
        >
          Back to Catalog
        </button>
      </motion.div>
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) resetAll(); }}>
      <DialogContent className="sm:max-w-[460px] p-0 gap-0 overflow-hidden rounded-2xl border-border/50 bg-background/95 backdrop-blur-md shadow-2xl">
        <DialogHeader className="px-5 pt-5 pb-3 space-y-1">
          <DialogTitle className="text-sm font-semibold tracking-tight">
            Live Preview — <span className="capitalize text-primary">{theme}</span>
          </DialogTitle>
          <p className="text-[11px] text-muted-foreground">
            Fully interactive • Browse → Add → Customize → Place Order
          </p>
        </DialogHeader>

        {/* Phone Frame */}
        <div className="flex justify-center px-5 pb-3">
          <div className="relative w-[310px]">
            <div className="rounded-[2.5rem] border-[6px] border-foreground/70 dark:border-foreground/50 bg-black overflow-hidden shadow-[0_20px_60px_-15px_rgba(0,0,0,0.4)]">
              {/* Notch */}
              <div className="relative z-10 flex justify-center pt-1.5" style={{ backgroundColor: s.headerBg }}>
                <div className="w-24 h-[18px] bg-black rounded-full" />
              </div>
              {/* Status bar */}
              <div className="flex items-center justify-between px-5 py-0.5 text-[8px]" style={{ backgroundColor: s.headerBg, color: s.fg }}>
                <span className="font-semibold">9:41</span>
                <div className="flex items-center gap-1">
                  <Signal className="w-2.5 h-2.5" />
                  <Wifi className="w-2.5 h-2.5" />
                  <Battery className="w-3 h-2.5" />
                </div>
              </div>

              {/* Content area */}
              <div className="relative flex flex-col" style={{ height: 460, backgroundColor: s.bg }}>
                <AnimatePresence mode="wait">
                  {screen === "catalog" && (
                    <motion.div key="catalog" initial={{ x: -20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -20, opacity: 0 }} transition={{ duration: 0.15 }} className="flex flex-col h-full">
                      {renderCatalogScreen()}
                    </motion.div>
                  )}
                  {screen === "cart" && (
                    <motion.div key="cart" initial={{ x: 20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 20, opacity: 0 }} transition={{ duration: 0.15 }} className="flex flex-col h-full">
                      {renderCartScreen()}
                    </motion.div>
                  )}
                  {screen === "order-placed" && (
                    <motion.div key="done" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} transition={{ duration: 0.2 }} className="flex flex-col h-full">
                      {renderOrderPlaced()}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Home indicator */}
              <div className="flex justify-center py-1.5" style={{ backgroundColor: s.bg }}>
                <div className="w-28 h-1 rounded-full" style={{ backgroundColor: `${s.fg}20` }} />
              </div>
            </div>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2 px-5 pb-5 pt-2 border-t border-border/40">
          <Button variant="outline" size="sm" className="flex-1 text-xs h-9" onClick={() => { onOpenChange(false); resetAll(); }}>
            Close
          </Button>
          {onApply && (
            <Button size="sm" className="flex-1 text-xs h-9" onClick={() => { onApply(); onOpenChange(false); resetAll(); }}>
              Apply Theme
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ThemePreviewDialog;
