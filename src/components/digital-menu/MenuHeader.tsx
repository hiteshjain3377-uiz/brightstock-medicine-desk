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

interface CatalogHeaderProps {
  store: Store;
  catalogPrimaryColor?: string | null;
  catalogBgColor?: string | null;
}

const CatalogHeader = ({ store, catalogPrimaryColor, catalogBgColor }: CatalogHeaderProps) => {
  return (
    <div
      className="backdrop-blur-sm border-b border-primary-foreground/10"
      style={{ backgroundColor: catalogBgColor ? `${catalogBgColor}ee` : '#001635' }}
    >
      <div className="px-4 md:px-8 lg:px-12 py-4 md:py-6">
        <div className="flex items-center justify-center">
          {/* Center - Store Info */}
          <div className="flex items-center gap-3 md:gap-4">
            <div className="text-center">
              <h1
                className="text-2xl md:text-3xl lg:text-4xl font-extrabold tracking-tight"
                style={{ color: 'hsl(var(--primary))' }}
              >
                {store.name}
              </h1>
              
              {store.tagline && (
                <p className="text-[10px] md:text-xs text-white/60 mt-0.5">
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
              className="inline-flex items-center gap-1 text-[10px] md:text-xs transition-colors hover:opacity-80"
              style={{ color: catalogPrimaryColor || 'hsl(var(--primary))' }}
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

export default CatalogHeader;
