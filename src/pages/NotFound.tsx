import { useLocation } from "react-router-dom";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import BrandFooter from "@/components/BrandFooter";
import errorIllustration from "@/assets/medico/not-found.webp.asset.json";
import { SOFTWARE_LOGO_URL as salezyLogo } from "@/lib/brand";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen w-full flex-col bg-background text-foreground">
      <div className="text-center flex-1 flex flex-col items-center justify-center p-4 max-w-4xl w-full mx-auto">
        <a href="/" className="mb-1">
          <img src={salezyLogo} alt="MEDIco Local logo" className="h-10 w-auto object-contain sm:h-12" />
        </a>
        <div className="mb-4 w-full -mt-2">
          <img 
            src={errorIllustration.url} 
            alt="Page not found" 
            className="w-full h-auto max-h-[60vh] object-contain mx-auto"
          />
        </div>

        <Button asChild size="lg"><a href="/">Go to Homepage</a></Button>
      </div>
      <div className="w-full">
        <BrandFooter />
      </div>
    </div>
  );
};

export default NotFound;
