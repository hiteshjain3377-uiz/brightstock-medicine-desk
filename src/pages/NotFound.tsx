import { useLocation } from "react-router-dom";
import { useEffect } from "react";
import BrandFooter from "@/components/BrandFooter";
import errorIllustration from "@/assets/404-error-illustration.png.asset.json";
import salezyLogo from "@/assets/salezy-logo.png";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen w-full flex-col bg-white text-foreground">
      <div className="w-full flex justify-center pt-8">
        <a href="/">
          <img src={salezyLogo} alt="SALEzy logo" className="h-10 w-auto object-contain sm:h-12" />
        </a>
      </div>
      <div className="text-center flex-1 flex flex-col items-center justify-center p-4 max-w-4xl w-full mx-auto">
        <div className="mb-8 w-full">
          <img 
            src={errorIllustration.url} 
            alt="Page not found" 
            className="w-full h-auto max-h-[60vh] object-contain mx-auto"
          />
        </div>
        <a 
          href="/" 
          className="inline-flex items-center justify-center rounded-full bg-[#003a77] px-8 py-3 text-sm font-medium text-white transition-colors hover:bg-[#003a77]/90 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          Go to Homepage
        </a>
      </div>
      <div className="w-full">
        <BrandFooter />
      </div>
    </div>
  );
};

export default NotFound;
