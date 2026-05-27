import React, { useState, useRef } from "react";
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform } from "motion/react";
import { Play } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import walletCoinLogo from "@/assets/wallet-coin-logo.png";
import walletBrandLogo from "@/assets/wallet-brand-logo.png";

interface CoinProps {
  delay: number;
  x: number;
  y: number;
  rotate: number;
  scale: number;
}

const Coin = ({ delay, x, y, rotate, scale }: CoinProps) => (
  <motion.div
    initial={{ y: 0, x: 0, rotate: 0, opacity: 0, scale: 0.5 }}
    animate={{ y, x, rotate, opacity: 1, scale }}
    exit={{ y: 40, x: 0, opacity: 0, scale: 0.2 }}
    transition={{ type: "spring", stiffness: 70, damping: 10, delay }}
    className="absolute left-1/2 -translate-x-1/2 top-4 w-20 h-20 sm:w-24 sm:h-24 rounded-full border-2 border-amber-300/40 flex items-center justify-center shadow-2xl pointer-events-none z-10 bg-gradient-to-br from-amber-200 via-yellow-400 to-amber-600"
  >
    <div className="w-3/4 h-3/4 rounded-full border border-white/30 flex items-center justify-center shadow-inner relative overflow-hidden bg-amber-400/20">
      <div className="w-1/2 h-1/2 flex items-center justify-center">
        <img src={walletCoinLogo} alt="" className="w-full h-full object-contain drop-shadow-xl" />
      </div>
      <div
        className="absolute inset-0 opacity-20 pointer-events-none"
        style={{
          backgroundImage: `radial-gradient(circle at 1px 1px, #78350f 1px, transparent 0)`,
          backgroundSize: "4px 4px",
        }}
      />
    </div>
    <motion.div
      animate={{ x: [-30, 80], opacity: [0, 1, 0] }}
      transition={{ duration: 2, repeat: Infinity, delay: delay + 0.2, ease: "easeInOut" }}
      className="absolute inset-0 rounded-full bg-gradient-to-r from-transparent via-white/50 to-transparent -skew-x-12 pointer-events-none"
    />
    <motion.div
      animate={{ opacity: [0.1, 0.4, 0.1], scale: [0.95, 1.05, 0.95] }}
      transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
      className="absolute inset-[-10%] rounded-full bg-amber-400/20 blur-xl -z-20"
    />
    <motion.div
      initial={{ opacity: 0, scale: 0.5 }}
      animate={{ opacity: [0.3, 0.6, 0.3], scale: [1, 1.3, 1] }}
      transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
      className="absolute inset-[-20%] rounded-full bg-amber-500/30 blur-2xl -z-10"
    />
    <div className="absolute inset-[1px] rounded-full border border-white/20 pointer-events-none" />
    <div className="absolute inset-[3px] rounded-full border border-black/10 pointer-events-none" />
  </motion.div>
);

interface InteractiveWalletProps {
  compact?: boolean;
}

