import bisionnLogo from "@/assets/bisionn-footer-logo-new.png.asset.json";
import { Link } from "react-router-dom";

const BrandFooter = () => {
  return (
    <footer className="relative z-10 bg-primary pt-2 pb-6 text-center text-xs md:text-sm">
      <img
        src={bisionnLogo.url}
        alt="Bisionn logo"
        className="mx-auto mb-1 h-7 w-auto object-contain md:h-8"
      />
      <p className="mb-1 text-white/80">© 2025 MENUfy. All rights reserved.</p>
      <a
        href="http://bleuaiofficial.in/"
        target="_blank"
        rel="noopener noreferrer"
        className="text-white hover:text-white/80 transition-colors font-semibold tracking-wider"
      >
        POWERED BY BLEU
      </a>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
        <Link to="/privacy" className="text-white/85 hover:text-white transition-colors">
          Privacy
        </Link>
        <span className="text-white/40">•</span>
        <Link to="/terms" className="text-white/85 hover:text-white transition-colors">
          Terms
        </Link>
        <span className="text-white/40">•</span>
        <Link to="/refund" className="text-white/85 hover:text-white transition-colors">
          Cancellation & Refund
        </Link>
      </div>
    </footer>
  );
};

export default BrandFooter;
