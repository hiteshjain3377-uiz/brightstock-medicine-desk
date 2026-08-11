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

interface CloudCatalogHeaderProps {
  store: Store;
  swapped?: boolean;
}

const CloudCatalogHeader = ({ store, swapped = false }: CloudCatalogHeaderProps) => {
  const bg = swapped ? '#E8F4FD' : '#F5F0E8';
  const fg = swapped ? '#4A6B82' : '#5A4E3C';
  const accent = '#7CB9E8';

  return (
    <div style={{ backgroundColor: bg, borderBottom: `2px solid ${accent}40` }}>
      <div className="px-4 md:px-8 lg:px-12 py-4 md:py-6">
        <div className="flex items-center justify-center">
          <div className="text-center">
            <h1
              className="text-2xl md:text-3xl lg:text-4xl font-bold tracking-wide"
              style={{ fontFamily: "'Quicksand', 'Nunito', sans-serif", color: fg }}
            >
              {store.name}
            </h1>
            {store.tagline && (
              <p className="text-xs md:text-sm mt-1" style={{ color: `${fg}99`, fontFamily: "'Quicksand', sans-serif" }}>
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
              className="inline-flex items-center gap-1 text-xs font-medium transition-opacity hover:opacity-70"
              style={{ color: accent }}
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

export default CloudCatalogHeader;
