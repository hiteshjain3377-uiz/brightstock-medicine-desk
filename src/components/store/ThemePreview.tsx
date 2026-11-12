import { SOFTWARE_PRIMARY_COLOR, SOFTWARE_SURFACE_COLOR } from "@/lib/brand";
import { ShoppingCart, Star, Search, Plus } from "lucide-react";

interface ThemePreviewProps {
  theme: string;
  storeName: string;
  swapped?: boolean;
}

const PREVIEW_HEIGHT = 320;

const ThemePreview = ({ theme, storeName, swapped = false }: ThemePreviewProps) => {
  const displayName = storeName || "Your Store";

  if (theme === "comic") {
    const c = swapped
      ? { headerBg: '#f0ae3a', primary: '#812d48', accent: '#358484', yellow: '#f0ae3a', border: '#3a1a24', filterBg: '#FFE4B5', cardBg: '#FFFBF0', bodyBg: '#FFF5E6', fg: '#2a0f16', shadow: '#3a1a24' }
      : { headerBg: '#FFD600', primary: '#FF1744', accent: '#2979FF', yellow: '#FFD600', border: '#000', filterBg: '#FFECB3', cardBg: '#FFF', bodyBg: '#FFF9C4', fg: '#000', shadow: '#000' };

    return (
      <div className="rounded-lg overflow-hidden flex flex-col" style={{ height: PREVIEW_HEIGHT, border: `2px solid ${c.border}` }}>
        <div style={{ backgroundColor: c.headerBg, borderBottom: `4px solid ${c.border}` }} className="px-3 py-2 flex items-center justify-center gap-2 shrink-0">
          <span className="text-lg font-bold uppercase" style={{ fontFamily: "'Bangers', cursive", textShadow: `1px 1px 0px ${c.primary}`, color: c.fg }}>{displayName}</span>
        </div>
        <div style={{ backgroundColor: c.filterBg, borderBottom: `2px solid ${c.border}` }} className="px-3 py-1.5 shrink-0">
          <div className="flex items-center gap-1.5 bg-white rounded-lg px-2 py-1" style={{ border: `2px solid ${c.border}`, boxShadow: `1px 1px 0px ${c.shadow}` }}>
            <Search className="h-3 w-3" style={{ color: `${c.fg}66` }} />
            <span className="text-[10px]" style={{ color: `${c.fg}66`, fontFamily: 'Comic Sans MS, cursive' }}>Search productes...</span>
          </div>
          <div className="flex gap-1.5 mt-1.5 justify-center">
            {["All", "🥬 Veg", "🍖 Non-Veg"].map(f => (
              <span key={f} className="px-2 py-0.5 text-[8px] font-bold uppercase" style={{
                backgroundColor: f === "All" ? c.accent : '#FFF',
                color: f === "All" ? '#FFF' : c.fg,
                border: `1.5px solid ${c.border}`, borderRadius: '12px',
                fontFamily: "'Bangers', cursive",
              }}>{f}</span>
            ))}
          </div>
        </div>
        <div className="p-2 space-y-1.5 flex-1 overflow-hidden" style={{ backgroundColor: c.bodyBg }}>
          {[{ name: "Burger", price: 199, best: true }, { name: "Pasta", price: 249 }].map(item => (
            <div key={item.name} className="p-2 relative" style={{ backgroundColor: c.cardBg, border: `2px solid ${c.border}`, borderRadius: '10px', boxShadow: `2px 2px 0px ${c.shadow}` }}>
              {item.best && <span className="absolute -top-1.5 -right-1.5 text-[7px] font-bold px-1 py-0.5 rounded" style={{ backgroundColor: c.primary, color: '#FFF', border: `1px solid ${c.border}`, fontFamily: "'Bangers', cursive" }}>POW!</span>}
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold truncate" style={{ fontFamily: "'Bangers', cursive", color: c.fg }}>{item.name}</p>
                  <p className="text-[8px] mt-0.5" style={{ fontFamily: 'Comic Sans MS, cursive', color: `${c.fg}80` }}>Tasty & crispy</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[9px] font-bold" style={{ color: c.primary, fontFamily: "'Bangers', cursive" }}>₹{item.price}</span>
                  <span className="text-[7px] font-bold px-1.5 py-0.5 text-white" style={{ backgroundColor: c.primary, border: `1.5px solid ${c.border}`, borderRadius: '6px', fontFamily: "'Bangers', cursive" }}>ADD!</span>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="px-2 pb-2 shrink-0" style={{ backgroundColor: c.bodyBg }}>
          <div className="flex items-center justify-between p-1.5 text-white text-[9px] font-bold" style={{ backgroundColor: c.primary, border: `2px solid ${c.border}`, borderRadius: '10px', boxShadow: `2px 2px 0px ${c.shadow}`, fontFamily: "'Bangers', cursive" }}>
            <div className="flex items-center gap-1"><ShoppingCart className="h-3 w-3" /> 2 ITEMS</div>
            <span>₹448</span>
          </div>
        </div>
      </div>
    );
  }

  if (theme === "minimal") {
    const bg = swapped ? '#111111' : '#FFFFFF';
    const fg = swapped ? '#FFFFFF' : '#111111';
    const fgMuted = swapped ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.35)';
    const border = swapped ? 'rgba(255,255,255,0.1)' : '#e5e7eb';
    const cardBg = swapped ? 'rgba(255,255,255,0.05)' : '#FFFFFF';
    return (
      <div className="rounded-lg overflow-hidden flex flex-col" style={{ height: PREVIEW_HEIGHT, border: `1px solid ${border}`, backgroundColor: bg }}>
        <div className="px-3 py-2 flex items-center justify-center shrink-0" style={{ borderBottom: `1px solid ${border}` }}>
          <span className="text-sm font-bold tracking-[0.2em] uppercase" style={{ color: fg }}>{displayName}</span>
        </div>
        <div className="px-3 py-1.5 shrink-0" style={{ borderBottom: `1px solid ${border}` }}>
          <div className="flex items-center gap-1.5 rounded-full px-2 py-1" style={{ border: `1px solid ${border}` }}>
            <Search className="h-3 w-3" style={{ color: fgMuted }} />
            <span className="text-[10px]" style={{ color: fgMuted }}>Search...</span>
          </div>
          <div className="flex gap-1.5 mt-1.5 justify-center">
            {["All", "Veg", "Non-Veg"].map(f => (
              <span key={f} className="px-2 py-0.5 text-[8px] font-medium tracking-wider uppercase rounded-full" style={{
                backgroundColor: f === "All" ? fg : 'transparent',
                color: f === "All" ? bg : fgMuted,
                border: `1px solid ${border}`,
              }}>{f}</span>
            ))}
          </div>
        </div>
        <div className="p-2 space-y-1.5 flex-1 overflow-hidden">
          {[{ name: "Avocado Toast", price: 320 }, { name: "Matcha Latte", price: 180 }].map(item => (
            <div key={item.name} className="flex items-center justify-between p-2 rounded-lg" style={{ border: `1px solid ${border}`, backgroundColor: cardBg }}>
              <div>
                <p className="text-[10px] font-medium" style={{ color: fg }}>{item.name}</p>
                <p className="text-[9px] mt-0.5" style={{ color: fgMuted }}>A short description here</p>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-medium" style={{ color: fg }}>₹{item.price}</span>
                <span className="w-5 h-5 rounded-full flex items-center justify-center" style={{ border: `1px solid ${border}` }}><Plus className="h-2.5 w-2.5" style={{ color: fg }} /></span>
              </div>
            </div>
          ))}
        </div>
        <div className="px-2 pb-2 shrink-0">
          <div className="flex items-center justify-between p-1.5 rounded-lg text-[9px] font-medium" style={{ backgroundColor: fg, color: bg }}>
            <div className="flex items-center gap-1"><ShoppingCart className="h-3 w-3" /> 2 items</div>
            <span>₹500</span>
          </div>
        </div>
      </div>
    );
  }

  if (theme === "elegant") {
    const bg = swapped ? '#8B7332' : '#FFFDF7';
    const fg = swapped ? '#FFFDF7' : '#8B7332';
    const fgMuted = swapped ? 'rgba(255,253,247,0.45)' : 'rgba(0,0,0,0.35)';
    const accent = '#D4AF37';
    const border = swapped ? 'rgba(255,253,247,0.25)' : 'rgba(212,175,55,0.25)';
    const cardBg = swapped ? 'rgba(255,253,247,0.1)' : '#FFFFFF';
    return (
      <div className={`rounded-lg overflow-hidden flex flex-col ${swapped ? 'elegant-floral-bg-swapped' : 'elegant-floral-bg'}`} style={{ height: PREVIEW_HEIGHT, border: `1px solid ${border}`, backgroundColor: bg }}>
        <div className="px-3 py-2 flex items-center justify-center shrink-0" style={{ borderBottom: `1px solid ${border}` }}>
          <span className="text-sm font-bold tracking-[0.15em] uppercase" style={{ fontFamily: "'Playfair Display', Georgia, serif", color: fg }}>{displayName}</span>
        </div>
        <div className="px-3 py-1.5 shrink-0" style={{ borderBottom: `1px solid ${border}` }}>
          <div className="flex items-center gap-1.5 rounded px-2 py-1" style={{ border: `1px solid ${border}`, backgroundColor: cardBg }}>
            <Search className="h-3 w-3" style={{ color: swapped ? 'rgba(255,253,247,0.5)' : '#B8962E' }} />
            <span className="text-[10px]" style={{ color: fgMuted, fontFamily: "'Cormorant Garamond', serif" }}>Search catalog...</span>
          </div>
        </div>
        <div className="p-2 space-y-1.5 flex-1 overflow-hidden">
          {[{ name: "Truffle Risotto", price: 890, best: true }, { name: "Wagyu Tartare", price: 1200 }].map(item => (
            <div key={item.name} className="p-2 rounded" style={{ backgroundColor: cardBg, border: `1px solid ${border}` }}>
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-1">
                    {item.best && <Star className="h-2 w-2 fill-current" style={{ color: accent }} />}
                    <span className="text-[10px]" style={{ fontFamily: "'Playfair Display', serif", color: fg }}>{item.name}</span>
                  </div>
                  <p className="text-[8px] mt-0.5" style={{ color: fgMuted, fontFamily: "'Cormorant Garamond', serif" }}>Delicate flavors, refined taste</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px]" style={{ fontFamily: "'Playfair Display', serif", color: fg }}>₹{item.price}</span>
                  <span className="w-5 h-5 rounded-full flex items-center justify-center" style={{ border: `1px solid ${accent}` }}><Plus className="h-2.5 w-2.5" style={{ color: accent }} /></span>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="px-2 pb-2 shrink-0">
          <div className="flex items-center justify-between p-1.5 rounded text-[9px] font-medium" style={{ backgroundColor: accent, color: '#FFFFFF', fontFamily: "'Cormorant Garamond', serif", fontWeight: 700, letterSpacing: '0.1em' }}>
            <div className="flex items-center gap-1"><ShoppingCart className="h-3 w-3" /> 2 Items</div>
            <span>₹2,090</span>
          </div>
        </div>
      </div>
    );
  }

  if (theme === "coffee") {
    const bg = swapped ? '#5e2c1e' : '#d9bd9c';
    const fg = swapped ? '#d9bd9c' : '#5e2c1e';
    const fgAlpha = (a: number) => swapped ? `rgba(217,189,156,${a})` : `rgba(94,44,30,${a})`;
    const cardBg = swapped ? 'rgba(217,189,156,0.06)' : '#d4b592';

    return (
      <div className={`rounded-lg overflow-hidden flex flex-col ${swapped ? 'coffee-grain-bg coffee-grain-bg-swapped' : 'coffee-grain-bg'}`} style={{ height: PREVIEW_HEIGHT, border: `1px solid ${fgAlpha(0.22)}`, backgroundColor: bg }}>
        <div className="px-3 py-2 flex flex-col items-center gap-1 shrink-0" style={{ borderBottom: `2px solid ${fgAlpha(0.22)}` }}>
          <span className="text-sm font-bold tracking-wide uppercase" style={{ fontFamily: "'Playfair Display', Georgia, serif", color: fg }}>{displayName}</span>
        </div>

        <div className="px-3 py-1.5 shrink-0" style={{ borderBottom: `1px solid ${fgAlpha(0.12)}` }}>
          <div className="flex items-center gap-1.5 rounded-lg px-2 py-1" style={{ backgroundColor: fgAlpha(0.06), border: `1px solid ${fgAlpha(0.15)}` }}>
            <Search className="h-3 w-3" style={{ color: fgAlpha(0.5) }} />
            <span className="text-[10px]" style={{ color: fgAlpha(0.5), fontFamily: "'Cormorant Garamond', serif" }}>Search catalog...</span>
          </div>

          <div className="flex gap-1.5 mt-1.5 justify-center">
            {["All", "Veg", "Non-Veg"].map(f => (
              <span
                key={f}
                className="px-2 py-0.5 text-[8px] font-semibold tracking-wide uppercase"
                style={{
                  backgroundColor: f === "All" ? fg : 'transparent',
                  color: f === "All" ? bg : fgAlpha(0.85),
                  border: `1px solid ${f === "All" ? fg : fgAlpha(0.4)}`,
                  borderRadius: '4px',
                  fontFamily: "'Cormorant Garamond', serif",
                }}
              >
                {f}
              </span>
            ))}
          </div>
        </div>

        <div className="p-2 space-y-1.5 flex-1 overflow-hidden">
          {[{ name: "Cappuccino", price: 180, best: true }, { name: "Avocado Toast", price: 320 }].map(item => (
            <div key={item.name} className="p-2 rounded-lg" style={{ backgroundColor: cardBg, border: `1px solid ${fgAlpha(0.12)}` }}>
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-1">
                    {item.best && <Star className="h-2 w-2 fill-current" style={{ color: fg }} />}
                    <span className="text-[10px] font-bold" style={{ fontFamily: "'Playfair Display', serif", color: fg }}>{item.name}</span>
                  </div>
                  <p className="text-[8px] mt-0.5" style={{ color: fgAlpha(0.5), fontFamily: "'Cormorant Garamond', serif" }}>Rich and flavorful</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-bold" style={{ fontFamily: "'Playfair Display', serif", color: fg }}>₹{item.price}</span>
                  <span className="w-5 h-5 rounded-md flex items-center justify-center" style={{ backgroundColor: fgAlpha(0.4), color: bg }}><Plus className="h-2.5 w-2.5" /></span>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="px-2 pb-2 shrink-0">
          <div className="flex items-center justify-between p-1.5 rounded-lg text-[9px] font-bold" style={{ backgroundColor: fg, color: bg, fontFamily: "'Cormorant Garamond', serif", letterSpacing: '0.05em' }}>
            <div className="flex items-center gap-1"><ShoppingCart className="h-3 w-3" /> 2 Items</div>
            <span>₹500</span>
          </div>
        </div>
      </div>
    );
  }

  if (theme === "fresh") {
    const bg = swapped ? '#fff6d5' : '#134230';
    const fg = swapped ? '#134230' : '#fff6d5';
    const fgAlpha = (a: number) => swapped ? `rgba(19,66,48,${a})` : `rgba(255,246,213,${a})`;
    return (
      <div className="rounded-lg overflow-hidden flex flex-col" style={{ height: PREVIEW_HEIGHT, border: `1px solid ${fgAlpha(0.3)}`, backgroundColor: bg }}>
        <div className="px-3 py-2 flex items-center justify-center shrink-0" style={{ backgroundColor: bg, borderBottom: `2px solid ${fg}` }}>
          <span className="text-sm font-bold tracking-[0.12em] uppercase" style={{ color: fg }}>{displayName}</span>
        </div>
        <div className="px-3 py-1.5 shrink-0" style={{ backgroundColor: bg, borderBottom: `1px solid ${fgAlpha(0.2)}` }}>
          <div className="flex items-center gap-1.5 rounded-full px-2 py-1" style={{ backgroundColor: fgAlpha(0.1), border: `1px solid ${fgAlpha(0.25)}` }}>
            <Search className="h-3 w-3" style={{ color: fgAlpha(0.5) }} />
            <span className="text-[10px]" style={{ color: fgAlpha(0.5) }}>Search catalog...</span>
          </div>
          <div className="flex gap-1.5 mt-1.5 justify-center">
            {["All", "Veg", "Non-Veg"].map(f => (
              <span key={f} className="px-2 py-0.5 text-[8px] font-medium tracking-wider uppercase rounded-full" style={{
                backgroundColor: f === "All" ? fg : 'transparent',
                color: f === "All" ? bg : fgAlpha(0.5),
                border: f === "All" ? 'none' : `1px solid ${fgAlpha(0.25)}`,
              }}>{f}</span>
            ))}
          </div>
        </div>
        <div className="p-2 space-y-1.5 flex-1 overflow-hidden">
          {[{ name: "Garden Bowl", price: 280 }, { name: "Green Smoothie", price: 180 }].map(item => (
            <div key={item.name} className="flex items-center justify-between p-2 rounded-xl" style={{ backgroundColor: bg, border: `1px solid ${fgAlpha(0.25)}` }}>
              <div>
                <p className="text-[10px] font-medium" style={{ color: fg }}>{item.name}</p>
                <p className="text-[9px] mt-0.5" style={{ color: fgAlpha(0.5) }}>Fresh and healthy</p>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-medium" style={{ color: fg }}>₹{item.price}</span>
                <span className="w-5 h-5 rounded-full flex items-center justify-center" style={{ border: `1px solid ${fgAlpha(0.4)}` }}><Plus className="h-2.5 w-2.5" style={{ color: fg }} /></span>
              </div>
            </div>
          ))}
        </div>
        <div className="px-2 pb-2 shrink-0">
          <div className="flex items-center justify-between p-1.5 rounded-full text-[9px] font-medium" style={{ backgroundColor: fg, color: bg }}>
            <div className="flex items-center gap-1"><ShoppingCart className="h-3 w-3" /> 2 items</div>
            <span>₹460</span>
          </div>
        </div>
      </div>
    );
  }

  if (theme === "cloud") {
    const bg = swapped ? '#E8F4FD' : '#F5F0E8';
    const fg = swapped ? '#4A6B82' : '#5A4E3C';
    const accent = '#7CB9E8';
    const yellow = '#F5D76E';
    const cardBg = '#FFFFFF';
    const border = `${accent}30`;
    return (
      <div className="rounded-lg overflow-hidden flex flex-col" style={{ height: PREVIEW_HEIGHT, border: `1.5px solid ${accent}40`, backgroundColor: bg }}>
        <div className="px-3 py-2 flex items-center justify-center shrink-0" style={{ borderBottom: `1.5px solid ${accent}30` }}>
          <span className="text-sm font-bold tracking-wide" style={{ fontFamily: "'Quicksand', sans-serif", color: fg }}>{displayName}</span>
        </div>
        <div className="px-3 py-1.5 shrink-0" style={{ borderBottom: `1px solid ${accent}20` }}>
          <div className="flex items-center gap-1.5 rounded-full px-2 py-1" style={{ backgroundColor: '#FFFFFF', border: `1px solid ${accent}30`, boxShadow: `0 1px 4px ${accent}10` }}>
            <Search className="h-3 w-3" style={{ color: `${fg}50` }} />
            <span className="text-[10px]" style={{ color: `${fg}50`, fontFamily: "'Quicksand', sans-serif" }}>Search...</span>
          </div>
          <div className="flex gap-1.5 mt-1.5 justify-center">
            {["All", "Veg", "Non-Veg"].map(f => (
              <span key={f} className="px-2 py-0.5 text-[8px] font-semibold rounded-full" style={{
                backgroundColor: f === "All" ? accent : '#FFFFFF',
                color: f === "All" ? '#FFFFFF' : fg,
                border: `1px solid ${f === "All" ? accent : `${accent}40`}`,
                fontFamily: "'Quicksand', sans-serif",
              }}>{f}</span>
            ))}
          </div>
        </div>
        <div className="p-2 space-y-1.5 flex-1 overflow-hidden">
          {[{ name: "Cloud Latte", price: 220, best: true }, { name: "Sunny Toast", price: 180 }].map(item => (
            <div key={item.name} className="p-2 rounded-xl" style={{ backgroundColor: cardBg, border: `1px solid ${accent}25`, boxShadow: `0 2px 8px ${accent}10` }}>
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-1">
                    {item.best && <span className="text-[7px] font-bold px-1 py-0.5 rounded" style={{ backgroundColor: `${yellow}80`, color: fg }}>☁️</span>}
                    <span className="text-[10px] font-bold" style={{ fontFamily: "'Quicksand', sans-serif", color: fg }}>{item.name}</span>
                  </div>
                  <p className="text-[8px] mt-0.5" style={{ color: `${fg}60`, fontFamily: "'Quicksand', sans-serif" }}>Light and dreamy</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-bold" style={{ color: accent }}>₹{item.price}</span>
                  <span className="w-5 h-5 rounded-full flex items-center justify-center" style={{ backgroundColor: `${accent}20` }}><Plus className="h-2.5 w-2.5" style={{ color: accent }} /></span>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="px-2 pb-2 shrink-0">
          <div className="flex items-center justify-between p-1.5 rounded-xl text-[9px] font-bold" style={{ backgroundColor: accent, color: '#FFFFFF', fontFamily: "'Quicksand', sans-serif", boxShadow: `0 2px 10px ${accent}40` }}>
            <div className="flex items-center gap-1"><ShoppingCart className="h-3 w-3" /> 2 items</div>
            <span>₹400</span>
          </div>
        </div>
      </div>
    );
  }

  // Default theme
  const defBg = swapped ? '#FFFFFF' : '#001635';
  const defFg = swapped ? '#001635' : '#FFFFFF';
  const defFgMuted = swapped ? 'rgba(0,22,53,0.35)' : 'rgba(255,255,255,0.3)';
  const defCardBg = swapped ? 'rgba(0,22,53,0.05)' : 'rgba(255,255,255,0.05)';
  const defBorder = swapped ? 'rgba(0,22,53,0.15)' : 'rgba(255,255,255,0.1)';
  const accent = SOFTWARE_PRIMARY_COLOR;

  return (
    <div className="rounded-lg overflow-hidden flex flex-col" style={{ height: PREVIEW_HEIGHT, border: `1px solid ${defBorder}`, backgroundColor: defBg }}>
      <div className="px-3 py-2 flex items-center justify-center shrink-0" style={{ backgroundColor: defBg, borderBottom: `1px solid ${defBorder}` }}>
        <span className="text-sm font-bold" style={{ color: accent }}>{displayName}</span>
      </div>
      <div className="px-3 py-1.5 shrink-0" style={{ backgroundColor: defBg, borderBottom: `1px solid ${defBorder}` }}>
        <div className="flex items-center gap-1.5 rounded-lg px-2 py-1" style={{ backgroundColor: defCardBg, border: `1px solid ${defBorder}` }}>
          <Search className="h-3 w-3" style={{ color: defFgMuted }} />
          <span className="text-[10px]" style={{ color: defFgMuted }}>Search...</span>
        </div>
      </div>
      <div className="p-2 space-y-1.5 flex-1 overflow-hidden" style={{ backgroundColor: defBg }}>
        {[{ name: "Classic Burger", price: 199 }, { name: "Margherita", price: 249 }].map(item => (
          <div key={item.name} className="flex items-center justify-between p-2 rounded-lg" style={{ backgroundColor: defCardBg, border: `1px solid ${defBorder}` }}>
            <div>
              <p className="text-[10px] font-medium" style={{ color: swapped ? 'rgba(0,22,53,0.9)' : 'rgba(255,255,255,0.9)' }}>{item.name}</p>
              <p className="text-[8px] mt-0.5" style={{ color: defFgMuted }}>A short description</p>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[9px] font-semibold" style={{ color: accent }}>₹{item.price}</span>
              <span className="w-4 h-4 rounded-full flex items-center justify-center" style={{ backgroundColor: accent }}><Plus className="h-2.5 w-2.5" style={{ color: '#FFFFFF' }} /></span>
            </div>
          </div>
        ))}
      </div>
      <div className="px-2 pb-2 shrink-0" style={{ backgroundColor: defBg }}>
        <div className="flex items-center justify-between p-1.5 rounded-lg text-[9px] font-medium" style={{ backgroundColor: accent, color: '#FFFFFF' }}>
          <div className="flex items-center gap-1"><ShoppingCart className="h-3 w-3" /> 2 items</div>
          <span>₹448</span>
        </div>
      </div>
    </div>
  );
};

export default ThemePreview;