export const InteractiveWallet = ({ compact = false }: InteractiveWalletProps) => {
  const [isHovered, setIsHovered] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const x = useMotionValue(0.5);
  const y = useMotionValue(0.5);
  const rotateXSpring = useSpring(useTransform(y, [0, 1], [15, -15]), { stiffness: 100, damping: 20 });
  const rotateYSpring = useSpring(useTransform(x, [0, 1], [-15, 15]), { stiffness: 100, damping: 20 });

  const handleMouseMove = (event: React.MouseEvent) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    x.set((event.clientX - rect.left) / rect.width);
    y.set((event.clientY - rect.top) / rect.height);
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    x.set(0.5);
    y.set(0.5);
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      className={
        compact
          ? "relative flex items-end justify-center w-full pt-12 sm:pt-16 lg:pt-20 pb-4 sm:pb-6 lg:pb-8 scale-[0.5] sm:scale-[0.58] lg:scale-[0.62] origin-bottom"
          : "relative flex items-end justify-center w-full pt-8 sm:pt-56 lg:pt-72 pb-4 sm:pb-8 lg:pb-12 scale-[0.7] sm:scale-100 lg:scale-[1.4] origin-bottom"
      }
      style={{ perspective: "1200px" }}
    >
      <motion.div
        className="relative group cursor-pointer"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={handleMouseLeave}
        animate={{
          rotate: isHovered ? -5 : -10,
          scale: isHovered ? [1, 1.08, 1.05] : 1,
          y: isHovered ? [0, -8, 0] : 0,
        }}
        style={{ rotateX: rotateXSpring, rotateY: rotateYSpring, transformStyle: "preserve-3d" }}
        transition={{
          type: "spring",
          stiffness: 200,
          damping: 12,
          scale: { duration: 0.4 },
          y: { duration: 0.4 },
        }}
      >
        <AnimatePresence>
          {isHovered && (
            <>
              <Coin delay={0} x={-100} y={-140} rotate={-15} scale={1.1} />
              <Coin delay={0.08} x={-30} y={-240} rotate={10} scale={1.4} />
              <Coin delay={0.15} x={80} y={-180} rotate={25} scale={1.2} />
              <Coin delay={0.22} x={160} y={-80} rotate={45} scale={1} />
              <Coin delay={0.28} x={0} y={-60} rotate={-5} scale={0.9} />
            </>
          )}
        </AnimatePresence>

        <div className={compact ? "relative w-64 h-48" : "relative w-72 h-56 sm:w-80 sm:h-60"}>
          <div className="absolute inset-0 bg-zinc-800 rounded-lg shadow-inner" />

          <motion.div
            animate={{ rotateX: isHovered ? -20 : 0, y: isHovered ? 12 : 0 }}
            transition={{ type: "spring", stiffness: 150, damping: 20 }}
            className="absolute inset-0 z-20 rounded-lg shadow-[20px_40px_80px_rgba(0,0,0,0.4)] flex flex-col overflow-hidden"
            style={{
              backgroundColor: "#18181b",
              backgroundImage: `radial-gradient(circle at 50% 50%, rgba(255,255,255,0.05) 0%, transparent 100%)`,
            }}
          >
            <div
              className="absolute inset-0 opacity-80 pointer-events-none mix-blend-overlay"
              style={{
                backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='grain'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23grain)'/%3E%3C/svg%3E")`,
              }}
            />
            <div
              className="absolute inset-0 opacity-[0.04] pointer-events-none mix-blend-overlay"
              style={{
                backgroundImage: `url("data:image/svg+xml,%3Csvg width='40' height='40' viewBox='0 0 40 40' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M20 20.5V18l2.5-1.25L25 18v2.5l-2.5 1.25L20 20.5zM0 20.5V18l2.5-1.25L5 18v2.5l-2.5 1.25L0 20.5zM40 20.5V18l2.5-1.25L45 18v2.5l-2.5 1.25L40 20.5zM10 10.5V8l2.5-1.25L15 8v2.5l-2.5 1.25L10 10.5zM30 10.5V8l2.5-1.25L35 8v2.5l-2.5 1.25L30 10.5zM10 30.5V28l2.5-1.25L15 28v2.5l-2.5 1.25L10 30.5zM30 30.5V28l2.5-1.25L35 28v2.5l-2.5 1.25L30 30.5z' fill='%23ffffff' fill-opacity='1' fill-rule='evenodd'/%3E%3C/svg%3E")`,
                backgroundSize: "20px 20px",
              }}
            />
            <motion.div
              animate={{ x: isHovered ? [-200, 600] : -200, opacity: isHovered ? [0, 0.2, 0] : 0 }}
              transition={{ duration: 3, repeat: Infinity, repeatDelay: 1.5, ease: "easeInOut" }}
              className="absolute inset-0 w-2/3 h-full bg-gradient-to-r from-transparent via-white/10 to-transparent -skew-x-12 pointer-events-none z-10"
            />

            <div className="absolute inset-2 border-2 border-dashed border-red-500/80 rounded-md pointer-events-none" />

            <div className="absolute bottom-4 left-8 w-24 h-24 pointer-events-none drop-shadow-lg">
              <img src={walletBrandLogo} alt="" className="w-full h-full object-contain" />
            </div>

            <div className="absolute right-0 top-1/2 -translate-y-1/2 flex items-center z-30">
              <div className="w-24 h-16 bg-zinc-800 border-y border-l border-zinc-700/50 shadow-xl rounded-l-lg relative flex items-center justify-end pr-4">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-zinc-400 via-zinc-100 to-zinc-500 border border-zinc-300 shadow-[inset_0_2px_4px_rgba(0,0,0,0.5),0_4px_10px_rgba(0,0,0,0.3)] flex items-center justify-center">
                  <div className="w-1.5 h-1.5 rounded-full bg-zinc-900/20" />
                </div>
                <div className="absolute inset-1 border-2 border-dashed border-red-500/70 rounded-l-md pointer-events-none" />
              </div>
            </div>

            <div className="w-full h-1/2 border-b border-zinc-800/50 bg-gradient-to-b from-zinc-800/20 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-br from-white/5 via-transparent to-black/20 pointer-events-none" />
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
};

