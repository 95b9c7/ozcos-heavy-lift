/**
 * All page copy, in English and Spanish. The home page (src/components/
 * HomePage.tsx) renders whichever language its route passes in:
 * "/" is English, "/es" is Spanish.
 *
 * To change wording, edit both languages. The Spanish copy should be
 * reviewed by a native speaker before launch.
 */
import { DEFAULT_DESCRIPTION, DEFAULT_TITLE, OG_IMAGE, SHORT_NAME, SITE_NAME } from "./site";

export type Lang = "en" | "es";

export const PHONE = "(956) 724-3549";

const en = {
  lang: "en" as Lang,
  /** Intl locale for dates. */
  locale: "en-US",
  path: "/",
  meta: {
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    ogLocale: "en_US",
    ogImageAlt: OG_IMAGE.alt,
  },
  /** Link to the other language, labeled in that language. */
  switcher: { short: "ES", full: "Español", hrefLang: "es" },
  skipLink: "Skip to main content",
  topBar: {
    region: "Dispatch information",
    dispatch: "24/7 Emergency Dispatch",
    cities: "Laredo • Cotulla • Carrizo Springs",
  },
  nav: {
    home: `${SITE_NAME} home`,
    main: "Main",
    mobile: "Mobile",
    menu: "Menu",
    callNow: "Call Now",
    links: [
      { href: "#services", label: "Services" },
      { href: "#fleet", label: "Fleet" },
      { href: "#area", label: "Service Area" },
      { href: "#about", label: "About" },
      { href: "#contact", label: "Contact" },
    ],
  },
  hero: {
    imageAlt: `${SITE_NAME} fleet of heavy duty towing and recovery trucks`,
    badge: "35+ Years • South Texas",
    titleBefore: "South Texas' Premier ",
    titleHighlight: "Crane & Towing",
    titleAfter: " Company",
    intro:
      "Providing emergency towing, heavy recovery, crane services and rigging solutions across Laredo, Cotulla and Carrizo Springs for over 35 years.",
    call: "Call",
    request: "Request Service",
    stats: [
      { k: "35+", v: "Years Experience" },
      { k: "24/7", v: "Fast Response" },
      { k: "Heavy & Light", v: "Duty Services" },
      { k: "South TX", v: "Service Area" },
    ],
  },
  trust: ["Licensed & Insured", "24/7 Dispatch", "Modern Fleet", "Safety Focused"],
  services: {
    eyebrow: "What We Do",
    title: "Heavy Duty Services",
    subtitle: `From a single car tow to a full rotator recovery — ${SHORT_NAME} handles it all with the equipment and crew to back it up.`,
    callNow: "Call Now",
    catalogName: "Towing, Recovery & Crane Services",
    /** Same order as the icons in HomePage.tsx. */
    items: [
      {
        title: "Emergency Towing",
        desc: "24/7 rapid response towing whenever and wherever you need us.",
      },
      {
        title: "Heavy Duty Towing",
        desc: "Commercial trucks, buses, equipment and full fleet vehicles.",
      },
      { title: "Light Duty Towing", desc: "Cars, pickups, SUVs and small commercial vehicles." },
      {
        title: "Recovery & Wrecking",
        desc: "Professional recovery operations for the most difficult situations.",
      },
      {
        title: "Crane & Rigging",
        desc: "Lifting, moving and rigging of heavy industrial equipment.",
      },
      { title: "Accident Recovery", desc: "Fast, safe and discreet accident scene recovery." },
      {
        title: "Winch-Out Services",
        desc: "Mud, sand, off-road and difficult terrain recoveries.",
      },
      {
        title: "Rollover Recovery",
        desc: "Specialized equipment and experienced rollover operators.",
      },
    ],
  },
  why: {
    eyebrow: `Why ${SHORT_NAME}`,
    line1: "Built On ",
    line1Highlight: "Experience.",
    line2: "Driven By ",
    line2Highlight: "Trust.",
    body: "Three and a half decades of doing the job right — from routine tows to the toughest commercial recoveries on the road. When South Texas calls, we roll.",
    points: [
      { k: "35+", v: "Years of Experience" },
      { k: "South TX", v: "Trusted Across The Region" },
      { k: "Pro", v: "Professional Operators" },
      { k: "Modern", v: "Equipment Fleet" },
      { k: "Fast", v: "Emergency Response" },
      { k: "Safety", v: "Focused Operations" },
    ],
  },
  fleet: {
    eyebrow: "The Iron",
    title: "Fleet & Equipment",
    subtitle: "A modern, well-maintained fleet ready to roll the moment you call.",
    badge: "In Fleet",
    /** Same order as the photos in HomePage.tsx. */
    items: [
      {
        title: "Heavy Wreckers",
        desc: "Class 8 wreckers built for the biggest jobs.",
        alt: "Orozco's heavy wrecker parked on a highway shoulder behind safety cones",
      },
      {
        title: "Rotator Trucks",
        desc: "Hydraulic rotators for complex recoveries.",
        alt: "Orozco's rotator lifting an overturned dump truck back onto its wheels",
      },
      {
        title: "Flatbeds",
        desc: "Damage-free transport for any vehicle.",
        alt: "Orozco's boom truck and trailer clearing burned wreckage from a roadway",
      },
      {
        title: "Mobile Cranes",
        desc: "Industrial lifting and rigging capability.",
        alt: "Orozco's crane lifting a motor grader onto a trailer while crew members guide the load",
      },
      {
        title: "Recovery Equipment",
        desc: "Air cushions, winches and specialty rigging.",
        alt: "Two Orozco's wreckers recovering overturned construction equipment",
      },
      {
        title: "Rigging Equipment",
        desc: "Certified hardware for safe heavy lifts.",
        alt: "Rigging chains lifting a damaged truck chassis beside an Orozco's wrecker",
      },
    ],
  },
  area: {
    eyebrow: "Where We Roll",
    title: "Serving South Texas",
    subtitle:
      "We proudly serve South Texas with rapid response towing, recovery, crane and rigging services.",
    cities: [
      { name: "Laredo, TX", desc: "Main office & 24/7 dispatch hub" },
      { name: "Cotulla, TX", desc: "Rapid response on I-35 corridor" },
      { name: "Carrizo Springs, TX", desc: "Oilfield & commercial recovery" },
    ],
    mapTitle: `${SITE_NAME} service area map`,
    /** Google Maps interface language (hl parameter). */
    mapLang: "en",
    directions: "Get Directions",
    opensMaps: "(opens Google Maps)",
  },
  reviews: {
    eyebrow: "Customer Reviews",
    title: `See Why Customers Choose ${SHORT_NAME}`,
    subtitle: (rating: string, count: number) =>
      `${rating} stars on Google · ${count}+ reviews from customers across South Texas.`,
    badge: "Google Review",
    anonymous: "Google Customer",
    srPrefix: (n: number, total: number, rating: number) =>
      `Review ${n} of ${total}, ${rating} out of 5 stars: `,
    previous: "Previous review",
    next: "Next review",
    choose: "Choose a review",
    item: (n: number) => `Review ${n}`,
    viewOnGoogle: "View on Google Maps",
    readAll: "Read all reviews on Google",
    opensGoogle: "(opens Google Maps)",
    liveNotice: "Reviews from Google Maps. Google picks and orders the reviews shown.",
  },
  emergency: {
    eyebrow: "24 / 7 Emergency",
    title: "Need Immediate Assistance?",
    body: "Our dispatch is standing by. One call gets the right truck, the right crew and the fastest response in South Texas.",
    request: "Request Service",
  },
  about: {
    eyebrow: `About ${SHORT_NAME}`,
    titleBefore: "There Is A ",
    titleHighlight: "Difference.",
    body: `${SITE_NAME} has proudly served South Texas for more than 35 years, providing dependable towing, recovery, crane and rigging services. Our commitment to safety, professionalism and rapid response has earned the trust of customers throughout Laredo, Cotulla, Carrizo Springs and surrounding communities.`,
    points: ["Commercial Expertise", "Industrial Equipment", "Safety First", "Local & Trusted"],
    years: "Years Strong",
  },
  contact: {
    eyebrow: "Get In Touch",
    title: "Request Service",
    subtitle:
      "Call our 24/7 dispatch for emergencies, service requests and quotes. One call gets the right truck and crew on the way.",
    dispatch: "24/7 Dispatch",
    office: "Main Office",
    directions: "Get Directions",
    hours: "Hours",
    hoursValue: "Open 24 Hours • 7 Days",
  },
  footer: {
    blurb:
      "South Texas' premier towing, recovery, crane and rigging company — proudly serving Laredo, Cotulla and Carrizo Springs for over 35 years.",
    services: "Services",
    contact: "Contact",
    directionsSr: " (directions, opens Google Maps)",
    open: "Open 24/7",
    rights: "All rights reserved.",
    serving: "Serving Laredo • Cotulla • Carrizo Springs",
  },
  callBar: { region: "Quick contact", call: "Call", directions: "Directions" },
  globeLogoAlt: "Laredo Orozco's Crane & Towing",
};

