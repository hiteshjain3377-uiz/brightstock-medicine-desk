import { Phone } from "lucide-react";
import { Button } from "@/components/ui/button";

interface FloatingActionsProps {
  contactNumber: string | null;
  theme?: string | null;
}

const getThemeStyles = (theme: string | null | undefined) => {
  switch (theme) {
    case 'elegant':
      return { backgroundColor: '#D4AF37', color: '#FFFFFF', boxShadow: '0 4px 20px rgba(212, 175, 55, 0.3)' };
    case 'coffee':
      return { backgroundColor: '#38220F', color: '#ECE0D1', boxShadow: '0 4px 16px rgba(56, 34, 15, 0.3)' };
    case 'minimal':
      return { backgroundColor: '#111111', color: '#FFFFFF', boxShadow: '0 4px 20px rgba(0, 0, 0, 0.1)' };
    case 'comic':
      return { backgroundColor: '#FF1744', color: '#FFFFFF', border: '3px solid #000', boxShadow: '3px 3px 0px #000' };
    default:
      return {};
  }
};

const FloatingActions = ({ contactNumber, theme }: FloatingActionsProps) => {
  const isCustomTheme = theme && ['elegant', 'coffee', 'minimal', 'comic'].includes(theme);
  const themeStyle = getThemeStyles(theme);

  return (
    <>
      {contactNumber && (
        <div className="fixed bottom-8 right-4 z-50">
          <a href={`tel:${contactNumber}`}>
            <Button
              size="icon"
              className={`h-14 w-14 rounded-full ${isCustomTheme ? '' : 'bg-primary hover:bg-primary/90 text-primary-foreground shadow-glow'}`}
              style={isCustomTheme ? themeStyle : {}}
            >
              <Phone className="h-5 w-5" />
            </Button>
          </a>
        </div>
      )}
    </>
  );
};

export default FloatingActions;
