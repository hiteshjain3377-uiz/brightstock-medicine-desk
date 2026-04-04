import { useLocation } from "react-router-dom";
import { useEffect } from "react";
import BrandFooter from "@/components/BrandFooter";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background">
      <div className="text-center flex-1 flex flex-col items-center justify-center">
        <h1 className="text-4xl font-bold text-primary mb-2">MENUfy</h1>
        <h2 className="mb-4 text-6xl font-bold text-foreground">404</h2>
        <p className="mb-4 text-xl text-muted-foreground">Oops! Page not found</p>
        <a href="/" className="text-primary underline hover:text-primary/90">
          Return to Home
        </a>
      </div>
      <BrandFooter />
    </div>
  );
};

export default NotFound;