export type Content = typeof en;

const es: Content = {
  lang: "es",
  locale: "es-US",
  path: "/es",
  meta: {
    title: `${SITE_NAME} | Grúas 24/7 en Laredo, TX`,
    description:
      "Servicio de grúas 24/7: arrastre pesado y ligero, rescate de vehículos, grúa industrial y maniobras en Laredo, Cotulla y Carrizo Springs, TX. Más de 35 años en el sur de Texas. Llame al (956) 724-3549.",
    ogLocale: "es_US",
    ogImageAlt: `${SITE_NAME}: grúas de arrastre pesado, rescate y grúa industrial en Laredo, TX. ${PHONE}`,
  },
  switcher: { short: "EN", full: "English", hrefLang: "en" },
  skipLink: "Saltar al contenido principal",
  topBar: {
    region: "Información de despacho",
    dispatch: "Despacho de emergencia 24/7",
    cities: "Laredo • Cotulla • Carrizo Springs",
  },
  nav: {
    home: `${SITE_NAME}, inicio`,
    main: "Principal",
    mobile: "Móvil",
    menu: "Menú",
    callNow: "Llame ahora",
    links: [
      { href: "#services", label: "Servicios" },
      { href: "#fleet", label: "Flotilla" },
      { href: "#area", label: "Área de servicio" },
      { href: "#about", label: "Nosotros" },
      { href: "#contact", label: "Contacto" },
    ],
  },
  hero: {
    imageAlt: `Flotilla de grúas de arrastre pesado y rescate de ${SITE_NAME}`,
    badge: "Más de 35 años • Sur de Texas",
    titleBefore: "La empresa líder de ",
    titleHighlight: "grúas y arrastre",
    titleAfter: " del sur de Texas",
    intro:
      "Servicio de grúas de emergencia, rescate de vehículos pesados, grúa industrial y maniobras en Laredo, Cotulla y Carrizo Springs desde hace más de 35 años.",
    call: "Llame al",
    request: "Solicitar servicio",
    stats: [
      { k: "35+", v: "Años de experiencia" },
      { k: "24/7", v: "Respuesta rápida" },
      { k: "Pesado y ligero", v: "Todo tipo de servicio" },
      { k: "Sur de TX", v: "Área de servicio" },
    ],
  },
  trust: ["Con licencia y seguro", "Despacho 24/7", "Flotilla moderna", "Seguridad ante todo"],
  services: {
    eyebrow: "Lo que hacemos",
    title: "Servicios de trabajo pesado",
    subtitle: `Desde el arrastre de un auto hasta el rescate con rotator: ${SHORT_NAME} lo hace todo, con el equipo y el personal para respaldarlo.`,
    callNow: "Llame ahora",
    catalogName: "Servicios de grúa, rescate y grúa industrial",
    items: [
      {
        title: "Grúas de emergencia",
        desc: "Respuesta rápida las 24 horas, cuando y donde nos necesite.",
      },
      {
        title: "Arrastre pesado",
        desc: "Tractocamiones, autobuses, maquinaria y vehículos de flotilla.",
      },
      {
        title: "Arrastre ligero",
        desc: "Autos, pickups, SUVs y vehículos comerciales pequeños.",
      },
      {
        title: "Rescate y recuperación",
        desc: "Operaciones de rescate profesionales para las situaciones más difíciles.",
      },
      {
        title: "Grúa industrial y maniobras",
        desc: "Levantamiento, traslado y maniobras de maquinaria industrial pesada.",
      },
      {
        title: "Rescate en accidentes",
        desc: "Retiro de vehículos accidentados rápido, seguro y discreto.",
      },
      {
        title: "Servicio de malacate",
        desc: "Rescates en lodo, arena, fuera de camino y terreno difícil.",
      },
      {
        title: "Rescate de volcaduras",
        desc: "Equipo especializado y operadores con experiencia en volcaduras.",
      },
    ],
  },
  why: {
    eyebrow: `Por qué ${SHORT_NAME}`,
    line1: "Construidos con ",
    line1Highlight: "experiencia.",
    line2: "Impulsados por la ",
    line2Highlight: "confianza.",
    body: "Más de tres décadas haciendo bien el trabajo, desde arrastres de rutina hasta los rescates comerciales más difíciles en carretera. Cuando el sur de Texas llama, salimos.",
    points: [
      { k: "35+", v: "Años de experiencia" },
      { k: "Sur de TX", v: "La confianza de la región" },
      { k: "Pro", v: "Operadores profesionales" },
      { k: "Moderna", v: "Flotilla de equipo" },
      { k: "Rápida", v: "Respuesta de emergencia" },
      { k: "Seguridad", v: "En cada operación" },
    ],
  },
  fleet: {
    eyebrow: "Nuestro equipo",
    title: "Flotilla y equipo",
    subtitle: "Una flotilla moderna y bien mantenida, lista para salir en cuanto usted llame.",
    badge: "En flotilla",
    items: [
      {
        title: "Grúas pesadas",
        desc: "Grúas clase 8 para los trabajos más grandes.",
        alt: "Grúa pesada de Orozco's estacionada en el acotamiento de la carretera detrás de conos de seguridad",
      },
      {
        title: "Grúas rotator",
        desc: "Rotators hidráulicos para rescates complejos.",
        alt: "Rotator de Orozco's levantando un camión de volteo volcado",
      },
      {
        title: "Plataformas",
        desc: "Traslado sin daños para cualquier vehículo.",
        alt: "Camión con pluma y remolque de Orozco's retirando restos quemados de la carretera",
      },
      {
        title: "Grúas móviles",
        desc: "Capacidad de levantamiento y maniobras industriales.",
        alt: "Grúa de Orozco's subiendo una motoniveladora a un remolque mientras el personal guía la carga",
      },
      {
        title: "Equipo de rescate",
        desc: "Bolsas de aire, malacates y aparejos especiales.",
        alt: "Dos grúas de Orozco's rescatando maquinaria de construcción volcada",
      },
      {
        title: "Equipo de maniobras",
        desc: "Herrajes certificados para levantamientos pesados seguros.",
        alt: "Cadenas levantando el chasís dañado de un camión junto a una grúa de Orozco's",
      },
    ],
  },
  area: {
    eyebrow: "Dónde trabajamos",
    title: "Al servicio del sur de Texas",
    subtitle:
      "Con orgullo damos servicio al sur de Texas con grúas de respuesta rápida, rescate, grúa industrial y maniobras.",
    cities: [
      { name: "Laredo, TX", desc: "Oficina principal y despacho 24/7" },
      { name: "Cotulla, TX", desc: "Respuesta rápida en el corredor de la I-35" },
      { name: "Carrizo Springs, TX", desc: "Rescate petrolero y comercial" },
    ],
    mapTitle: `Mapa del área de servicio de ${SITE_NAME}`,
    mapLang: "es",
    directions: "Cómo llegar",
    opensMaps: "(abre Google Maps)",
  },
  reviews: {
    eyebrow: "Opiniones de clientes",
    title: `Por qué los clientes eligen a ${SHORT_NAME}`,
    subtitle: (rating: string, count: number) =>
      `${rating} estrellas en Google · más de ${count} reseñas de clientes de todo el sur de Texas.`,
    badge: "Reseña de Google",
    anonymous: "Cliente de Google",
    srPrefix: (n: number, total: number, rating: number) =>
      `Reseña ${n} de ${total}, ${rating} de 5 estrellas: `,
    previous: "Reseña anterior",
    next: "Reseña siguiente",
    choose: "Elegir una reseña",
    item: (n: number) => `Reseña ${n}`,
    viewOnGoogle: "Ver en Google Maps",
    readAll: "Leer todas las reseñas en Google",
    opensGoogle: "(abre Google Maps)",
    liveNotice:
      "Reseñas de Google Maps en su idioma original. Google elige y ordena las reseñas que se muestran.",
  },
  emergency: {
    eyebrow: "Emergencias 24/7",
    title: "¿Necesita ayuda inmediata?",
    body: "Nuestro despacho está listo. Con una sola llamada le enviamos la grúa correcta, el personal adecuado y la respuesta más rápida del sur de Texas.",
    request: "Solicitar servicio",
  },
  about: {
    eyebrow: `Sobre ${SHORT_NAME}`,
    titleBefore: "Hay una ",
    titleHighlight: "diferencia.",
    body: `${SITE_NAME} ha servido con orgullo al sur de Texas por más de 35 años con servicios confiables de grúas de arrastre, rescate, grúa industrial y maniobras. Nuestro compromiso con la seguridad, el profesionalismo y la respuesta rápida nos ha ganado la confianza de clientes en Laredo, Cotulla, Carrizo Springs y comunidades cercanas.`,
    points: [
      "Experiencia comercial",
      "Equipo industrial",
      "Seguridad ante todo",
      "Locales y de confianza",
    ],
    years: "Años de trayectoria",
  },
  contact: {
    eyebrow: "Contáctenos",
    title: "Solicitar servicio",
    subtitle:
      "Llame a nuestro despacho 24/7 para emergencias, servicios y cotizaciones. Con una sola llamada, la grúa y el personal adecuados van en camino.",
    dispatch: "Despacho 24/7",
    office: "Oficina principal",
    directions: "Cómo llegar",
    hours: "Horario",
    hoursValue: "Abierto 24 horas • 7 días",
  },
  footer: {
    blurb:
      "La empresa líder de grúas de arrastre, rescate, grúa industrial y maniobras del sur de Texas, con orgullo al servicio de Laredo, Cotulla y Carrizo Springs por más de 35 años.",
    services: "Servicios",
    contact: "Contacto",
    directionsSr: " (cómo llegar, abre Google Maps)",
    open: "Abierto 24/7",
    rights: "Todos los derechos reservados.",
    serving: "Al servicio de Laredo • Cotulla • Carrizo Springs",
  },
  callBar: { region: "Contacto rápido", call: "Llamar", directions: "Cómo llegar" },
  globeLogoAlt: "Laredo Orozco's Crane & Towing",
};

export const CONTENT: Record<Lang, Content> = { en, es };
