import { useEffect, useRef, useState } from "react";
import {
  Phone,
  Truck,
  Wrench,
  Construction,
  ShieldCheck,
  Clock,
  MapPin,
  Star,
  ArrowRight,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Navigation,
  Globe,
} from "lucide-react";
import heroImg from "@/assets/hero-980.webp";
import heroSmallImg from "@/assets/hero-640.webp";
import flatbedImg from "@/assets/o_5.webp";
import heavyWreckerImg from "@/assets/o_7.webp";
import rotatorImg from "@/assets/o_4.webp";
import craneRiggingImg from "@/assets/o_6.webp";
import recoveryImg from "@/assets/o_3.webp";
import riggingImg from "@/assets/o_8.webp";
import logoImg from "@/assets/logo.webp";
import globeLogoImg from "@/assets/globe-logo.webp";
import { CONTENT, PHONE, type Content } from "@/lib/content";
import { MAP_URL } from "@/lib/home-head";
import type { Review, ReviewsData } from "@/lib/reviews";
import { SITE_NAME } from "@/lib/site";

const PHONE_HREF = "tel:+19567243549";
const ADDRESS = "8370 Mines Rd, Laredo, TX 78045";
const DIRECTIONS_URL =
  "https://www.google.com/maps/dir/?api=1&destination=8370+Mines+Rd%2C+Laredo%2C+TX+78045";

/** Icons for content.services.items, in the same order. */
const SERVICE_ICONS = [
  AlertTriangle,
  Truck,
  Truck,
  Wrench,
  Construction,
  ShieldCheck,
  Wrench,
  AlertTriangle,
];
/** Photos for content.fleet.items, in the same order. */
const FLEET_IMAGES = [
  heavyWreckerImg,
  rotatorImg,
  flatbedImg,
  craneRiggingImg,
  recoveryImg,
  riggingImg,
];
const TRUST_ICONS = [ShieldCheck, Clock, Truck, CheckCircle2];

export function HomePage({ content: c, reviews }: { content: Content; reviews: ReviewsData }) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#main"
        className="sr-only z-[60] bg-primary px-4 py-3 font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        {c.skipLink}
      </a>
      <TopBar c={c} />
      <Nav c={c} />
      <main id="main" tabIndex={-1} className="outline-none">
        <Hero c={c} />
        <TrustBar c={c} />
        <Services c={c} />
        <WhyChoose c={c} />
        <Fleet c={c} />
        <ServiceArea c={c} />
        <Reviews c={c} data={reviews} />
        <EmergencyCTA c={c} />
        <About c={c} />
        <Contact c={c} />
      </main>
      <Footer c={c} />
      <MobileCallBar c={c} />
    </div>
  );
}

type SectionProps = { c: Content };

function Logo({ className = "h-10 w-auto" }: { className?: string }) {
  return <img src={logoImg} alt={SITE_NAME} width={480} height={109} className={className} />;
}

function GlobeLogo({
  alt,
  className = "mx-auto w-full max-w-xs",
  loading,
}: {
  alt: string;
  className?: string;
  loading?: "lazy" | "eager";
}) {
  return (
    <img
      src={globeLogoImg}
      alt={alt}
      width={400}
      height={573}
      loading={loading}
      className={className}
    />
  );
}

/** Link to the same page in the other language. */
function LanguageSwitch({
  c,
  className,
  compact = false,
}: SectionProps & { className: string; compact?: boolean }) {
  const other = CONTENT[c.switcher.hrefLang as keyof typeof CONTENT];
  return (
    <a href={other.path} hrefLang={other.lang} lang={other.lang} className={className}>
      <Globe className="size-4" aria-hidden="true" />
      {compact ? (
        <>
          {c.switcher.short}
          <span className="sr-only"> {c.switcher.full}</span>
        </>
      ) : (
        c.switcher.full
      )}
    </a>
  );
}

