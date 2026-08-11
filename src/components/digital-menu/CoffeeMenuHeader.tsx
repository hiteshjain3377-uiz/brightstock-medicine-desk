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

interface CoffeeCatalogHeaderProps {
  store: Store;
  swapped?: boolean;
}

const CoffeeCatalogHeader = ({ store, swapped = false }: CoffeeCatalogHeaderProps) => {
  const headerBg = swapped ? '#5e2c1e' : '#d9bd9c';
  const headerFg = swapped ? '#d9bd9c' : '#5e2c1e';
  const borderColor = swapped ? 'rgba(217,189,156,0.22)' : 'rgba(94,44,30,0.16)';

  return (
    <div
      style={{
        borderBottom: `2px solid ${borderColor}`,
      }}
    >
      <div className="px-4 md:px-8 lg:px-12 py-5 md:py-7">
        <div className="flex flex-col items-center gap-2">
          <div className="text-center">
            <h1
              className="text-2xl md:text-3xl lg:text-4xl font-bold tracking-wide uppercase"
              style={{ fontFamily: "'Playfair Display', Georgia, serif", color: headerFg }}
            >
              {store.name}
            </h1>
            {store.tagline && (
              <p className="text-xs md:text-sm mt-1 tracking-widest uppercase" style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", color: headerFg, opacity: 0.7 }}>
                {store.tagline}
              </p>
            )}
            <div className="flex items-center justify-center gap-3 mt-3">
              <div className="w-10 h-px" style={{ backgroundColor: headerFg, opacity: 0.4 }} />
              <span className="text-xs" style={{ color: headerFg, opacity: 0.5 }}>✦</span>
              <div className="w-10 h-px" style={{ backgroundColor: headerFg, opacity: 0.4 }} />
            </div>
          </div>
        </div>
        {store.google_location_url && (
          <div className="flex justify-center mt-3">
            <a
              href={store.google_location_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[11px] tracking-[0.1em] uppercase transition-opacity hover:opacity-70"
              style={{ color: headerFg, fontFamily: "'Cormorant Garamond', Georgia, serif", opacity: 0.82 }}
            >
              <MapPin className="h-3 w-3" />
              <span>Visit Us</span>
            </a>
          </div>
        )}
      </div>
    </div>
  );
};

export default CoffeeCatalogHeader;
