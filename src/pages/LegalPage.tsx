import BrandFooter from "@/components/BrandFooter";
import { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  title: string;
  effectiveDate: string;
  children: ReactNode;
}

const LegalPage = ({ title, effectiveDate, children }: Props) => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <div className="flex-1 max-w-3xl mx-auto px-6 py-12 md:py-16 w-full">
        <Button 
          variant="ghost" 
          size="sm" 
          onClick={() => navigate(-1)} 
          className="mb-8 hover:bg-muted group transition-colors -ml-3"
        >
          <ArrowLeft className="w-4 h-4 mr-2 group-hover:-translate-x-1 transition-transform" />
          Back
        </Button>
        <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-2">{title}</h1>
        <p className="text-sm text-muted-foreground mb-1">Effective Date: {effectiveDate}</p>
        <p className="text-sm text-muted-foreground mb-8">Bisionn Technology Pvt. Ltd.</p>
        <div className="prose prose-sm md:prose-base max-w-none text-foreground/90 space-y-5
          [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:mt-8 [&_h2]:mb-2 [&_h2]:text-foreground
          [&_h3]:text-base [&_h3]:font-semibold [&_h3]:mt-4 [&_h3]:mb-1 [&_h3]:text-foreground
          [&_p]:leading-relaxed [&_p]:text-muted-foreground
          [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-1 [&_ul]:text-muted-foreground
          [&_a]:text-primary [&_a]:underline">
          {children}
        </div>
      </div>
      <BrandFooter />
    </div>
  );
};

export default LegalPage;
