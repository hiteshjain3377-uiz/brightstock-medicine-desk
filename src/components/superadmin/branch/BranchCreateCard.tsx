import { Loader2, Plus, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface BranchCreateCardProps {
  newBranchName: string;
  newBranchManagerName: string;
  newBranchDescription: string;
  creating: boolean;
  onNameChange: (value: string) => void;
  onManagerNameChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onCreate: () => void;
}

export const BranchCreateCard = ({
  newBranchName,
  newBranchManagerName,
  newBranchDescription,
  creating,
  onNameChange,
  onManagerNameChange,
  onDescriptionChange,
  onCreate,
}: BranchCreateCardProps) => {
  return (
    <Card className="overflow-hidden rounded-[28px] border-border/70 bg-card shadow-card">
      <CardHeader className="relative border-b border-border/60 bg-secondary/25">
        <div className="absolute right-5 top-5 rounded-2xl border border-border/70 bg-background/90 p-2.5 text-primary">
          <Sparkles className="h-4 w-4" />
        </div>
        <CardTitle className="flex items-center gap-2 text-xl">
          <Plus className="h-5 w-5 text-primary" />
          Create branch
        </CardTitle>
        <CardDescription>Launch a new branch workspace and start assigning stores instantly.</CardDescription>
      </CardHeader>

      <CardContent className="space-y-5 p-6">
        <div className="space-y-2">
          <Label htmlFor="branch-name">Branch name</Label>
          <Input
            id="branch-name"
            value={newBranchName}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder="e.g. Morning Branch"
            className="h-12 rounded-2xl"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="branch-manager-name">Branch manager name</Label>
          <Input
            id="branch-manager-name"
            value={newBranchManagerName}
            onChange={(e) => onManagerNameChange(e.target.value)}
            placeholder="e.g. Neel"
            className="h-12 rounded-2xl"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="branch-description">Description</Label>
          <Textarea
            id="branch-description"
            value={newBranchDescription}
            onChange={(e) => onDescriptionChange(e.target.value)}
            className="min-h-[120px] resize-none rounded-2xl"
            placeholder="Add a short note about the branch location, team, or purpose"
          />
        </div>

        <Button onClick={onCreate} disabled={creating} className="h-12 w-full rounded-2xl">
          {creating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
          Create Branch
        </Button>
      </CardContent>
    </Card>
  );
};
