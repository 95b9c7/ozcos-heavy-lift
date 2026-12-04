import { createFileRoute } from "@tanstack/react-router";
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
import {
  ALTERNATE_NAMES,
  DEFAULT_DESCRIPTION,
  OG_IMAGE,
  SHORT_NAME,
  SITE_NAME,
  SITE_URL,
  absoluteUrl,
} from "@/lib/site";

function Logo({ className = "h-10 w-auto" }: { className?: string }) {
  return <img src={logoImg} alt={SITE_NAME} width={480} height={109} className={className} />;
}

function GlobeLogo({
  className = "mx-auto w-full max-w-xs",
  loading,
}: {
  className?: string;
  loading?: "lazy" | "eager";
}) {
  return (
    <img
      src={globeLogoImg}
      alt="Laredo Orozco's Crane & Towing"
      width={400}
      height={573}
      loading={loading}
      className={className}
    />
  );
}

// Title, description and social tags come from the defaults in __root.tsx.
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [{ property: "og:url", content: absoluteUrl("/") }],
    links: [{ rel: "canonical", href: absoluteUrl("/") }],
    scripts: [{ type: "application/ld+json", children: JSON.stringify(structuredData()) }],
  }),
  component: Home,
});

const ADDRESS = "8370 Mines Rd, Laredo, TX 78045";
const MAP_URL = "https://www.google.com/maps?q=8370+Mines+Rd,+Laredo,+TX+78045";
const DIRECTIONS_URL =
  "https://www.google.com/maps/dir/?api=1&destination=8370+Mines+Rd%2C+Laredo%2C+TX+78045";

function structuredData() {
  const businessId = `${SITE_URL}/#business`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "AutomotiveBusiness",
        "@id": businessId,
        name: SITE_NAME,
        alternateName: ALTERNATE_NAMES,
        description: DEFAULT_DESCRIPTION,
        url: absoluteUrl("/"),
        logo: absoluteUrl(globeLogoImg),
        image: OG_IMAGE.url,
        telephone: "+19567243549",
        address: {
          "@type": "PostalAddress",
          streetAddress: "8370 Mines Rd",
          addressLocality: "Laredo",
          addressRegion: "TX",
          postalCode: "78045",
          addressCountry: "US",
        },
        hasMap: MAP_URL,
        areaServed: ["Laredo", "Cotulla", "Carrizo Springs"].map((city) => ({
          "@type": "City",
          name: city,
          containedInPlace: { "@type": "State", name: "Texas" },
        })),
        openingHoursSpecification: {
          "@type": "OpeningHoursSpecification",
          dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
          opens: "00:00",
          closes: "23:59",
        },
        hasOfferCatalog: {
          "@type": "OfferCatalog",
          name: "Towing, Recovery & Crane Services",
          itemListElement: SERVICES.map((service) => ({
            "@type": "Offer",
            itemOffered: { "@type": "Service", name: service.title, description: service.desc },
          })),
        },
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: absoluteUrl("/"),
        name: SITE_NAME,
        publisher: { "@id": businessId },
      },
    ],
  };
}

const PHONE = "(956) 724-3549";
const PHONE_HREF = "tel:+19567243549";

function Home() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#main"
        className="sr-only z-[60] bg-primary px-4 py-3 font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to main content
      </a>
      <TopBar />
      <Nav />
      <main id="main" tabIndex={-1} className="outline-none">
        <Hero />
        <TrustBar />
        <Services />
        <WhyChoose />
        <Fleet />
        <ServiceArea />
        <Reviews />
        <EmergencyCTA />
        <About />
        <Contact />
      </main>
      <Footer />
      <MobileCallBar />
    </div>
  );
}

