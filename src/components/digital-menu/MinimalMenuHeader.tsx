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

interface MinimalCatalogHeaderProps {
  store: Store;
  swapped?: boolean;
}

const MinimalCatalogHeader = ({ store, swapped = false }: MinimalCatalogHeaderProps) => {
  const bg = swapped ? '#111111' : '#FFFFFF';
  const fg = swapped ? '#FFFFFF' : '#111111';
  const fgMuted = swapped ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.4)';
  const border = swapped ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)';

  return (
    <div style={{ backgroundColor: bg, borderBottom: `1px solid ${border}` }}>
      <div className="px-4 md:px-8 lg:px-12 py-5 md:py-7">
        <div className="flex items-center justify-center">
          <div className="flex items-center gap-3 md:gap-4">
            <div className="text-center">
              <h1 className="text-xl md:text-2xl lg:text-3xl font-bold tracking-[0.15em] uppercase" style={{ color: fg }}>
                {store.name}
              </h1>
              {store.tagline && (
                <p className="text-[10px] md:text-xs mt-0.5 tracking-widest uppercase" style={{ color: fgMuted }}>
                  {store.tagline}
                </p>
              )}
            </div>
          </div>
        </div>

        {store.google_location_url && (
          <div className="flex justify-center mt-2">
            <a
              href={store.google_location_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[10px] md:text-xs transition-colors tracking-wide"
              style={{ color: fgMuted }}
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

export default MinimalCatalogHeader;