const VirtualWalletShowcase = () => {
  const [showVideo, setShowVideo] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  const openVideo = () => setShowVideo(true);

  useEffect(() => {
    if (!showVideo || !videoRef.current) return;

    videoRef.current.currentTime = 0;
    const playPromise = videoRef.current.play();
    playPromise?.catch(() => {
      videoRef.current?.setAttribute("controls", "true");
    });
  }, [showVideo]);

  return (
    <section className="py-12 md:py-20 bg-background">
      <div className="mx-auto px-4 md:px-8 lg:px-12 max-w-7xl">
        <div className="text-center mb-10 md:mb-14">
          <span className="inline-flex items-center rounded-full border border-destructive/30 bg-destructive/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-widest text-destructive shadow-sm mb-4">
            Virtual Wallet
          </span>
          <h2 className="text-3xl md:text-5xl font-extrabold mb-3 text-foreground leading-tight">
            A Digital Wallet Your Customers Recharge Once & Spend On Every Visit
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto text-sm md:text-base">
            Let customers prepay and pay from a digital wallet balance on every visit. Your counter can recharge a customer's wallet from POS and deduct from the balance on future purchases — and each customer gets their own shareable wallet link.
          </p>
          <button
            type="button"
            onPointerDown={openVideo}
            onClick={openVideo}
            className="relative z-30 mt-5 inline-flex pointer-events-auto items-center gap-2 rounded-full border border-destructive/30 bg-destructive/10 hover:bg-destructive/20 transition-colors px-4 py-2 text-xs font-bold uppercase tracking-widest text-destructive"
          >
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-destructive text-white">
              <Play className="w-3 h-3 fill-white" />
            </span>
            Watch Demo
          </button>
        </div>

        {showVideo && typeof document !== "undefined" && createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background/95 p-4 backdrop-blur-sm">
            <div className="relative w-full max-w-4xl">
              <button
                type="button"
                onClick={() => setShowVideo(false)}
                className="absolute -right-2 -top-12 inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-lg transition-colors hover:bg-muted"
                aria-label="Close virtual wallet demo video"
              >
                <X className="h-5 w-5" />
              </button>
              <video
                ref={videoRef}
                src="/videos/virtual-wallet.mp4?v=4"
                controls
                autoPlay
                playsInline
                muted
                preload="auto"
                className="aspect-video w-full rounded-lg bg-black shadow-2xl"
              />
            </div>
          </div>,
          document.body,
        )}

        <div className="overflow-x-clip">
          <InteractiveWallet />
        </div>
      </div>
    </section>
  );
};

export default VirtualWalletShowcase;
