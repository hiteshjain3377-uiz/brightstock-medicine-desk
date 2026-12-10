import { Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export function ExtractorInfoDialog() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8 text-primary hover:text-primary" aria-label="How to use the Receipt Scrapper">
          <Info className="w-4 h-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>How to use the MEDIco Local Receipt Scrapper</DialogTitle>
          <DialogDescription>Turn a photo into ready-to-upload items using Gemini.</DialogDescription>
        </DialogHeader>
        <ol className="list-decimal pl-5 space-y-2 text-sm">
          <li>Click the MEDIco Local Receipt Scrapper button to open it in Gemini.</li>
          <li>Upload a clear photo of the product list or receipt.</li>
          <li>Download the generated Excel file.</li>
          <li>Upload that file here using the Bulk Upload option.</li>
        </ol>
      </DialogContent>
    </Dialog>
  );
}
