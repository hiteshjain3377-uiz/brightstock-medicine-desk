import { useState } from "react";
import { motion } from "framer-motion";
import {
  Send,
  CheckCircle,
  IndianRupee,
  Users,
  ShieldCheck,
  Wifi,
  Battery,
  Signal,
} from "lucide-react";
import menufyLogo from "@/assets/menufy-icon.png";

const WhatsAppBillShowcase = () => {
  const [isSending, setIsSending] = useState(false);
  const [hasSent, setHasSent] = useState(false);

  const handleShare = () => {
    if (isSending || hasSent) return;
    setIsSending(true);
    setTimeout(() => {
      setIsSending(false);
      setHasSent(true);
    }, 1500);
  };

  const isMobile = typeof window !== "undefined" && window.innerWidth < 768;

  return (
    <section className="bg-white text-slate-900 selection:bg-emerald-100 flex flex-col items-center justify-center p-4 md:p-6 overflow-hidden">
      <div className="relative w-full max-w-7xl mx-auto flex flex-col items-center justify-center min-h-[700px] md:min-h-[800px]">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="relative w-full flex flex-col items-center justify-center"
          style={{ perspective: "1200px" }}
        >
          {/* Background Glow */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] md:w-[600px] h-[300px] md:h-[600px] bg-emerald-400/10 rounded-full opacity-60 blur-[80px] md:blur-[120px]" />

          {/* Floating Bill Card */}
          <motion.div
            className="absolute left-1/2 md:left-1/4 -translate-x-1/2 md:-translate-x-0 top-10 md:top-auto z-0 w-64 md:w-72 bg-white/80 backdrop-blur-xl rounded-2xl shadow-[0_32px_64px_-12px_rgba(0,0,0,0.14)] border border-white/40 overflow-hidden"
            animate={{
              x: isSending ? (isMobile ? 0 : 180) : 0,
              y: isSending ? (isMobile ? 200 : 220) : 0,
              scale: isSending ? 0.1 : 1,
              opacity: isSending || hasSent ? 0 : 1,
              rotate: isSending ? 15 : 0,
            }}
            transition={{ duration: 1.2, ease: [0.23, 1, 0.32, 1] }}
          >
            <div className="p-5 md:p-6">
              <div className="flex justify-between items-start mb-6">
                <div className="w-10 h-10 md:w-12 md:h-12 bg-emerald-50 rounded-xl flex items-center justify-center shadow-inner">
                  <IndianRupee className="w-5 h-5 md:w-6 md:h-6 text-emerald-600" />
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-slate-400 font-mono tracking-wider mb-1 uppercase font-bold">
                    Statement #8211
                  </div>
                  <div className="text-xl font-bold font-mono tracking-tighter text-slate-800">
                    ₹1240
                  </div>
                </div>
              </div>

              <div className="space-y-2 mb-6">
                <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full w-2/3 bg-emerald-200" />
                </div>
                <div className="h-1.5 w-3/4 bg-slate-100 rounded-full" />
                <div className="h-1.5 w-5/6 bg-slate-100 rounded-full" />
              </div>
              <div className="bg-emerald-50/50 p-3 md:p-4 rounded-xl border border-emerald-100/50 flex items-center gap-3">
                <div className="w-8 h-8 md:w-10 md:h-10 bg-white rounded-full shadow-sm flex items-center justify-center">
                  <Users className="w-4 h-4 md:w-5 md:h-5 text-emerald-600" />
                </div>
                <div>
                  <div className="text-[10px] md:text-xs font-bold text-emerald-900">
                    Premium Circle
                  </div>
                  <div className="text-[8px] md:text-[10px] text-emerald-600/60 font-mono">
                    ID: PRIME_IND_01
                  </div>
                </div>
              </div>
            </div>
            <div className="bg-slate-800 p-3 md:p-4 flex items-center justify-between">
              <div className="flex gap-1">
                <div className="w-8 md:w-12 h-1 bg-emerald-400/40 rounded-full" />
                <div className="w-4 h-1 bg-slate-700 rounded-full" />
              </div>
              <ShieldCheck className="w-3 h-3 md:w-4 md:h-4 text-emerald-400/30" />
            </div>
          </motion.div>

          {/* iPhone Mockup - clipped to show only top 70% */}
          <div className="relative z-10 w-[260px] md:w-[280px] h-[365px] md:h-[378px] overflow-hidden">
            <motion.div
              className="relative w-[260px] md:w-[280px] h-[520px] md:h-[540px] bg-gradient-to-br from-[#1c1c1e] via-[#2c2c2e] to-[#1c1c1e] rounded-[45px] md:rounded-[55px] p-[6px] md:p-[8px] shadow-[0_40px_80px_-15px_rgba(0,0,0,0.3),inset_0_0_2px_rgba(255,255,255,0.2)] border border-white/5"
            >
            <div className="absolute -left-[3px] top-[90px] w-1 h-8 bg-slate-800 rounded-l-md" />
            <div className="absolute -left-[3px] top-[140px] w-1 h-12 bg-slate-800 rounded-l-md" />
            <div className="absolute -right-[3px] top-[130px] w-1 h-16 bg-slate-800 rounded-r-md" />

            <div className="w-full h-full bg-black rounded-[40px] md:rounded-[48px] overflow-hidden relative shadow-[inset_0_0_20px_rgba(0,0,0,0.8)] border border-white/10">
              <div className="absolute top-2 left-1/2 -translate-x-1/2 w-20 h-6 bg-black rounded-full z-50 flex items-center justify-center">
                <div className="w-2 h-2 bg-slate-800/50 rounded-full blur-[1px]" />
              </div>

              <div className="absolute top-0 left-0 right-0 h-10 flex items-center justify-between px-6 z-40 text-white">
                <span className="text-[10px] font-bold">10:42</span>
                <div className="flex items-center gap-1.5 opacity-80">
                  <Signal className="w-3 h-3" />
                  <Wifi className="w-3 h-3" />
                  <Battery className="w-3 h-3" />
                </div>
              </div>

              <div className="absolute inset-0 flex flex-col bg-[#0b141a]">
                <div className="bg-[#128c7e] pt-10 pb-3 px-4 text-white flex items-center gap-3 shadow-md z-30">
                  <div className="w-9 h-9 bg-white rounded-full flex items-center justify-center overflow-hidden border border-white/20">
                    <img src={menufyLogo} alt="MENUfy" className="w-full h-full object-cover" />
                  </div>
                  <div>
                    <div className="font-bold text-xs tracking-tight">MENUfy</div>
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
                      className="max-w-[85%] bg-[#005c4b] text-white p-2 shadow-xl rounded-xl rounded-tr-none self-end relative border border-white/10"
                    >
                      <div className="bg-[#128c7e]/30 p-2.5 rounded-lg mb-2">
                        <div className="flex items-center gap-2 mb-2">
                          <div className="w-6 h-6 bg-white/10 rounded flex items-center justify-center">
                            <IndianRupee className="w-3 h-3 text-emerald-100" />
                          </div>
                          <div className="text-[8px] font-black uppercase tracking-tighter opacity-70">
                            Statement Apr
                          </div>
                        </div>
                        <div className="text-slate-100 mb-2 font-medium bg-white/10 p-2 rounded-md border border-white/5 text-[9px]">
                          Statement balance for Apr
                          <div className="text-base font-black text-white mt-0.5 tracking-tight">
                            ₹1240
                          </div>
                        </div>
                        <button className="w-full py-1.5 bg-emerald-500/80 rounded text-white font-bold transition-all text-[8px] uppercase tracking-widest">
                          View Details
                        </button>
                      </div>
                      <div className="text-[7px] text-emerald-200/50 text-right flex items-center justify-end gap-1">
                        10:43 AM <CheckCircle className="w-2.5 h-2.5 text-emerald-400 fill-emerald-400" />
                      </div>
                    </motion.div>
                  )}
                </div>
              </div>
            </div>
            </motion.div>
          </div>
        </motion.div>

        <div className="absolute bottom-0 left-0 right-0 h-48 md:h-64 bg-gradient-to-t from-white via-white/60 to-transparent z-40 pointer-events-none" />

        <div className="absolute bottom-6 md:bottom-10 left-1/2 -translate-x-1/2 z-[60] w-full max-w-[90%] md:max-w-sm px-4">
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleShare}
            disabled={isSending || hasSent}
            className={`w-full py-3 md:py-4 rounded-xl md:rounded-2xl font-bold flex items-center justify-center gap-3 transition-all cursor-pointer shadow-xl border border-emerald-500/10 ${
              isSending
                ? "bg-slate-100 text-slate-400"
                : hasSent
                ? "bg-emerald-600 text-white shadow-emerald-100"
                : "bg-emerald-600 text-white shadow-emerald-200"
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

      <p className="mt-8 text-slate-400 text-[10px] md:text-sm text-center px-4">
        Securely powered by <span className="font-bold text-slate-600">MENUfy</span>. Available on all devices.
      </p>
    </section>
  );
};

export default WhatsAppBillShowcase;
