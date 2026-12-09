import { Smartphone, Monitor, Check, WifiOff } from "lucide-react";

const platforms = [
  {
    id: "android",
    name: "Android",
    detail: "Installable app for phones and tablets",
    icon: Smartphone,
    points: ["Bill right from the counter", "Works offline"],
  },
  {
    id: "windows",
    name: "Windows",
    detail: "Desktop app for your shop computer",
    icon: Monitor,
    points: ["Full-screen billing and reports", "Data stays on your PC"],
  },
];

const PlatformSupportSection = () => {
  return (
    <section id="platforms" className="relative z-10 w-full px-4 py-10 sm:px-6 md:px-8 md:py-14 lg:px-12">
      <div className="mx-auto w-full max-w-6xl min-w-0 overflow-hidden rounded-3xl border border-primary/15 bg-gradient-to-br from-primary/10 via-background to-primary/5 shadow-sm">
        <div className="grid min-w-0 grid-cols-1 items-center gap-8 p-6 sm:p-8 md:p-12 lg:grid-cols-2 lg:gap-12">
          <div className="min-w-0 text-center lg:text-left">
            <span className="mb-4 inline-flex items-center rounded-full border border-border bg-secondary px-4 py-1.5 text-[11px] font-bold uppercase tracking-widest text-muted-foreground shadow-sm">
              Available platforms
            </span>
            <h2 className="mb-3 text-3xl font-extrabold leading-tight text-foreground md:text-4xl">
              Runs on Android and Windows
            </h2>
            <p className="mx-auto max-w-md text-sm text-muted-foreground md:text-base lg:mx-0">
              Install MEDIco on your Android phone or your Windows computer and run your pharmacy from
              either one, even when the internet is down.
            </p>
            <div className="mt-6 inline-flex items-center gap-2 text-xs text-muted-foreground">
              <WifiOff className="size-4 shrink-0 text-primary" />
              <span>Offline-ready on both platforms</span>
            </div>
          </div>

          <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
            {platforms.map(({ id, name, detail, icon: Icon, points }) => (
              <div
                key={id}
                className="flex min-w-0 flex-col rounded-2xl border border-border bg-card p-5 shadow-sm transition-shadow duration-200 hover:shadow-md"
              >
                <span className="flex size-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                  <Icon className="size-6" />
                </span>
                <h3 className="mt-4 text-lg font-semibold text-foreground">{name}</h3>
                <p className="mt-1 text-xs text-muted-foreground break-words">{detail}</p>
                <ul className="mt-4 space-y-2">
                  {points.map((point) => (
                    <li key={point} className="flex items-start gap-2 text-xs text-foreground">
                      <Check className="mt-0.5 size-3.5 shrink-0 text-primary" />
                      <span className="min-w-0 break-words">{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default PlatformSupportSection;
