import bisionnLogo from "@/assets/bisionn-footer-logo-new.png.asset.json";
import onionLogoAsset from "@/assets/onion-logo.png.asset.json";
import { Link } from "react-router-dom";

const BrandFooter = () => {
  return (
    <footer className="relative z-10 bg-primary py-6 px-4">
      <div className="w-full px-4 md:px-8 flex flex-col sm:flex-row items-center sm:justify-between gap-6 sm:gap-4 md:gap-8">
        
        {/* Left Section - Copyright and Policy Links */}
        <div className="flex flex-col items-center sm:items-start text-center sm:text-left">
          <p className="mb-1 text-white/80 text-[10px] sm:text-[11px] md:text-sm">
            © 2025 MEDIco Local.
          </p>
          <div className="flex items-center gap-x-2 text-[10px] sm:text-[11px] md:text-sm whitespace-nowrap">
            <span className="text-white/40">•</span>
            <Link to="/privacy" className="text-white/85 hover:text-white transition-colors">Privacy</Link>
            <span className="text-white/40">•</span>
            <Link to="/terms" className="text-white/85 hover:text-white transition-colors">Terms</Link>
            <span className="text-white/40">•</span>
            <Link to="/refund" className="text-white/85 hover:text-white transition-colors">Cancellation & Refund</Link>
          </div>
        </div>

        {/* Center Section - Bisionn Logo and Powered By */}
        <div className="flex flex-col items-center order-first sm:order-none">
          <img
            src={bisionnLogo.url}
            alt="Bisionn logo"
            className="h-7 w-auto object-contain sm:h-10 md:h-12 mb-1.5"
          />
          <span className="text-[8px] sm:text-[9px] md:text-[11px] font-black uppercase tracking-[0.2em] text-white">
            POWERED BY BISIONN
          </span>
        </div>

        {/* Right Section - Designed and Developed */}
        <div className="flex flex-col items-center">
          <span className="text-[8px] sm:text-[9px] font-bold uppercase tracking-[0.25em] text-white">
            DESIGNED AND DEVELOPED
          </span>
          <div className="flex flex-col items-center">
            <img 
              src={onionLogoAsset.url} 
              alt="Onion Logo" 
              className="h-6 sm:h-7 md:h-10 w-auto opacity-100 transition-opacity my-1" 
            />
            <span className="text-[8px] sm:text-[9px] md:text-[10px] font-normal uppercase tracking-widest text-primary-foreground/40">
              BY BLEU CAPITAL
            </span>
          </div>
        </div>
        
      </div>
    </footer>
  );
};

export default BrandFooter;
