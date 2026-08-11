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

interface FreshCatalogHeaderProps {
  store: Store;
  swapped?: boolean;
}

const FreshCatalogHeader = ({ store, swapped = false }: FreshCatalogHeaderProps) => {
  const bg = swapped ? '#fff6d5' : '#134230';
  const fg = swapped ? '#134230' : '#fff6d5';
  const borderColor = swapped ? '#134230' : '#fff6d5';

  return (
    <div style={{ backgroundColor: bg, borderBottom: `2px solid ${borderColor}` }}>
      <div className="px-4 md:px-8 lg:px-12 py-5 md:py-7">
        <div className="flex items-center justify-center">
          <div className="text-center">
            <h1 className="text-xl md:text-2xl lg:text-3xl font-bold tracking-[0.12em] uppercase" style={{ color: fg }}>
              {store.name}
            </h1>
            {store.tagline && (
              <p className="text-[10px] md:text-xs mt-0.5 tracking-widest uppercase" style={{ color: fg, opacity: 0.7 }}>
                {store.tagline}
              </p>
            )}
          </div>
        </div>
        {store.google_location_url && (
          <div className="flex justify-center mt-2">
            <a
              href={store.google_location_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[10px] md:text-xs transition-colors tracking-wide"
              style={{ color: fg, opacity: 0.8 }}
            >
              <MapPin className="h-3 w-3" />
              <span>Location</span>
            </a>
          </div>
        )}
      </div>
    </div>
  );
};

export default FreshCatalogHeader;