function TopBar() {
  return (
    <div
      role="region"
      aria-label="Dispatch information"
      className="hidden bg-secondary text-secondary-foreground md:block"
    >
      <div className="container-x flex items-center justify-between py-2 text-xs">
        <div className="flex items-center gap-6">
          <span className="flex items-center gap-1.5">
            <Clock className="size-3.5 text-primary" /> 24/7 EMERGENCY DISPATCH
          </span>
          <span className="flex items-center gap-1.5">
            <MapPin className="size-3.5 text-primary" /> Laredo • Cotulla • Carrizo Springs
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

function Nav() {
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

  const links = [
    { href: "#services", label: "Services" },
    { href: "#fleet", label: "Fleet" },
    { href: "#area", label: "Service Area" },
    { href: "#about", label: "About" },
    { href: "#contact", label: "Contact" },
  ];
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
      <div className="container-x flex items-center justify-between py-3">
        <a href="/" aria-label={`${SITE_NAME} home`} className="flex shrink-0 items-center">
          <Logo />
        </a>
        <nav aria-label="Main" className="hidden items-center gap-7 lg:flex">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="text-sm font-semibold uppercase tracking-wider text-foreground/80 transition-colors hover:text-primary"
            >
              {l.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <a
            href={PHONE_HREF}
            className="hidden items-center gap-2 bg-primary px-5 py-3 font-display text-sm font-bold uppercase tracking-wider text-primary-foreground transition-transform hover:scale-[1.02] hover:bg-primary/90 sm:flex"
          >
            <Phone className="size-4" /> Call Now
          </a>
          <button
            ref={menuButton}
            aria-label="Menu"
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
          aria-label="Mobile"
          className="border-t border-border bg-background lg:hidden"
        >
          <div className="container-x flex flex-col py-2">
            {links.map((l) => (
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

function Hero() {
  return (
    <section id="hero" className="relative overflow-hidden bg-secondary text-secondary-foreground">
      <img
        src={heroImg}
        srcSet={`${heroSmallImg} 640w, ${heroImg} 980w`}
        sizes="100vw"
        alt={`${SITE_NAME} fleet of heavy duty towing and recovery trucks`}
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
            35+ Years • South Texas
          </div>
          <h1 className="font-display text-4xl font-bold leading-[0.95] text-white sm:text-6xl lg:text-7xl">
            South Texas' Premier <span className="text-primary">Crane & Towing</span> Company
          </h1>
          <p className="mt-6 max-w-2xl text-base text-white/80 sm:text-lg">
            Providing emergency towing, heavy recovery, crane services and rigging solutions across
            Laredo, Cotulla and Carrizo Springs for over 35 years.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href={PHONE_HREF}
              className="group flex items-center gap-3 bg-primary px-7 py-4 font-display text-base font-bold uppercase tracking-wider text-primary-foreground shadow-[var(--shadow-red)] transition-transform hover:scale-[1.02]"
            >
              <Phone className="size-5" /> Call {PHONE}
            </a>
            <a
              href="#contact"
              className="group flex items-center gap-3 border-2 border-white/30 bg-white/5 px-7 py-4 font-display text-base font-bold uppercase tracking-wider text-white backdrop-blur transition-colors hover:border-primary hover:bg-primary/10"
            >
              Request Service{" "}
              <ArrowRight className="size-5 transition-transform group-hover:translate-x-1" />
            </a>
          </div>
        </div>
        <div className="hidden lg:block" aria-hidden="true">
          <GlobeLogo
            loading="lazy"
            className="hero-logo-intro w-72 drop-shadow-[0_16px_48px_rgba(0,0,0,0.55)] xl:w-80"
          />
        </div>
      </div>
      <div className="relative border-t border-white/10 bg-black/40 backdrop-blur">
        <div className="container-x grid grid-cols-2 gap-px overflow-hidden md:grid-cols-4">
          {[
            { k: "35+", v: "Years Experience" },
            { k: "24/7", v: "Fast Response" },
            { k: "Heavy & Light", v: "Duty Services" },
            { k: "South TX", v: "Service Area" },
          ].map((s) => (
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

function TrustBar() {
  const items = [
    { icon: ShieldCheck, label: "Licensed & Insured" },
    { icon: Clock, label: "24/7 Dispatch" },
    { icon: Truck, label: "Modern Fleet" },
    { icon: CheckCircle2, label: "Safety Focused" },
  ];
  return (
    <div className="border-y border-border bg-muted">
      <div className="container-x grid grid-cols-2 gap-4 py-5 sm:grid-cols-4">
        {items.map((i) => (
          <div key={i.label} className="flex items-center gap-3">
            <i.icon className="size-5 shrink-0 text-primary" />
            <span className="text-xs font-semibold uppercase tracking-wider text-foreground/80 sm:text-sm">
              {i.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

const SERVICES = [
  {
    icon: AlertTriangle,
    title: "Emergency Towing",
    desc: "24/7 rapid response towing whenever and wherever you need us.",
  },
  {
    icon: Truck,
    title: "Heavy Duty Towing",
    desc: "Commercial trucks, buses, equipment and full fleet vehicles.",
  },
  {
    icon: Truck,
    title: "Light Duty Towing",
    desc: "Cars, pickups, SUVs and small commercial vehicles.",
  },
  {
    icon: Wrench,
    title: "Recovery & Wrecking",
    desc: "Professional recovery operations for the most difficult situations.",
  },
  {
    icon: Construction,
    title: "Crane & Rigging",
    desc: "Lifting, moving and rigging of heavy industrial equipment.",
  },
  {
    icon: ShieldCheck,
    title: "Accident Recovery",
    desc: "Fast, safe and discreet accident scene recovery.",
  },
  {
    icon: Wrench,
    title: "Winch-Out Services",
    desc: "Mud, sand, off-road and difficult terrain recoveries.",
  },
  {
    icon: AlertTriangle,
    title: "Rollover Recovery",
    desc: "Specialized equipment and experienced rollover operators.",
  },
];

function Services() {
  return (
    <section id="services" className="bg-background py-20 md:py-28">
      <div className="container-x">
        <SectionHeader
          eyebrow="What We Do"
          title="Heavy Duty Services"
          subtitle={`From a single car tow to a full rotator recovery — ${SHORT_NAME} handles it all with the equipment and crew to back it up.`}
        />
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SERVICES.map((s) => (
            <div
              key={s.title}
              className="group relative overflow-hidden border border-border bg-card p-6 transition-all hover:border-primary hover:shadow-[var(--shadow-industrial)]"
            >
              <div className="absolute right-0 top-0 h-1 w-12 bg-primary transition-all group-hover:w-full" />
              <div className="grid size-12 place-items-center bg-secondary text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <s.icon className="size-6" />
              </div>
              <h3 className="mt-5 font-display text-lg font-bold">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.desc}</p>
              <a
                href={PHONE_HREF}
                className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary"
              >
                Call Now <ArrowRight className="size-3.5" />
              </a>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function WhyChoose() {
  const points = [
    { k: "35+", v: "Years of Experience" },
    { k: "South TX", v: "Trusted Across The Region" },
    { k: "Pro", v: "Professional Operators" },
    { k: "Modern", v: "Equipment Fleet" },
    { k: "Fast", v: "Emergency Response" },
    { k: "Safety", v: "Focused Operations" },
  ];
  return (
    <section
      className="relative overflow-hidden bg-secondary text-secondary-foreground"
      style={{ background: "var(--gradient-steel)" }}
    >
      <div className="absolute inset-x-0 top-0 h-1 bg-primary" />
      <div className="container-x grid gap-12 py-20 md:py-28 lg:grid-cols-2 lg:items-center">
        <div>
          <div className="mb-4 text-xs font-bold uppercase tracking-[0.3em] text-primary-on-dark">
            Why {SHORT_NAME}
          </div>
          <h2 className="font-display text-3xl font-bold leading-tight text-white sm:text-5xl">
            Built On <span className="text-primary">Experience.</span>
            <br /> Driven By <span className="text-primary">Trust.</span>
          </h2>
          <p className="mt-5 max-w-xl text-white/75">
            Three and a half decades of doing the job right — from routine tows to the toughest
            commercial recoveries on the road. When South Texas calls, we roll.
          </p>
          <a
            href={PHONE_HREF}
            className="mt-7 inline-flex items-center gap-3 bg-primary px-6 py-3.5 font-display text-sm font-bold uppercase tracking-wider text-primary-foreground transition-transform hover:scale-[1.02]"
          >
            <Phone className="size-4" /> {PHONE}
          </a>
        </div>
        <div className="grid grid-cols-2 gap-px bg-white/10">
          {points.map((p) => (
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

function Fleet() {
  const items = [
    {
      img: heavyWreckerImg,
      title: "Heavy Wreckers",
      desc: "Class 8 wreckers built for the biggest jobs.",
      alt: "Orozco's heavy wrecker parked on a highway shoulder behind safety cones",
    },
    {
      img: rotatorImg,
      title: "Rotator Trucks",
      desc: "Hydraulic rotators for complex recoveries.",
      alt: "Orozco's rotator lifting an overturned dump truck back onto its wheels",
    },
    {
      img: flatbedImg,
      title: "Flatbeds",
      desc: "Damage-free transport for any vehicle.",
      alt: "Orozco's boom truck and trailer clearing burned wreckage from a roadway",
    },
    {
      img: craneRiggingImg,
      title: "Mobile Cranes",
      desc: "Industrial lifting and rigging capability.",
      alt: "Orozco's crane lifting a motor grader onto a trailer while crew members guide the load",
    },
    {
      img: recoveryImg,
      title: "Recovery Equipment",
      desc: "Air cushions, winches and specialty rigging.",
      alt: "Two Orozco's wreckers recovering overturned construction equipment",
    },
    {
      img: riggingImg,
      title: "Rigging Equipment",
      desc: "Certified hardware for safe heavy lifts.",
      alt: "Rigging chains lifting a damaged truck chassis beside an Orozco's wrecker",
    },
  ];
  return (
    <section id="fleet" className="bg-background py-20 md:py-28">
      <div className="container-x">
        <SectionHeader
          eyebrow="The Iron"
          title="Fleet & Equipment"
          subtitle="A modern, well-maintained fleet ready to roll the moment you call."
        />
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((it, i) => (
            <article
              key={it.title + i}
              className="group relative overflow-hidden border border-border bg-card"
            >
              <div className="aspect-[4/3] overflow-hidden bg-secondary">
                <img
                  src={it.img}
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
                In Fleet
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function ServiceArea() {
  const cities = [
    { name: "Laredo, TX", desc: "Main office & 24/7 dispatch hub" },
    { name: "Cotulla, TX", desc: "Rapid response on I-35 corridor" },
    { name: "Carrizo Springs, TX", desc: "Oilfield & commercial recovery" },
  ];
  return (
    <section id="area" className="bg-muted py-20 md:py-28">
      <div className="container-x grid gap-12 lg:grid-cols-2 lg:items-center">
        <div>
          <SectionHeader
            align="left"
            eyebrow="Where We Roll"
            title="Serving South Texas"
            subtitle="We proudly serve South Texas with rapid response towing, recovery, crane and rigging services."
          />
          <div className="mt-8 space-y-3">
            {cities.map((c) => (
              <div
                key={c.name}
                className="flex items-start gap-4 border-l-4 border-primary bg-background p-4"
              >
                <MapPin className="mt-0.5 size-5 shrink-0 text-primary" />
                <div>
                  <div className="font-display text-lg font-bold uppercase">{c.name}</div>
                  <div className="text-sm text-muted-foreground">{c.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="relative aspect-square overflow-hidden border border-border bg-secondary">
          <iframe
            title={`${SITE_NAME} service area map`}
            src={`${MAP_URL}&output=embed`}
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
              <Navigation className="size-4" /> Get Directions
              <span className="sr-only">(opens Google Maps)</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

const GOOGLE_BUSINESS_URL =
  "https://www.google.com/maps/search/?api=1&query=Orozco's+Crane+Towing+%26+Recovery+8370+Mines+Rd+Laredo+TX+78045";
const GOOGLE_RATING = 4.3;
const GOOGLE_REVIEW_COUNT = 90;

/** Review text sourced from the business's public Google Business Profile. */
const GOOGLE_REVIEWS = [
  {
    rating: 5,
    text: "Broke down on highway. Called and they were there 30 minutes later. Great and prompt service. Friendly and professional. New equipment as well, not a scratch on truck after tow. 5 stars",
    date: "October 2023",
  },
  {
    rating: 5,
    text: "Extremely fast service and a very professional. Highly recommended.",
    date: "November 2024",
  },
  {
    rating: 5,
    text: "Been using them for crane services for 10 years and just had to use them to load a truck on a trailer. Excellent driver and fast worker.",
    date: "February 2025",
  },
  {
    rating: 5,
    text: "Really good and honest guys. They gave me cheap price and did a discount at the end to make the customer happy. The best heavy duty towing in this area. Recomend for fleet guys.",
    date: "July 2025",
  },
  {
    rating: 5,
    text: "Today we had an unfortunate event, we didn't see a pot hole… and bam! The rim cracked and the tire exploded. We called Orozcos Crane Towing services to help us out. They were understanding and supportive. Sent us help right away!!! Julio, the driver, arrived in less than an hour, he was nice and very helpful. Even tried to help us change the tire without luck either. But towed our car to our home. We can't be more grateful with their service. Highly recommend them!",
    date: "November 2023",
  },
  {
    rating: 5,
    text: "NIce tow trucks, the price was fair. DISPATCHER WAS PROBABLY THE MOST FRIENDLY person I have ever dealt with in Laredo. From time of call into their dispatch to end of tow 28 minutes. THANKS AGAIN!",
    date: "September 2019",
  },
  {
    rating: 5,
    text: "I called late the day prior for an estimate. The dispatcher was professional and friendly. He put me in touch with the crane specialist. I spoke to Marisol another dispatcher who was also friendly and professional. She put me in touch with Jesse who put the quote together. The pricing is competitive and fair. They are prompt.",
    date: "June 2020",
  },
  {
    rating: 4,
    text: "Courteous Staff, excellent service. Gave it 4 stars because of the location, it is hard to find.",
    date: "March 2021",
  },
] as const;

function Reviews() {
  const [i, setI] = useState(0);
  const review = GOOGLE_REVIEWS[i];
  return (
    <section className="bg-background py-20 md:py-28">
      <div className="container-x">
        <SectionHeader
          eyebrow="Customer Reviews"
          title={`See Why Customers Choose ${SHORT_NAME}`}
          subtitle={`${GOOGLE_RATING} stars on Google · ${GOOGLE_REVIEW_COUNT}+ reviews from customers across South Texas.`}
        />
        <div className="mx-auto mt-12 max-w-3xl">
          <div className="relative border border-border bg-card p-8 shadow-[var(--shadow-industrial)] sm:p-12">
            <div className="absolute -top-4 left-8 bg-primary px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-primary-foreground">
              Google Review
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
              <span className="sr-only">
                Review {i + 1} of {GOOGLE_REVIEWS.length}, {review.rating} out of 5 stars:{" "}
              </span>
              "{review.text}"
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5">
              <div>
                <div className="font-display text-base font-bold uppercase">Google Customer</div>
                <div className="text-xs uppercase tracking-wider text-muted-foreground">
                  {review.date}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  aria-label="Previous review"
                  onClick={() => setI((i - 1 + GOOGLE_REVIEWS.length) % GOOGLE_REVIEWS.length)}
                  className="grid size-10 place-items-center border border-border transition-colors hover:bg-primary hover:text-primary-foreground"
                >
                  <ChevronLeft className="size-5" />
                </button>
                <button
                  aria-label="Next review"
                  onClick={() => setI((i + 1) % GOOGLE_REVIEWS.length)}
                  className="grid size-10 place-items-center border border-border transition-colors hover:bg-primary hover:text-primary-foreground"
                >
                  <ChevronRight className="size-5" />
                </button>
              </div>
            </div>
          </div>
          <div className="mt-3 flex justify-center" role="group" aria-label="Choose a review">
            {GOOGLE_REVIEWS.map((_, n) => (
              <button
                key={n}
                aria-label={`Review ${n + 1}`}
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
          <p className="mt-8 text-center">
            <a
              href={GOOGLE_BUSINESS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-primary transition-colors hover:text-primary/80"
            >
              Read all reviews on Google <ArrowRight className="size-4" />
            </a>
          </p>
        </div>
      </div>
    </section>
  );
}

function EmergencyCTA() {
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
            <AlertTriangle className="size-4" /> 24 / 7 Emergency
          </div>
          <h2 className="font-display text-3xl font-bold leading-none sm:text-5xl lg:text-6xl">
            Need Immediate Assistance?
          </h2>
          <p className="mt-4 max-w-xl text-white/90">
            Our dispatch is standing by. One call gets the right truck, the right crew and the
            fastest response in South Texas.
          </p>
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
            Request Service <ArrowRight className="size-4" />
          </a>
        </div>
      </div>
    </section>
  );
}

function About() {
  return (
    <section id="about" className="bg-background py-20 md:py-28">
      <div className="container-x grid gap-12 lg:grid-cols-[1.1fr_1fr] lg:items-center">
        <div>
          <div className="mb-3 text-xs font-bold uppercase tracking-[0.3em] text-primary">
            About {SHORT_NAME}
          </div>
          <h2 className="font-display text-3xl font-bold leading-tight sm:text-5xl">
            There Is A <span className="text-primary">Difference.</span>
          </h2>
          <p className="mt-5 text-base leading-relaxed text-muted-foreground">
            {SITE_NAME} has proudly served South Texas for more than 35 years, providing dependable
            towing, recovery, crane and rigging services. Our commitment to safety, professionalism
            and rapid response has earned the trust of customers throughout Laredo, Cotulla, Carrizo
            Springs and surrounding communities.
          </p>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {[
              "Commercial Expertise",
              "Industrial Equipment",
              "Safety First",
              "Local & Trusted",
            ].map((x) => (
              <li key={x} className="flex items-center gap-2 text-sm font-semibold">
                <CheckCircle2 className="size-4 text-primary" /> {x}
              </li>
            ))}
          </ul>
        </div>
        <div className="relative flex items-center justify-center bg-muted p-8 sm:p-12 lg:order-first">
          <GlobeLogo loading="lazy" className="w-full max-w-sm" />
          <div className="absolute -bottom-6 -right-6 hidden bg-primary p-6 text-primary-foreground shadow-[var(--shadow-red)] sm:block">
            <div className="font-display text-5xl font-bold leading-none">35+</div>
            <div className="mt-1 text-xs font-semibold uppercase tracking-widest">Years Strong</div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Contact() {
  return (
    <section id="contact" className="bg-muted py-20 md:py-28">
      <div className="container-x">
        <SectionHeader
          eyebrow="Get In Touch"
          title="Request Service"
          subtitle="Call our 24/7 dispatch for emergencies, service requests and quotes. One call gets the right truck and crew on the way."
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
                24/7 Dispatch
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
                Main Office
              </div>
              <div className="font-display text-base font-bold">{ADDRESS}</div>
              <div className="mt-1 inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-primary">
                Get Directions <ArrowRight className="size-3.5" />
                <span className="sr-only">(opens Google Maps)</span>
              </div>
            </div>
          </a>
          <div className="flex items-center gap-4 border border-border bg-background p-5">
            <div className="grid size-12 shrink-0 place-items-center bg-secondary text-primary">
              <Clock className="size-5" />
            </div>
            <div>
              <div className="text-xs uppercase tracking-wider text-muted-foreground">Hours</div>
              <div className="font-display text-base font-bold">Open 24 Hours • 7 Days</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="bg-secondary pb-[calc(4rem+env(safe-area-inset-bottom))] text-secondary-foreground md:pb-0">
      <div className="container-x grid gap-10 py-14 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo className="h-12 w-auto" />
          <p className="mt-4 max-w-md text-sm text-white/70">
            South Texas' premier towing, recovery, crane and rigging company — proudly serving
            Laredo, Cotulla and Carrizo Springs for over 35 years.
          </p>
        </div>
        <div>
          <h3 className="font-display text-sm font-bold uppercase tracking-wider text-primary-on-dark">
            Services
          </h3>
          <ul className="mt-3 space-y-2 text-sm text-white/70">
            {SERVICES.slice(0, 6).map((s) => (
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
            Contact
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
                <span className="sr-only"> (directions, opens Google Maps)</span>
              </a>
            </li>
            <li>Open 24/7</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-x flex flex-col items-center justify-between gap-2 py-5 text-xs text-white/50 sm:flex-row">
          <div>
            © {new Date().getFullYear()} {SITE_NAME}. All rights reserved.
          </div>
          <div>Serving Laredo • Cotulla • Carrizo Springs</div>
        </div>
      </div>
    </footer>
  );
}

/** Mobile-only bottom bar: one-tap call plus directions. */
function MobileCallBar() {
  return (
    <div
      role="region"
      aria-label="Quick contact"
      className="fixed inset-x-0 bottom-0 z-50 grid grid-cols-[1fr_auto] gap-px border-t border-black/20 bg-secondary pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-8px_rgba(0,0,0,0.35)] md:hidden"
    >
      <a
        id="sticky-call"
        href={PHONE_HREF}
        className="flex h-16 items-center justify-center gap-2.5 bg-primary px-4 font-display text-lg font-bold uppercase tracking-wider text-primary-foreground"
      >
        <Phone className="size-5" /> Call {PHONE}
      </a>
      <a
        href={DIRECTIONS_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="flex h-16 flex-col items-center justify-center gap-0.5 bg-secondary px-5 text-[11px] font-bold uppercase tracking-wider text-white"
      >
        <Navigation className="size-5" /> Directions
        <span className="sr-only">(opens Google Maps)</span>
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
