import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Sparkles, ShoppingBag, Bell } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ShopComingSoonModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const ShopComingSoonModal = ({ open, onOpenChange }: ShopComingSoonModalProps) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md bg-[#0d0d0d] border border-white/10 text-foreground p-6 rounded-2xl">
        <DialogHeader className="text-center flex flex-col items-center">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mb-4 text-primary">
            <ShoppingBag size={32} />
          </div>
          <DialogTitle className="text-2xl font-display font-bold text-foreground">
            Otown Merch Store
          </DialogTitle>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/30 text-primary text-xs font-semibold tracking-wider uppercase mt-2">
            <Sparkles size={12} /> Coming Soon
          </div>
          <DialogDescription className="text-muted-foreground text-sm mt-3 leading-relaxed">
            Official Otown Party oversized tees, hoodies, rave shades, fans, and bandanas are currently in production for the upcoming edition.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 p-4 rounded-xl bg-card/60 border border-white/5 space-y-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-2 text-foreground font-medium">
            <Bell size={14} className="text-primary" /> Stay Locked In
          </div>
          <p>
            You will be able to preorder your festival gear online and pick it up at the venue booth or get doorstep delivery!
          </p>
        </div>

        <Button
          onClick={() => onOpenChange(false)}
          className="w-full mt-2 bg-primary text-primary-foreground font-semibold hover:brightness-110"
        >
          Got It, Can't Wait! 🔥
        </Button>
      </DialogContent>
    </Dialog>
  );
};
