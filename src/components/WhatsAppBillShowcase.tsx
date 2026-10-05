import { useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
} from "framer-motion";
import confetti from "canvas-confetti";
import {
  MessageCircle,
  Send,
  IndianRupee,
  CheckCircle,
  Users,
  PartyPopper,
  Play,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import salezyDp from "@/assets/salezy-whatsapp-dp.png.asset.json";
const salezyLogo = salezyDp.url;
import { AddonTermsDialog, WHATSAPP_BILL_TERMS } from "@/components/AddonTermsDialog";

const WhatsAppBillShowcase = () => {
  const [isSending, setIsSending] = useState(false);
  const [hasSent, setHasSent] = useState(false);
  const [showVideo, setShowVideo] = useState(false);

  // Mouse tilt effect for the 3D section
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const mouseXSpring = useSpring(x);
  const mouseYSpring = useSpring(y);
  const rotateX = useTransform(mouseYSpring, [-0.5, 0.5], ["8deg", "-8deg"]);
  const rotateY = useTransform(mouseXSpring, [-0.5, 0.5], ["-8deg", "8deg"]);

  const handleMouseMove = (e: React.MouseEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    x.set(mouseX / rect.width - 0.5);
    y.set(mouseY / rect.height - 0.5);
  };

  const handleMouseLeave = () => {
    x.set(0);
    y.set(0);
  };

  const fireRibbons = () => {
    const duration = 4 * 1000;
    const animationEnd = Date.now() + duration;
    const ribbon = confetti.shapeFromPath({ path: "M0 0 L2 0 L2 20 L0 20 Z" });

    const interval: ReturnType<typeof setInterval> = setInterval(() => {
      const timeLeft = animationEnd - Date.now();
      if (timeLeft <= 0) return clearInterval(interval);

      const particleCount = 40;

      confetti({
        particleCount,
        angle: 60,
        spread: 55,
        origin: { x: 0, y: 0.8 },
        colors: ["#22c55e", "#16a34a", "#86efac"],
        shapes: [ribbon],
        scalar: 3,
        drift: 0.2,
        gravity: 0.7,
        ticks: 300,
      });

      confetti({
        particleCount,
        angle: 120,
        spread: 55,
        origin: { x: 1, y: 0.8 },
        colors: ["#22c55e", "#16a34a", "#86efac"],
        shapes: [ribbon],
        scalar: 3,
        drift: -0.2,
        gravity: 0.7,
        ticks: 300,
      });
    }, 400);
  };

  const handleShare = () => {
    if (isSending || hasSent) return;
    setIsSending(true);
    setTimeout(() => {
      setIsSending(false);
      setHasSent(true);
      fireRibbons();
    }, 1500);
  };

  return (
    <section className="bg-white text-slate-900 selection:bg-emerald-100 flex flex-col items-center justify-center p-4 md:p-6 pb-16 md:pb-20">
      {/* Section Header */}
      <div className="w-full max-w-4xl mx-auto text-center pt-8 md:pt-12 px-4">
        <span className="inline-block px-4 py-1.5 rounded-full bg-emerald-50 text-emerald-600 text-xs font-bold tracking-widest uppercase">
          WhatsApp Billing
        </span>
        <h2 className="mt-5 text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight text-slate-900">
          Send Bills Instantly on WhatsApp
        </h2>
        <p className="mt-4 text-base md:text-lg text-slate-500 max-w-2xl mx-auto">
          Skip the paper. Share digital bills with customers in one tap — fast, eco-friendly, and always in their pocket.
        </p>
        <button
          onClick={() => setShowVideo(true)}
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-emerald-50 hover:bg-emerald-100 transition-colors px-4 py-2 text-xs font-bold uppercase tracking-widest text-emerald-600"
        >
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-emerald-600 text-white">
            <Play className="w-3 h-3 fill-white" />
          </span>
          Watch Demo
        </button>
        <AddonTermsDialog title={WHATSAPP_BILL_TERMS.title} sections={WHATSAPP_BILL_TERMS.sections} variant="emerald" />

      </div>

      <Dialog open={showVideo} onOpenChange={setShowVideo}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>WhatsApp Bill Sharing — Demo</DialogTitle>
          </DialogHeader>
          {showVideo && (
            <video
              src="/videos/whatsapp-bill-sharing.mp4"
              controls
              autoPlay
              playsInline
              className="w-full rounded-lg bg-black"
            />
          )}
        </DialogContent>
      </Dialog>

      <div
        className="relative w-full max-w-7xl mx-auto overflow-x-clip overflow-y-visible flex items-center justify-center py-0 pb-10 min-h-[520px] md:min-h-[640px]"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{ perspective: "1500px" }}
      >
        <motion.div
          style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
          className="relative w-full max-w-4xl flex items-center justify-center pointer-events-none"
        >
          {/* Emerald Glow */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] md:w-[600px] h-[300px] md:h-[600px] bg-emerald-400/10 rounded-full opacity-60 blur-[80px] md:blur-[120px]" />

          {/* iPhone "Peek" Mockup - clipped to ~70% */}
          <div className="relative z-10 w-[260px] md:w-[360px] h-[365px] md:h-[490px] overflow-hidden">
            <motion.div
              className="relative w-[260px] md:w-[360px] h-[520px] md:h-[700px] bg-gradient-to-br from-[#1c1c1e] via-[#2c2c2e] to-[#1c1c1e] rounded-[45px] md:rounded-[60px] p-[6px] md:p-[10px] shadow-[0_40px_80px_-15px_rgba(0,0,0,0.3),inset_0_0_2px_rgba(255,255,255,0.2)] border border-white/5"
            >
              {/* Side Buttons */}
              <div className="absolute -left-[3px] top-[90px] w-1 h-8 bg-slate-800 rounded-l-md" />
              <div className="absolute -left-[3px] top-[140px] w-1 h-12 bg-slate-800 rounded-l-md" />
              <div className="absolute -right-[3px] top-[130px] w-1 h-16 bg-slate-800 rounded-r-md" />

              <div className="w-full h-full bg-black rounded-[40px] md:rounded-[48px] overflow-hidden relative">
                {/* Dynamic Island */}
                <div className="absolute top-2.5 left-1/2 -translate-x-1/2 w-[90px] md:w-[100px] h-6 md:h-7 bg-black rounded-full z-50 flex items-center justify-center shadow-lg">
                  <div className="w-1 h-1 bg-emerald-500/20 rounded-full blur-[1px] absolute right-3" />
                </div>

                {/* Reflection */}
                <div className="absolute inset-0 pointer-events-none z-40 bg-gradient-to-tr from-transparent via-white/5 to-transparent rotate-[35deg] -translate-x-1/2 scale-[2.5]" />

                {/* WhatsApp UI */}
                <div className="absolute inset-0 flex flex-col bg-[#0b141a]">
                  <div className="bg-[#128c7e] pt-10 pb-3 px-4 text-white flex items-center gap-3 shadow-md z-30">
                    <div className="w-9 h-9 rounded-full overflow-hidden border border-white/20 shadow-sm">
                      <img
                        src={salezyLogo}
                        alt="SALEzy"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div>
                      <div className="font-bold text-xs tracking-tight">
                        SALEzy
                      </div>
                      <div className="text-[9px] text-emerald-200/70 flex items-center gap-1 font-semibold uppercase tracking-wider">
                        <div className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse" />
                        Online
                      </div>
                    </div>
                  </div>

                  <div className="flex-1 p-4 flex flex-col gap-3 bg-[url('https://user-images.githubusercontent.com/15075759/28719144-86dc0f70-73b1-11e7-911d-60d70fcded21.png')] bg-repeat bg-[length:400px]">
                    <motion.div
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="max-w-[85%] bg-[#202c33] text-white p-2.5 rounded-xl rounded-tl-none shadow-md self-start text-[10px] relative border border-white/5"
                    >
                      Heyy, please see the e-bill
                      <div className="text-[7px] text-emerald-400/60 text-right mt-1 font-bold">
                        10:42 AM
                      </div>
                    </motion.div>
                    {hasSent && (
                      <motion.div
                        initial={{ scale: 0.9, opacity: 0, y: 15 }}
                        animate={{ scale: 1, opacity: 1, y: 0 }}
                        className="max-w-[85%] bg-[#dcf8c6] p-2.5 rounded-xl rounded-tr-none shadow-md self-end text-[10px] border border-black/5 relative"
                      >
                        <div className="font-bold mb-1.5 flex items-center gap-1.5 text-emerald-900 uppercase text-[8px] tracking-widest">
                          <IndianRupee className="w-2.5 h-2.5" />
                          Monthly Statement
                        </div>
                        <div className="text-slate-800 mb-2 font-medium bg-white/40 backdrop-blur-sm p-2 rounded-lg border border-black/5">
                          Statement balance for Apr
                          <div className="text-xl font-black text-slate-900 mt-0.5 tracking-tight">
                            ₹1240
                          </div>
                        </div>
                        <button className="w-full py-2 bg-emerald-600 rounded-lg text-white font-black hover:bg-emerald-700 transition-all text-[8px] shadow-sm uppercase tracking-widest">
                          View Details
                        </button>
                      </motion.div>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>

          {/* Floating Bill Card */}
          <motion.div
            className="absolute -left-6 sm:left-2 md:left-[8%] top-1/2 -translate-y-1/2 z-20 w-40 sm:w-56 md:w-72 bg-white/80 backdrop-blur-xl rounded-2xl shadow-[0_32px_64px_-12px_rgba(0,0,0,0.14)] border border-white/40 overflow-hidden"
            animate={{
              x: isSending ? 180 : 0,
              y: isSending ? 220 : 0,
              scale: isSending ? 0.1 : 1,
              opacity: isSending || hasSent ? 0 : 1,
              rotate: isSending ? 15 : 0,
            }}
            transition={{ duration: 1.2, ease: [0.23, 1, 0.32, 1] }}
          >
            <div className="p-3 sm:p-4 md:p-6">
              <div className="flex justify-between items-start mb-3 md:mb-6">
                <div className="p-1.5 md:p-2.5 bg-emerald-50 rounded-lg md:rounded-xl text-emerald-600 shadow-inner">
                  <IndianRupee className="w-4 h-4 md:w-6 md:h-6" />
                </div>
                <div className="text-right">
                  <div className="text-[8px] md:text-[10px] text-slate-400 font-mono tracking-wider mb-0.5 md:mb-1 uppercase font-bold">
                    Statement #8211
                  </div>
                  <div className="text-sm md:text-xl font-bold font-mono tracking-tighter text-slate-800">
                    ₹1240
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 md:space-y-3 mb-3 md:mb-6">
                <div className="h-1 md:h-1.5 bg-slate-100/80 rounded w-full" />
                <div className="h-1 md:h-1.5 bg-slate-100/80 rounded w-5/6" />
                <div className="h-1 md:h-1.5 bg-slate-100/80 rounded w-2/3" />
              </div>

              <div className="flex items-center gap-2 md:gap-3 p-2 md:p-4 bg-emerald-50/50 rounded-xl md:rounded-2xl border border-emerald-100/50">
                <div className="w-6 h-6 md:w-8 md:h-8 rounded-full bg-white flex items-center justify-center shadow-sm">
                  <Users className="w-3 h-3 md:w-4 md:h-4 text-emerald-600" />
                </div>
                <div className="text-[10px] md:text-xs">
                  <div className="font-bold text-emerald-900 text-[10px] md:text-xs">
                    Premium Circle
                  </div>
                  <div className="text-emerald-700/60 text-[8px] md:text-[9px] font-medium font-mono">
                    ID: PRIME_IND_01
                  </div>
                </div>
              </div>
            </div>
            <div className="bg-slate-900/95 p-2 md:p-4 flex justify-center backdrop-blur-md">
              <div className="w-full h-1 bg-emerald-400/30 rounded-full overflow-hidden">
                <motion.div
                  initial={{ x: "-100%" }}
                  animate={{ x: "0%" }}
                  transition={{ duration: 2, repeat: Infinity }}
                  className="w-1/3 h-full bg-emerald-400"
                />
              </div>
            </div>
          </motion.div>

          {/* WhatsApp Logo Floating */}
          <motion.div
            className="absolute right-2 sm:right-6 md:right-[10%] top-[15%] z-20 flex w-14 h-14 sm:w-16 sm:h-16 md:w-20 md:h-20 bg-white rounded-2xl shadow-xl items-center justify-center p-3 md:p-4 border border-emerald-50"
            style={{ transform: "rotate(-15deg)" }}
          >
            <MessageCircle
              className="w-full h-full text-[#25D366]"
              fill="#25D366"
            />
          </motion.div>
        </motion.div>

        {/* White Fade Overlay at bottom */}
        <div className="absolute bottom-0 left-0 right-0 h-40 md:h-56 bg-gradient-to-t from-white via-white/60 to-transparent z-40 pointer-events-none" />

        {/* Action Button */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 z-[60] w-full max-w-[90%] md:max-w-md px-4 mt-[182px] md:mt-[245px]">
          <div className="absolute inset-x-10 -bottom-4 h-9 rounded-full bg-emerald-400/35 blur-2xl pointer-events-none" />
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleShare}
            disabled={isSending || hasSent}
            className={`w-full py-3 md:py-4 rounded-xl md:rounded-2xl font-bold flex items-center justify-center gap-3 transition-all cursor-pointer relative overflow-hidden shadow-[0_18px_36px_-18px_rgba(5,150,105,0.65)] ${
              isSending
                ? "bg-slate-100 text-slate-400"
                : hasSent
                ? "bg-emerald-600 text-white"
                : "bg-emerald-600 text-white"
            }`}
          >
            {isSending ? (
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
              >
                <div className="w-5 h-5 rounded-full border-2 border-emerald-600/30 border-t-emerald-600" />
              </motion.div>
            ) : hasSent ? (
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="flex items-center gap-2"
              >
                <CheckCircle className="w-6 h-6 text-white" />
                <span>Sent!</span>
              </motion.div>
            ) : (
              <>
                <Send className="w-5 h-5" />
                <span>Send to WhatsApp</span>
              </>
            )}
          </motion.button>
        </div>
      </div>
    </section>
  );
};

export default WhatsAppBillShowcase;
