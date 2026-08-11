import { useState, useEffect } from "react";
import { MapPin, AlertTriangle, Loader2, RefreshCw, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface CatalogAccessGateProps {
  accessType: string;
  storeLatitude: number | null;
  storeLongitude: number | null;
  accessRadius: number;
  storeName: string;
  catalogOpenTime: string | null;
  catalogCloseTime: string | null;
  children: React.ReactNode;
}

const CatalogAccessGate = ({
  accessType,
  storeLatitude,
  storeLongitude,
  accessRadius,
  storeName,
  catalogOpenTime,
  catalogCloseTime,
  children,
}: CatalogAccessGateProps) => {
  const [accessGranted, setAccessGranted] = useState(false);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorType, setErrorType] = useState<"location" | "hours" | null>(null);
  const [distance, setDistance] = useState<number | null>(null);

  // Check if current time is within operating hours
  const isWithinOperatingHours = (): { withinHours: boolean; message: string | null } => {
    if (!catalogOpenTime || !catalogCloseTime) {
      return { withinHours: true, message: null };
    }

    const now = new Date();
    const currentTime = now.getHours() * 60 + now.getMinutes();
    
    const [openHour, openMin] = catalogOpenTime.split(':').map(Number);
    const [closeHour, closeMin] = catalogCloseTime.split(':').map(Number);
    
    const openMinutes = openHour * 60 + openMin;
    const closeMinutes = closeHour * 60 + closeMin;
    
    // Handle overnight hours (e.g., 22:00 to 02:00)
    let isOpen = false;
    if (closeMinutes > openMinutes) {
      // Normal hours (e.g., 09:00 to 22:00)
      isOpen = currentTime >= openMinutes && currentTime <= closeMinutes;
    } else {
      // Overnight hours (e.g., 22:00 to 02:00)
      isOpen = currentTime >= openMinutes || currentTime <= closeMinutes;
    }
    
    if (!isOpen) {
      const formatTime = (h: number, m: number) => {
        const period = h >= 12 ? 'PM' : 'AM';
        const hour = h % 12 || 12;
        return `${hour}:${m.toString().padStart(2, '0')} ${period}`;
      };
      return { 
        withinHours: false, 
        message: `Catalog is available from ${formatTime(openHour, openMin)} to ${formatTime(closeHour, closeMin)}`
      };
    }
    
    return { withinHours: true, message: null };
  };

  // Calculate distance between two coordinates using Haversine formula
  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const R = 6371; // Earth's radius in km
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * (Math.PI / 180)) *
        Math.cos(lat2 * (Math.PI / 180)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  const checkLocationAccess = () => {
    setChecking(true);
    setError(null);
    setErrorType(null);

    if (!storeLatitude || !storeLongitude) {
      setError("Store location not configured. Please contact the store.");
      setErrorType("location");
      setChecking(false);
      return;
    }

    if (!navigator.geolocation) {
      setError("Geolocation is not supported by your browser");
      setErrorType("location");
      setChecking(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const userLat = position.coords.latitude;
        const userLon = position.coords.longitude;
        const dist = calculateDistance(userLat, userLon, storeLatitude, storeLongitude);
        setDistance(dist);

        if (dist <= accessRadius) {
          setAccessGranted(true);
        } else {
          setError(`You are ${dist.toFixed(1)}km away. Catalog is only accessible within ${accessRadius}km of the store.`);
          setErrorType("location");
        }
        setChecking(false);
      },
      (error) => {
        setErrorType("location");
        switch (error.code) {
          case error.PERMISSION_DENIED:
            setError("Location access denied. Please enable location permissions to view the catalog.");
            break;
          case error.POSITION_UNAVAILABLE:
            setError("Location information is unavailable.");
            break;
          case error.TIMEOUT:
            setError("Location request timed out. Please try again.");
            break;
          default:
            setError("An unknown error occurred while getting your location.");
        }
        setChecking(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  const performAccessChecks = () => {
    // First check operating hours
    const hoursCheck = isWithinOperatingHours();
    if (!hoursCheck.withinHours) {
      setError(hoursCheck.message);
      setErrorType("hours");
      setChecking(false);
      return;
    }

    // Then check access type
    if (accessType === "full_access") {
      setAccessGranted(true);
      setChecking(false);
    } else if (accessType === "location_based") {
      checkLocationAccess();
    } else {
      // Default to full access if unknown type
      setAccessGranted(true);
      setChecking(false);
    }
  };

  useEffect(() => {
    performAccessChecks();
  }, [accessType]);

  const handleRetry = () => {
    performAccessChecks();
  };

  if (accessGranted) {
    return <>{children}</>;
  }

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-sm w-full">
          <CardContent className="pt-6 text-center">
            <Loader2 className="h-10 w-10 text-primary mx-auto mb-4 animate-spin" />
            <p className="text-muted-foreground">
              {accessType === "location_based" && "Checking your location..."}
              {accessType === "full_access" && "Loading catalog..."}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const getIcon = () => {
    switch (errorType) {
      case "hours":
        return <Clock className="h-8 w-8 text-amber-500" />;
      case "location":
      default:
        return <MapPin className="h-8 w-8 text-primary" />;
    }
  };

  const getIconBgColor = () => {
    switch (errorType) {
      case "hours":
        return "bg-amber-500/10";
      case "location":
      default:
        return "bg-primary/10";
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="max-w-sm w-full">
        <CardHeader className="text-center">
          <div className={`w-16 h-16 rounded-full ${getIconBgColor()} flex items-center justify-center mx-auto mb-4`}>
            {getIcon()}
          </div>
          <CardTitle className="text-xl">
            {errorType === "hours" ? "Currently Closed" : "Access Restricted"}
          </CardTitle>
          <CardDescription className="text-base">{storeName}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-start gap-3 p-3 bg-muted rounded-lg">
            <AlertTriangle className="h-5 w-5 text-amber-500 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-muted-foreground">{error}</p>
          </div>

          {errorType === "hours" && (
            <div className="space-y-3">
              <p className="text-sm text-center text-muted-foreground">
                Please come back during operating hours.
              </p>
              <Button onClick={handleRetry} className="w-full" variant="outline">
                <RefreshCw className="h-4 w-4 mr-2" />
                Check Again
              </Button>
            </div>
          )}

          {errorType === "location" && (
            <div className="space-y-3">
              <p className="text-sm text-center text-muted-foreground">
                This catalog is only accessible when you're within {accessRadius}km of the store.
              </p>
              <Button onClick={handleRetry} className="w-full" variant="outline">
                <RefreshCw className="h-4 w-4 mr-2" />
                Retry Location Check
              </Button>
            </div>
          )}

        </CardContent>
      </Card>
    </div>
  );
};

export default CatalogAccessGate;