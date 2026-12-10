const platforms = [
  { id: "android", name: "Android", src: "/subida-e997295e.png" },
  { id: "windows", name: "Windows", src: "/subida-ed5b870b.png" },
];

const PlatformSupportSection = () => {
  return (
    <section id="platforms" className="relative z-10 w-full px-4 py-10 sm:px-6 md:px-8 md:py-14 lg:px-12">
      <div className="mx-auto w-full max-w-6xl min-w-0 overflow-hidden rounded-3xl border border-primary/15 bg-gradient-to-br from-primary/10 via-background to-primary/5 px-6 py-10 shadow-sm sm:px-8 md:px-12 md:py-14">
        <div className="mx-auto flex min-w-0 max-w-2xl flex-col items-center text-center">
          <span className="mb-4 inline-flex items-center rounded-full border border-border bg-secondary px-4 py-1.5 text-[11px] font-bold uppercase tracking-widest text-muted-foreground shadow-sm">
            Available platforms
          </span>
          <h2 className="mb-3 text-3xl font-extrabold leading-tight text-foreground md:text-4xl">
            Runs on Android and Windows
          </h2>
          <p className="max-w-md text-sm text-muted-foreground md:text-base">
            Install MEDIco Local on your Android phone or your Windows computer and run your pharmacy from
            either one, even when the internet is down.
          </p>

          <div className="mt-8 flex w-full flex-wrap items-center justify-center gap-4">
            {platforms.map(({ id, name, src }) => (
              <img
                key={id}
                src={src}
                alt={`Available on ${name}`}
                loading="lazy"
                className="h-12 w-auto max-w-full object-contain sm:h-14"
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default PlatformSupportSection;
