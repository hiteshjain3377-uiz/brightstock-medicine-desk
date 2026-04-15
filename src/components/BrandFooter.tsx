import bisionLogo from "@/assets/bisionn-logo.png";

const BrandFooter = () => {
  return (
    <div className="mt-16 md:mt-24">
      <div className="relative bg-[#C62828] pt-16 pb-8 rounded-t-[40px] md:rounded-t-[60px]">
        <div className="relative z-10 px-4">
          <div className="mx-auto mb-5 flex w-fit items-center justify-center rounded-2xl bg-white/10 px-5 py-3 backdrop-blur-sm">
            <img
              src={bisionLogo}
              alt="Bisionn Logo"
              className="h-12 w-auto object-contain md:h-14"
            />
          </div>

          <div className="text-center">
            <p className="text-white/80 text-sm mb-2">© 2025 MENUfy. All rights reserved.</p>
            <a
              href="http://bleuaiofficial.in/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-white hover:text-white/80 transition-colors font-semibold text-sm tracking-wider"
            >
              POWERED BY BLEU
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BrandFooter;
