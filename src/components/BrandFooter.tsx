import bisionLogo from "@/assets/bisionn-logo.png";
import { Link } from "react-router-dom";

const BrandFooter = () => {
  return (
    <div className="mt-16 md:mt-24">
      <div className="relative bg-[#C62828] pt-16 pb-8 rounded-t-[40px] md:rounded-t-[60px]">
        <div className="relative z-10 text-center px-4">
          <img
            src={bisionLogo}
            alt="Bisionn Logo"
            className="mx-auto mb-4 h-10 w-auto object-contain md:h-12"
          />
          <p className="text-white/80 text-sm mb-2">© 2025 MENUfy. All rights reserved.</p>
          <a
            href="http://bleuaiofficial.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-white hover:text-white/80 transition-colors font-semibold text-sm tracking-wider"
          >
            POWERED BY BLEU
          </a>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm">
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
        </div>
      </div>
    </div>
  );
};

export default BrandFooter;
