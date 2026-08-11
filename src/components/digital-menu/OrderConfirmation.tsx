import { useState } from "react";
import { Check, Star, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import StampCardAnimation from "./StampCardAnimation";

interface OrderConfirmationProps {
  open: boolean;
  onClose: () => void;
  googleReviewUrl: string | null;
  whatsappBillEnabled?: boolean;
  customerPhone?: string;
  customerName?: string;
  storeId?: string;
  storeName?: string;
  storeSlug?: string;
  orderNumber?: string;
  orderTotal?: number;
  catalogTheme?: string;
  catalogColorsSwapped?: boolean;
  catalogPrimaryColor?: string | null;
}

type Player = "🍕" | "🍔" | null;
type Board = Player[];

const OrderConfirmation = ({
  open,
  onClose,
  googleReviewUrl,
  customerPhone,
  customerName,
  storeId,
  storeName,
  orderNumber,
  orderTotal,
  catalogTheme,
  catalogColorsSwapped,
  catalogPrimaryColor,
}: OrderConfirmationProps) => {
  const [showGame, setShowGame] = useState(false);
  const [board, setBoard] = useState<Board>(Array(9).fill(null));
  const [isXNext, setIsXNext] = useState(true);
  const [winner, setWinner] = useState<Player | "draw" | null>(null);

  const calculateWinner = (squares: Board): Player | null => {
    const lines = [
      [0, 1, 2], [3, 4, 5], [6, 7, 8],
      [0, 3, 6], [1, 4, 7], [2, 5, 8],
      [0, 4, 8], [2, 4, 6]
    ];
    for (const [a, b, c] of lines) {
      if (squares[a] && squares[a] === squares[b] && squares[a] === squares[c]) {
        return squares[a];
      }
    }
    return null;
  };

  const handleClick = (index: number) => {
    if (board[index] || winner) return;
    
    const newBoard = [...board];
    newBoard[index] = isXNext ? "🍕" : "🍔";
    setBoard(newBoard);
    
    const gameWinner = calculateWinner(newBoard);
    if (gameWinner) {
      setWinner(gameWinner);
    } else if (newBoard.every(cell => cell !== null)) {
      setWinner("draw");
    } else {
      setIsXNext(!isXNext);
    }
  };

  const resetGame = () => {
    setBoard(Array(9).fill(null));
    setIsXNext(true);
    setWinner(null);
  };

  const handleClose = () => {
    setShowGame(false);
    resetGame();
    onClose();
  };

  // Theme-aware dialog styling
  const isComic = catalogTheme === "comic";
  const isMinimal = catalogTheme === "minimal";
  const isElegant = catalogTheme === "elegant";
  const isCoffee = catalogTheme === "coffee";
  const isFresh = catalogTheme === "fresh";
  const isCloud = catalogTheme === "cloud";
  const isSwapped = !!catalogColorsSwapped;

  const dialogStyle: React.CSSProperties = isComic
    ? {
        backgroundColor: isSwapped ? "#FFFBF0" : "#FFFDE7",
        border: "3px solid #000",
        borderRadius: "16px",
        boxShadow: "6px 6px 0px #000",
        color: "#000",
      }
    : isMinimal
    ? {
        backgroundColor: isSwapped ? "#111111" : "#FFFFFF",
        border: `1px solid ${isSwapped ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)"}`,
        color: isSwapped ? "#FFFFFF" : "#111111",
      }
    : isElegant
    ? {
        backgroundColor: isSwapped ? "#8B7332" : "#FFFDF7",
        border: `1px solid ${isSwapped ? "rgba(255,253,247,0.3)" : "rgba(212, 175, 55, 0.3)"}`,
        color: isSwapped ? "#FFFDF7" : "#5C4A1F",
      }
    : isCoffee
    ? {
        backgroundColor: isSwapped ? "#5e2c1e" : "#ddc4a6",
        border: `1px solid ${isSwapped ? "rgba(217,189,156,0.3)" : "rgba(112, 52, 36, 0.3)"}`,
        color: isSwapped ? "#d9bd9c" : "#703424",
      }
    : isFresh
    ? {
        backgroundColor: isSwapped ? "#fff6d5" : "#134230",
        border: `1px solid ${isSwapped ? "rgba(19,66,48,0.2)" : "rgba(255,246,213,0.2)"}`,
        color: isSwapped ? "#134230" : "#fff6d5",
      }
    : isCloud
    ? {
        backgroundColor: isSwapped ? "#E8F4FD" : "#F5F0E8",
        border: "1px solid rgba(124,185,232,0.2)",
        color: "#5A4E3C",
      }
    : {
        backgroundColor: isSwapped ? "#FFFFFF" : "#001635",
        border: `1px solid ${isSwapped ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.1)"}`,
        color: isSwapped ? "#001635" : "#FFFFFF",
      };

  const titleFont = isComic
    ? "'Bangers', cursive"
    : isElegant || isCoffee
    ? "'Playfair Display', Georgia, serif"
    : isCloud
    ? "'Quicksand', sans-serif"
    : "'Inter', sans-serif";

  const showStampCard = !!storeId && !!customerPhone;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent
        className="!fixed !inset-0 !left-0 !top-0 !translate-x-0 !translate-y-0 !w-screen !h-[100dvh] !max-w-none !rounded-none !border-0 !p-0 overflow-hidden flex flex-col gap-0"
        style={dialogStyle}
      >
        <DialogHeader className="sr-only">
          <DialogTitle>Order Confirmation</DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
          <div className="mx-auto w-full max-w-md">
        {!showGame ? (
          <div className="flex flex-col items-center gap-4 py-4">
            {/* Green tick animation */}
            <div className="relative">
              <div className="w-20 h-20 rounded-full bg-green-500/20 flex items-center justify-center animate-scale-in">
                <div className="w-14 h-14 rounded-full bg-green-500/40 flex items-center justify-center">
                  <div className="w-10 h-10 rounded-full bg-green-500 flex items-center justify-center shadow-lg">
                    <Check className="h-6 w-6 text-white animate-fade-in" />
                  </div>
                </div>
              </div>
              <div className="absolute inset-0 w-20 h-20 rounded-full border-2 border-green-500 animate-ping opacity-30" />
            </div>

            {/* Success message */}
            <div className="text-center space-y-1">
              <h3
                className="text-lg font-semibold"
                style={{ fontFamily: titleFont, color: dialogStyle.color }}
              >
                Order Placed! 🎉
              </h3>
              <p className="text-sm opacity-70" style={{ color: dialogStyle.color }}>
                Your order will be prepared shortly
              </p>
            </div>

            {/* Stamp Card Animation */}
            {showStampCard && (
              <StampCardAnimation
                storeId={storeId}
                storeName={storeName}
                customerName={customerName}
                customerPhone={customerPhone}
                orderNumber={orderNumber}
                orderTotal={orderTotal}
                theme={catalogTheme}
                swapped={isSwapped}
                catalogPrimaryColor={catalogPrimaryColor}
              />
            )}

            {/* Google rating request */}
            {googleReviewUrl && (
              <div
                className="w-full rounded-xl p-3 space-y-2"
                style={{
                  backgroundColor: "rgba(245, 158, 11, 0.08)",
                  border: "1px solid rgba(245, 158, 11, 0.3)",
                }}
              >
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-amber-500/15">
                    <Star className="h-4 w-4 text-amber-500 fill-amber-500" />
                  </div>
                  <div>
                    <p
                      className="text-sm font-medium"
                      style={{ color: dialogStyle.color }}
                    >
                      Enjoyed your experience?
                    </p>
                    <p className="text-xs opacity-70" style={{ color: dialogStyle.color }}>
                      Please rate us on Google! ⭐
                    </p>
                  </div>
                </div>
                <a href={googleReviewUrl} target="_blank" rel="noopener noreferrer" className="block">
                  <Button className="w-full h-9 bg-amber-500 hover:bg-amber-600 text-white rounded-xl gap-2 text-sm font-medium shadow-md">
                    <Star className="h-4 w-4" />
                    Rate Us on Google
                  </Button>
                </a>
              </div>
            )}

            {/* Game option */}
            <div
              className="w-full rounded-xl p-3 space-y-2"
              style={{
                backgroundColor: "rgba(0,0,0,0.04)",
                border: `1px solid ${dialogStyle.border}`,
              }}
            >
              <div className="flex items-center gap-2">
                <div
                  className="p-1.5 rounded-lg"
                  style={{ backgroundColor: "rgba(0,0,0,0.06)" }}
                >
                  <span className="text-lg">🎮</span>
                </div>
                <div>
                  <p className="text-sm font-medium" style={{ color: dialogStyle.color }}>
                    While you wait...
                  </p>
                  <p className="text-xs opacity-70" style={{ color: dialogStyle.color }}>
                    Play a quick game!
                  </p>
                </div>
              </div>
              <Button
                onClick={() => setShowGame(true)}
                variant="outline"
                className="w-full h-9 rounded-xl gap-2 text-sm font-medium"
              >
                <span className="text-lg">🍕</span>
                Play Pizza vs Burger
                <span className="text-lg">🍔</span>
              </Button>
            </div>

            <Button
              onClick={handleClose}
              variant="ghost"
              size="sm"
              style={{ color: dialogStyle.color, opacity: 0.7 }}
            >
              Close
            </Button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4 py-4">
            <div className="flex items-center justify-between w-full">
              <Button
                onClick={() => setShowGame(false)}
                variant="ghost"
                size="sm"
                style={{ color: dialogStyle.color, opacity: 0.7 }}
              >
                ← Back
              </Button>
              <span className="text-lg font-semibold" style={{ color: dialogStyle.color }}>
                🍕 vs 🍔
              </span>
              <div className="w-16" />
            </div>

            <div className="text-center">
              {winner === "draw" ? (
                <p className="font-medium opacity-70" style={{ color: dialogStyle.color }}>
                  It's a draw!
                </p>
              ) : winner ? (
                <p className="font-bold text-lg" style={{ color: dialogStyle.color }}>
                  {winner} wins!
                </p>
              ) : (
                <p className="opacity-70" style={{ color: dialogStyle.color }}>
                  Turn: <span className="text-2xl">{isXNext ? "🍕" : "🍔"}</span>
                </p>
              )}
            </div>

            <div
              className="grid grid-cols-3 gap-2 p-3 rounded-xl"
              style={{ backgroundColor: "rgba(0,0,0,0.05)" }}
            >
              {board.map((cell, index) => (
                <button
                  key={index}
                  onClick={() => handleClick(index)}
                  className="w-16 h-16 rounded-lg shadow-sm flex items-center justify-center text-3xl transition-colors"
                  style={{
                    backgroundColor: isSwapped || !isMinimal ? "rgba(255,255,255,0.9)" : "#FFFFFF",
                    border: `1px solid ${dialogStyle.border}`,
                  }}
                  disabled={!!cell || !!winner}
                >
                  {cell}
                </button>
              ))}
            </div>

            <Button onClick={resetGame} variant="outline" size="sm" className="gap-2">
              <RotateCcw className="h-4 w-4" />
              Play Again
            </Button>
          </div>
        )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default OrderConfirmation;
