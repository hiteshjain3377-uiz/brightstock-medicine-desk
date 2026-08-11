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

interface ComicCatalogHeaderProps {
  store: Store;
  swapped?: boolean;
}

const ComicCatalogHeader = ({ store, swapped = false }: ComicCatalogHeaderProps) => {
  const c = swapped
    ? { headerBg: '#f0ae3a', primary: '#812d48', accent: '#358484', border: '#3a1a24' }
    : { headerBg: '#FFD600', primary: '#FF1744', accent: '#2979FF', border: '#000' };

  return (
    <div
      style={{
        backgroundColor: c.headerBg,
        borderBottom: `4px solid ${c.border}`,
      }}
    >
      <div className="px-4 md:px-8 lg:px-12 py-4 md:py-6">
        <div className="flex items-center justify-center">
          <div className="flex items-center gap-3 md:gap-4">
            <div className="text-center">
              <h1
                className="text-3xl md:text-4xl lg:text-5xl font-bold uppercase"
                style={{
                  fontFamily: "'Bangers', cursive",
                  letterSpacing: '2px',
                  textShadow: `2px 2px 0px ${c.primary}`,
                  color: swapped ? '#2a0f16' : '#000',
                }}
              >
                {store.name}
              </h1>

              {store.tagline && (
                <p
                  className="text-xs md:text-sm mt-0.5 font-bold"
                  style={{ fontFamily: 'Comic Sans MS, cursive, sans-serif', color: swapped ? 'rgba(42,15,22,0.7)' : 'rgba(0,0,0,0.7)' }}
                >
                  {store.tagline}
                </p>
              )}
            </div>
          </div>
        </div>

        {store.google_location_url && (
          <div className="flex justify-center mt-1.5">
            <a
              href={store.google_location_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-bold transition-colors hover:opacity-80"
              style={{
                color: c.primary,
                fontFamily: "'Bangers', cursive",
                letterSpacing: '1px',
              }}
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

export default ComicCatalogHeader;
