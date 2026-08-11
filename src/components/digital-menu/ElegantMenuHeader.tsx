import { MapPin } from "lucide-react";

interface Store {
  id: string;
  name: string;
  slug: string | null;
  contact_number: string | null;
  whatsapp_number: string | null;
  tagline: string | null;
  google_location_url: string | null;
}

interface ElegantCatalogHeaderProps {
  store: Store;
  swapped?: boolean;
}

const ElegantCatalogHeader = ({ store, swapped = false }: ElegantCatalogHeaderProps) => {
  const bg = swapped ? '#8B7332' : '#FFFDF7';
  const bgGrad = swapped ? 'linear-gradient(180deg, #8B7332 0%, #7A6529 100%)' : 'linear-gradient(180deg, #FFFDF7 0%, #FFF9EE 100%)';
  const fg = swapped ? '#FFFDF7' : '#8B7332';
  const fgMuted = swapped ? 'rgba(255,253,247,0.5)' : 'rgba(0, 0, 0, 0.4)';
  const accent = '#D4AF37';
  const borderColor = swapped ? 'rgba(255,253,247,0.3)' : 'rgba(212, 175, 55, 0.3)';

  return (
    <div style={{ background: bgGrad, borderBottom: `1px solid ${borderColor}` }}>
      <div className="px-4 md:px-8 lg:px-12 py-6 md:py-8">
        <div className="flex flex-col items-center gap-3">
          <div className="text-center">
            <h1
              className="text-2xl md:text-3xl lg:text-4xl font-bold tracking-[0.12em] uppercase"
              style={{ fontFamily: "'Playfair Display', Georgia, serif", color: fg, textShadow: swapped ? '0 1px 4px rgba(0,0,0,0.2)' : '0 1px 4px rgba(212, 175, 55, 0.1)' }}
            >
              {store.name}
            </h1>
            {store.tagline && (
              <p className="text-xs md:text-sm mt-1.5 tracking-[0.2em] uppercase" style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", color: fgMuted }}>
                {store.tagline}
              </p>
            )}
            <div className="flex items-center justify-center gap-3 mt-3">
              <div className="w-12 h-px" style={{ backgroundColor: accent }} />
              <div className="w-1.5 h-1.5 rotate-45" style={{ backgroundColor: accent }} />
              <div className="w-12 h-px" style={{ backgroundColor: accent }} />
            </div>
          </div>
        </div>
        {store.google_location_url && (
          <div className="flex justify-center mt-3">
            <a
              href={store.google_location_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[11px] tracking-[0.15em] uppercase transition-opacity hover:opacity-80"
              style={{ color: fg, fontFamily: "'Cormorant Garamond', Georgia, serif" }}
            >
              <MapPin className="h-3 w-3" />
              <span>View Location</span>
            </a>
          </div>
        )}
      </div>
    </div>
  );
};

export default ElegantCatalogHeader;