function TopBar({ c }: SectionProps) {
  return (
    <div
      role="region"
      aria-label={c.topBar.region}
      className="hidden bg-secondary text-secondary-foreground md:block"
    >
      <div className="container-x flex items-center justify-between py-2 text-xs">
        <div className="flex items-center gap-6">
          <span className="flex items-center gap-1.5 uppercase">
            <Clock className="size-3.5 text-primary" /> {c.topBar.dispatch}
          </span>
          <span className="flex items-center gap-1.5">
            <MapPin className="size-3.5 text-primary" /> {c.topBar.cities}
          </span>
        </div>
        <a
          href={PHONE_HREF}
          className="flex items-center gap-1.5 font-semibold tracking-wide hover:text-primary"
        >
          <Phone className="size-3.5" /> {PHONE}
        </a>
      </div>
    </div>
  );
}

function Nav({ c }: SectionProps) {
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  // Escape closes the mobile menu and returns focus to its button.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        menuButton.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
      <div className="container-x flex items-center justify-between gap-3 py-3">
        <a href={c.path} aria-label={c.nav.home} className="flex shrink-0 items-center">
          <Logo />
        </a>
        <nav aria-label={c.nav.main} className="hidden items-center gap-7 lg:flex">
          {c.nav.links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="text-sm font-semibold uppercase tracking-wider text-foreground/80 transition-colors hover:text-primary"
            >
              {l.label}
            </a>
          ))}
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          <LanguageSwitch
            c={c}
            compact
            className="flex h-10 min-w-11 items-center justify-center gap-1.5 border border-border px-2.5 text-sm font-bold uppercase tracking-wider text-foreground/80 transition-colors hover:border-primary hover:text-primary"
          />
          <a
            href={PHONE_HREF}
            className="hidden items-center gap-2 bg-primary px-5 py-3 font-display text-sm font-bold uppercase tracking-wider text-primary-foreground transition-transform hover:scale-[1.02] hover:bg-primary/90 sm:flex"
          >
            <Phone className="size-4" /> {c.nav.callNow}
          </a>
          <button
            ref={menuButton}
            aria-label={c.nav.menu}
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen(!open)}
            className="grid size-10 place-items-center bg-secondary text-secondary-foreground lg:hidden"
          >
            <div className="space-y-1.5">
              <div className="h-0.5 w-5 bg-current" />
              <div className="h-0.5 w-5 bg-current" />
              <div className="h-0.5 w-5 bg-current" />
            </div>
          </button>
        </div>
      </div>
      {open && (
        <nav
          id="mobile-menu"
          aria-label={c.nav.mobile}
          className="border-t border-border bg-background lg:hidden"
        >
          <div className="container-x flex flex-col py-2">
            {c.nav.links.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="border-b border-border py-3 text-sm font-semibold uppercase tracking-wider"
              >
                {l.label}
              </a>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}

function Hero({ c }: SectionProps) {
  return (
    <section id="hero" className="relative overflow-hidden bg-secondary text-secondary-foreground">
      <img
        src={heroImg}
        srcSet={`${heroSmallImg} 640w, ${heroImg} 980w`}
        sizes="100vw"
        alt={c.hero.imageAlt}
        width={980}
        height={522}
        fetchPriority="high"
        className="absolute inset-0 size-full object-cover opacity-50"
      />
      <div className="absolute inset-0" style={{ background: "var(--gradient-hero)" }} />
      <div className="absolute inset-x-0 top-0 h-1 bg-primary hero-red-sweep" />
      <div className="container-x relative grid gap-10 py-20 md:py-28 lg:grid-cols-[1fr_auto] lg:items-center lg:py-36">
        <div className="max-w-3xl">
          <div className="mb-5 inline-flex items-center gap-2 border border-primary/60 bg-primary/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-white">
            <span className="size-2 animate-pulse rounded-full bg-primary motion-reduce:animate-none" />{" "}
            {c.hero.badge}
          </div>
          <h1 className="font-display text-4xl font-bold leading-[0.95] text-white sm:text-6xl lg:text-7xl">
            {c.hero.titleBefore}
            <span className="text-primary">{c.hero.titleHighlight}</span>
            {c.hero.titleAfter}
          </h1>
          <p className="mt-6 max-w-2xl text-base text-white/80 sm:text-lg">{c.hero.intro}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href={PHONE_HREF}
              className="group flex items-center gap-3 bg-primary px-7 py-4 font-display text-base font-bold uppercase tracking-wider text-primary-foreground shadow-[var(--shadow-red)] transition-transform hover:scale-[1.02]"
            >
              <Phone className="size-5" /> {c.hero.call} {PHONE}
            </a>
            <a
              href="#contact"
              className="group flex items-center gap-3 border-2 border-white/30 bg-white/5 px-7 py-4 font-display text-base font-bold uppercase tracking-wider text-white backdrop-blur transition-colors hover:border-primary hover:bg-primary/10"
            >
              {c.hero.request}{" "}
              <ArrowRight className="size-5 transition-transform group-hover:translate-x-1" />
            </a>
          </div>
        </div>
        <div className="hidden lg:block" aria-hidden="true">
          <GlobeLogo
            alt=""
            loading="lazy"
            className="hero-logo-intro w-72 drop-shadow-[0_16px_48px_rgba(0,0,0,0.55)] xl:w-80"
          />
        </div>
      </div>
      <div className="relative border-t border-white/10 bg-black/40 backdrop-blur">
        <div className="container-x grid grid-cols-2 gap-px overflow-hidden md:grid-cols-4">
          {c.hero.stats.map((s) => (
            <div key={s.v} className="bg-secondary px-5 py-5 text-center">
              <div className="font-display text-2xl font-bold text-primary sm:text-3xl">{s.k}</div>
              <div className="mt-1 text-[11px] font-semibold uppercase tracking-widest text-white/70">
                {s.v}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function TrustBar({ c }: SectionProps) {
  return (
    <div className="border-y border-border bg-muted">
      <div className="container-x grid grid-cols-2 gap-4 py-5 sm:grid-cols-4">
        {c.trust.map((label, n) => {
          const Icon = TRUST_ICONS[n];
          return (
            <div key={label} className="flex items-center gap-3">
              <Icon className="size-5 shrink-0 text-primary" />
              <span className="text-xs font-semibold uppercase tracking-wider text-foreground/80 sm:text-sm">
                {label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Services({ c }: SectionProps) {
  return (
    <section id="services" className="bg-background py-20 md:py-28">
      <div className="container-x">
        <SectionHeader
          eyebrow={c.services.eyebrow}
          title={c.services.title}
          subtitle={c.services.subtitle}
        />
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {c.services.items.map((s, n) => {
            const Icon = SERVICE_ICONS[n];
            return (
              <div
                key={s.title}
                className="group relative overflow-hidden border border-border bg-card p-6 transition-all hover:border-primary hover:shadow-[var(--shadow-industrial)]"
              >
                <div className="absolute right-0 top-0 h-1 w-12 bg-primary transition-all group-hover:w-full" />
                <div className="grid size-12 place-items-center bg-secondary text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <Icon className="size-6" />
                </div>
                <h3 className="mt-5 font-display text-lg font-bold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.desc}</p>
                <a
                  href={PHONE_HREF}
                  className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary"
                >
                  {c.services.callNow} <ArrowRight className="size-3.5" />
                </a>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function WhyChoose({ c }: SectionProps) {
  return (
    <section
      className="relative overflow-hidden bg-secondary text-secondary-foreground"
      style={{ background: "var(--gradient-steel)" }}
    >
      <div className="absolute inset-x-0 top-0 h-1 bg-primary" />
      <div className="container-x grid gap-12 py-20 md:py-28 lg:grid-cols-2 lg:items-center">
        <div>
          <div className="mb-4 text-xs font-bold uppercase tracking-[0.3em] text-primary-on-dark">
            {c.why.eyebrow}
          </div>
          <h2 className="font-display text-3xl font-bold leading-tight text-white sm:text-5xl">
            {c.why.line1}
            <span className="text-primary">{c.why.line1Highlight}</span>
            <br /> {c.why.line2}
            <span className="text-primary">{c.why.line2Highlight}</span>
          </h2>
          <p className="mt-5 max-w-xl text-white/75">{c.why.body}</p>
          <a
            href={PHONE_HREF}
            className="mt-7 inline-flex items-center gap-3 bg-primary px-6 py-3.5 font-display text-sm font-bold uppercase tracking-wider text-primary-foreground transition-transform hover:scale-[1.02]"
          >
            <Phone className="size-4" /> {PHONE}
          </a>
        </div>
        <div className="grid grid-cols-2 gap-px bg-white/10">
          {c.why.points.map((p) => (
            <div key={p.v} className="bg-secondary p-6 transition-colors hover:bg-primary/10">
              <div className="font-display text-2xl font-bold text-primary sm:text-3xl">{p.k}</div>
              <div className="mt-1 text-sm font-semibold uppercase tracking-wider text-white/85">
                {p.v}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Fleet({ c }: SectionProps) {
  return (
    <section id="fleet" className="bg-background py-20 md:py-28">
      <div className="container-x">
        <SectionHeader
          eyebrow={c.fleet.eyebrow}
          title={c.fleet.title}
          subtitle={c.fleet.subtitle}
        />
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {c.fleet.items.map((it, i) => (
            <article
              key={it.title + i}
              className="group relative overflow-hidden border border-border bg-card"
            >
              <div className="aspect-[4/3] overflow-hidden bg-secondary">
                <img
                  src={FLEET_IMAGES[i]}
                  alt={it.alt}
                  loading="lazy"
                  width={308}
                  height={221}
                  className="size-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
              </div>
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent p-5">
                <h3 className="font-display text-xl font-bold text-white">{it.title}</h3>
                <p className="mt-1 text-sm text-white/80">{it.desc}</p>
              </div>
              <div className="absolute right-3 top-3 bg-primary px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-primary-foreground">
                {c.fleet.badge}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function ServiceArea({ c }: SectionProps) {
  return (
    <section id="area" className="bg-muted py-20 md:py-28">
      <div className="container-x grid gap-12 lg:grid-cols-2 lg:items-center">
        <div>
          <SectionHeader
            align="left"
            eyebrow={c.area.eyebrow}
            title={c.area.title}
            subtitle={c.area.subtitle}
          />
          <div className="mt-8 space-y-3">
            {c.area.cities.map((city) => (
              <div
                key={city.name}
                className="flex items-start gap-4 border-l-4 border-primary bg-background p-4"
              >
                <MapPin className="mt-0.5 size-5 shrink-0 text-primary" />
                <div>
                  <div className="font-display text-lg font-bold uppercase">{city.name}</div>
                  <div className="text-sm text-muted-foreground">{city.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="relative aspect-square overflow-hidden border border-border bg-secondary">
          <iframe
            title={c.area.mapTitle}
            src={`${MAP_URL}&hl=${c.area.mapLang}&output=embed`}
            className="absolute inset-0 size-full"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-3 bg-gradient-to-t from-black/80 to-transparent p-5">
            <div className="font-display text-lg font-bold text-white">{ADDRESS}</div>
            <a
              href={DIRECTIONS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="pointer-events-auto inline-flex items-center gap-2 bg-primary px-4 py-2.5 font-display text-sm font-bold uppercase tracking-wider text-primary-foreground"
            >
              <Navigation className="size-4" /> {c.area.directions}
              <span className="sr-only">{c.area.opensMaps}</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

/** "October 2023" / "octubre de 2023". */
function formatMonth(date: string | undefined, locale: string): string | undefined {
  if (!date) return undefined;
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return undefined;
  return new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

/** lang attribute for review text written in another language than the page. */
function reviewLang(review: Review, pageLang: string): string | undefined {
  if (!review.lang) return undefined;
  return review.lang.split("-")[0] === pageLang ? undefined : review.lang;
}

function Reviews({ c, data }: SectionProps & { data: ReviewsData }) {
  const t = c.reviews;
  const list = data.reviews;
  const [i, setI] = useState(0);
  const review = list[Math.min(i, list.length - 1)];
  const rating = data.rating.toLocaleString(c.locale, { maximumFractionDigits: 1 });
  const date = formatMonth(review.date, c.locale);
  return (
    <section id="reviews" className="bg-background py-20 md:py-28">
      <div className="container-x">
        <SectionHeader
          eyebrow={t.eyebrow}
          title={t.title}
          subtitle={t.subtitle(rating, data.count)}
        />
        <div className="mx-auto mt-12 max-w-3xl">
          <div className="relative border border-border bg-card p-8 shadow-[var(--shadow-industrial)] sm:p-12">
            <div className="absolute -top-4 left-8 bg-primary px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-primary-foreground">
              {t.badge}
            </div>
            <div className="flex gap-1 text-primary" aria-hidden="true">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  className={`size-5 ${star <= review.rating ? "fill-current" : "fill-none text-border"}`}
                />
              ))}
            </div>
            <p
              aria-live="polite"
              className="mt-5 text-base leading-relaxed text-foreground sm:text-lg"
            >
              <span className="sr-only">{t.srPrefix(i + 1, list.length, review.rating)}</span>
              <span lang={reviewLang(review, c.lang)}>"{review.text}"</span>
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5">
              <div>
                <div className="font-display text-base font-bold uppercase">
                  {review.author && review.authorUri ? (
                    <a
                      href={review.authorUri}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="underline-offset-4 hover:text-primary hover:underline"
                    >
                      {review.author}
                    </a>
                  ) : (
                    (review.author ?? t.anonymous)
                  )}
                </div>
                <div className="text-xs uppercase tracking-wider text-muted-foreground">
                  {date}
                  {review.reviewUri && (
                    <>
                      {date && " · "}
                      <a
                        href={review.reviewUri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-6 items-center font-semibold text-primary hover:underline"
                      >
                        {t.viewOnGoogle}
                      </a>
                    </>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  aria-label={t.previous}
                  onClick={() => setI((i - 1 + list.length) % list.length)}
                  className="grid size-10 place-items-center border border-border transition-colors hover:bg-primary hover:text-primary-foreground"
                >
                  <ChevronLeft className="size-5" />
                </button>
                <button
                  aria-label={t.next}
                  onClick={() => setI((i + 1) % list.length)}
                  className="grid size-10 place-items-center border border-border transition-colors hover:bg-primary hover:text-primary-foreground"
                >
                  <ChevronRight className="size-5" />
                </button>
              </div>
            </div>
          </div>
          <div className="mt-3 flex justify-center" role="group" aria-label={t.choose}>
            {list.map((_, n) => (
              <button
                key={n}
                aria-label={t.item(n + 1)}
                aria-current={n === i ? "true" : undefined}
                onClick={() => setI(n)}
                className="grid h-11 min-w-8 place-items-center px-1"
              >
                <span
                  className={`block h-1.5 transition-all motion-reduce:transition-none ${n === i ? "w-8 bg-primary" : "w-4 bg-border"}`}
                />
              </button>
            ))}
          </div>
          {data.live && (
            <p className="mt-6 text-center text-xs text-muted-foreground">{t.liveNotice}</p>
          )}
          <p className="mt-6 text-center">
            <a
              href={data.mapsUri}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-primary transition-colors hover:text-primary/80"
            >
              {t.readAll} <ArrowRight className="size-4" />
              <span className="sr-only">{t.opensGoogle}</span>
            </a>
          </p>
        </div>
      </div>
    </section>
  );
}

function EmergencyCTA({ c }: SectionProps) {
  return (
    <section id="emergency" className="relative overflow-hidden bg-primary text-primary-foreground">
      <div
        className="absolute inset-0 opacity-10"
        style={{
          backgroundImage:
            "repeating-linear-gradient(45deg, transparent 0 20px, rgba(0,0,0,0.4) 20px 40px)",
        }}
      />
      <div className="container-x relative grid gap-8 py-16 md:grid-cols-[1fr_auto] md:items-center md:py-20">
        <div>
          <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.3em]">
            <AlertTriangle className="size-4" /> {c.emergency.eyebrow}
          </div>
          <h2 className="font-display text-3xl font-bold leading-none sm:text-5xl lg:text-6xl">
            {c.emergency.title}
          </h2>
          <p className="mt-4 max-w-xl text-white/90">{c.emergency.body}</p>
        </div>
        <div className="flex flex-col gap-3">
          <a
            href={PHONE_HREF}
            className="flex items-center justify-center gap-3 bg-secondary px-8 py-5 font-display text-2xl font-bold tracking-wide text-white transition-transform hover:scale-[1.02]"
          >
            <Phone className="size-6" /> {PHONE}
          </a>
          <a
            href="#contact"
            className="flex items-center justify-center gap-2 border-2 border-white/40 px-8 py-3 font-display text-sm font-bold uppercase tracking-wider text-white transition-colors hover:bg-white/10"
          >
            {c.emergency.request} <ArrowRight className="size-4" />
          </a>
        </div>
      </div>
    </section>
  );
}

function About({ c }: SectionProps) {
  return (
    <section id="about" className="bg-background py-20 md:py-28">
      <div className="container-x grid gap-12 lg:grid-cols-[1.1fr_1fr] lg:items-center">
        <div>
          <div className="mb-3 text-xs font-bold uppercase tracking-[0.3em] text-primary">
            {c.about.eyebrow}
          </div>
          <h2 className="font-display text-3xl font-bold leading-tight sm:text-5xl">
            {c.about.titleBefore}
            <span className="text-primary">{c.about.titleHighlight}</span>
          </h2>
          <p className="mt-5 text-base leading-relaxed text-muted-foreground">{c.about.body}</p>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {c.about.points.map((x) => (
              <li key={x} className="flex items-center gap-2 text-sm font-semibold">
                <CheckCircle2 className="size-4 text-primary" /> {x}
              </li>
            ))}
          </ul>
        </div>
        <div className="relative flex items-center justify-center bg-muted p-8 sm:p-12 lg:order-first">
          <GlobeLogo alt={c.globeLogoAlt} loading="lazy" className="w-full max-w-sm" />
          <div className="absolute -bottom-6 -right-6 hidden bg-primary p-6 text-primary-foreground shadow-[var(--shadow-red)] sm:block">
            <div className="font-display text-5xl font-bold leading-none">35+</div>
            <div className="mt-1 text-xs font-semibold uppercase tracking-widest">
              {c.about.years}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Contact({ c }: SectionProps) {
  return (
    <section id="contact" className="bg-muted py-20 md:py-28">
      <div className="container-x">
        <SectionHeader
          eyebrow={c.contact.eyebrow}
          title={c.contact.title}
          subtitle={c.contact.subtitle}
        />
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          <a
            href={PHONE_HREF}
            className="flex items-center gap-4 border border-border bg-background p-5 transition-colors hover:border-primary"
          >
            <div className="grid size-12 shrink-0 place-items-center bg-primary text-primary-foreground">
              <Phone className="size-5" />
            </div>
            <div>
              <div className="text-xs uppercase tracking-wider text-muted-foreground">
                {c.contact.dispatch}
              </div>
              <div className="font-display text-xl font-bold">{PHONE}</div>
            </div>
          </a>
          <a
            href={DIRECTIONS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-4 border border-border bg-background p-5 transition-colors hover:border-primary"
          >
            <div className="grid size-12 shrink-0 place-items-center bg-secondary text-primary">
              <MapPin className="size-5" />
            </div>
            <div>
              <div className="text-xs uppercase tracking-wider text-muted-foreground">
                {c.contact.office}
              </div>
              <div className="font-display text-base font-bold">{ADDRESS}</div>
              <div className="mt-1 inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-primary">
                {c.contact.directions} <ArrowRight className="size-3.5" />
                <span className="sr-only">{c.area.opensMaps}</span>
              </div>
            </div>
          </a>
          <div className="flex items-center gap-4 border border-border bg-background p-5">
            <div className="grid size-12 shrink-0 place-items-center bg-secondary text-primary">
              <Clock className="size-5" />
            </div>
            <div>
              <div className="text-xs uppercase tracking-wider text-muted-foreground">
                {c.contact.hours}
              </div>
              <div className="font-display text-base font-bold">{c.contact.hoursValue}</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer({ c }: SectionProps) {
  return (
    <footer className="bg-secondary pb-[calc(4rem+env(safe-area-inset-bottom))] text-secondary-foreground md:pb-0">
      <div className="container-x grid gap-10 py-14 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo className="h-12 w-auto" />
          <p className="mt-4 max-w-md text-sm text-white/70">{c.footer.blurb}</p>
          <LanguageSwitch
            c={c}
            className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-white/70 hover:text-primary-on-dark"
          />
        </div>
        <div>
          <h3 className="font-display text-sm font-bold uppercase tracking-wider text-primary-on-dark">
            {c.footer.services}
          </h3>
          <ul className="mt-3 space-y-2 text-sm text-white/70">
            {c.services.items.slice(0, 6).map((s) => (
              <li key={s.title}>
                <a href="#services" className="hover:text-primary-on-dark">
                  {s.title}
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="font-display text-sm font-bold uppercase tracking-wider text-primary-on-dark">
            {c.footer.contact}
          </h3>
          <ul className="mt-3 space-y-2 text-sm text-white/70">
            <li>
              <a href={PHONE_HREF} className="hover:text-primary-on-dark">
                {PHONE}
              </a>
            </li>
            <li>
              <a
                href={DIRECTIONS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-primary-on-dark"
              >
                8370 Mines Rd
                <br />
                Laredo, TX 78045
                <span className="sr-only">{c.footer.directionsSr}</span>
              </a>
            </li>
            <li>{c.footer.open}</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-x flex flex-col items-center justify-between gap-2 py-5 text-xs text-white/50 sm:flex-row">
          <div>
            © {new Date().getFullYear()} {SITE_NAME}. {c.footer.rights}
          </div>
          <div>{c.footer.serving}</div>
        </div>
      </div>
    </footer>
  );
}

/** Mobile-only bottom bar: one-tap call plus directions. */
function MobileCallBar({ c }: SectionProps) {
  return (
    <div
      role="region"
      aria-label={c.callBar.region}
      className="fixed inset-x-0 bottom-0 z-50 grid grid-cols-[1fr_auto] gap-px border-t border-black/20 bg-secondary pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-8px_rgba(0,0,0,0.35)] md:hidden"
    >
      <a
        id="sticky-call"
        href={PHONE_HREF}
        className="flex h-16 items-center justify-center gap-2.5 whitespace-nowrap bg-primary px-3 font-display text-base font-bold min-[380px]:text-lg uppercase tracking-wider text-primary-foreground"
      >
        <Phone className="size-5 shrink-0" /> {c.callBar.call} {PHONE}
      </a>
      <a
        href={DIRECTIONS_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="flex h-16 flex-col items-center justify-center gap-0.5 bg-secondary px-4 text-[11px] font-bold uppercase tracking-wider text-white"
      >
        <Navigation className="size-5" /> {c.callBar.directions}
        <span className="sr-only">{c.area.opensMaps}</span>
      </a>
    </div>
  );
}

function SectionHeader({
  eyebrow,
  title,
  subtitle,
  align = "center",
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  align?: "left" | "center";
}) {
  return (
    <div className={align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      <div className="text-xs font-bold uppercase tracking-[0.3em] text-primary">{eyebrow}</div>
      <h2 className="mt-3 font-display text-3xl font-bold leading-tight sm:text-4xl lg:text-5xl">
        {title}
      </h2>
      {subtitle && <p className="mt-4 text-base text-muted-foreground">{subtitle}</p>}
    </div>
  );
}
