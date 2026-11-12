import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { readCounterTarget, COUNTER_ICON_URL } from "@/lib/counter-pwa";

/**
 * Launch screen for the installed "MEDIco Cash Counter" app.
 * Immediately forwards to the counter link that was installed on this device.
 */
const CounterAppLauncher = () => {
  const navigate = useNavigate();
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    const target = readCounterTarget();
    if (target) {
      navigate(target.path, { replace: true });
    } else {
      setMissing(true);
    }
  }, [navigate]);

  if (!missing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="max-w-sm w-full">
        <CardContent className="pt-6 text-center space-y-2">
          <img src={COUNTER_ICON_URL} alt="Cash Counter" className="w-14 h-14 mx-auto rounded-xl" />
          <p className="text-lg font-bold">No counter linked yet</p>
          <p className="text-sm text-muted-foreground">
            Open your counter's shared link in the browser once, then reopen this app.
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default CounterAppLauncher;
