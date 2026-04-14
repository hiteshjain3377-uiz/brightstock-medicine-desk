import { useState } from "react";
import { Check, Star, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCurrency } from "@/contexts/CurrencyContext";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface OrderConfirmationProps {
  open: boolean;
  onClose: () => void;
  googleReviewUrl: string | null;
  whatsappBillEnabled?: boolean;
  customerPhone?: string;
  customerName?: string;
  storeName?: string;
  storeSlug?: string;
  orderNumber?: string;
  orderTotal?: number;
}

type Player = "🍕" | "🍔" | null;
type Board = Player[];

const OrderConfirmation = ({ open, onClose, googleReviewUrl, whatsappBillEnabled, customerPhone, customerName, storeName, storeSlug, orderNumber, orderTotal }: OrderConfirmationProps) => {
  const { formatPrice, currencySymbol } = useCurrency();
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

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-sm border-border">
        <DialogHeader className="sr-only">
          <DialogTitle>Order Confirmation</DialogTitle>
        </DialogHeader>
        
        {!showGame ? (
          <div className="flex flex-col items-center gap-4 py-6">
            {/* Green tick animation */}
            <div className="relative">
              <div className="w-20 h-20 rounded-full bg-green-500/20 flex items-center justify-center animate-scale-in">
                <div className="w-14 h-14 rounded-full bg-green-500/40 flex items-center justify-center">
                  <div className="w-10 h-10 rounded-full bg-green-500 flex items-center justify-center shadow-lg">
                    <Check className="h-6 w-6 text-white animate-fade-in" />
                  </div>
                </div>
              </div>
              {/* Pulse ring animation */}
              <div className="absolute inset-0 w-20 h-20 rounded-full border-2 border-green-500 animate-ping opacity-30" />
            </div>

            {/* Success message */}
            <div className="text-center space-y-1">
              <h3 className="text-lg font-semibold text-foreground">Order Placed! 🎉</h3>
              <p className="text-sm text-muted-foreground">Your order will be prepared shortly</p>
            </div>

            {/* Google rating request */}
            {googleReviewUrl && (
              <div className="w-full bg-card border border-border rounded-xl p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-amber-500/10">
                    <Star className="h-4 w-4 text-amber-500 fill-amber-500" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">Enjoyed your experience?</p>
                    <p className="text-xs text-muted-foreground">Please rate us on Google! ⭐</p>
                  </div>
                </div>
                <a href={googleReviewUrl} target="_blank" rel="noopener noreferrer" className="block">
                  <Button className="w-full h-10 bg-amber-500 hover:bg-amber-600 text-white rounded-xl gap-2 text-sm font-medium shadow-md">
                    <Star className="h-4 w-4" />
                    Rate Us on Google
                  </Button>
                </a>
              </div>
            )}


            {/* Game option */}
            <div className="w-full bg-card border border-border rounded-xl p-4 space-y-3">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-primary/10">
                  <span className="text-lg">🎮</span>
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">While you wait...</p>
                  <p className="text-xs text-muted-foreground">Play a quick game!</p>
                </div>
              </div>
              <Button
                onClick={() => setShowGame(true)}
                variant="outline"
                className="w-full h-10 rounded-xl gap-2 text-sm font-medium border-border"
              >
                <span className="text-lg">🍕</span>
                Play Pizza vs Burger
                <span className="text-lg">🍔</span>
              </Button>
            </div>

            {/* Close button */}
            <Button
              onClick={handleClose}
              variant="ghost"
              size="sm"
              className="text-muted-foreground hover:text-foreground"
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
                className="text-muted-foreground hover:text-foreground"
              >
                ← Back
              </Button>
              <span className="text-lg font-semibold text-foreground">🍕 vs 🍔</span>
              <div className="w-16" /> {/* Spacer for centering */}
            </div>
            
            {/* Game Status */}
            <div className="text-center">
              {winner === "draw" ? (
                <p className="text-muted-foreground font-medium">It's a draw!</p>
              ) : winner ? (
                <p className="text-foreground font-bold text-lg">{winner} wins!</p>
              ) : (
                <p className="text-muted-foreground">
                  Turn: <span className="text-2xl">{isXNext ? "🍕" : "🍔"}</span>
                </p>
              )}
            </div>

            {/* Game Board */}
            <div className="grid grid-cols-3 gap-2 bg-muted p-3 rounded-xl">
              {board.map((cell, index) => (
                <button
                  key={index}
                  onClick={() => handleClick(index)}
                  className="w-16 h-16 bg-card rounded-lg shadow-sm flex items-center justify-center text-3xl hover:bg-card/80 transition-colors border border-border"
                  disabled={!!cell || !!winner}
                >
                  {cell}
                </button>
              ))}
            </div>

            {/* Reset Button */}
            <Button
              onClick={resetGame}
              variant="outline"
              size="sm"
              className="gap-2"
            >
              <RotateCcw className="h-4 w-4" />
              Play Again
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default OrderConfirmation;
