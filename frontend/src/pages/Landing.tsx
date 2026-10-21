import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { ServicesSection } from "../components/landing/ServicesSection";
import { Faq } from "../components/landing/Faq";
import { HowItWorks } from "../components/landing/HowItWorks";
import { Button, buttonClasses } from "../components/ui/Button";
import { Container } from "../components/ui/Container";
import { Icon, type IconName } from "../components/ui/Icon";
import { Reveal } from "../components/ui/Reveal";
import { RotatingWord } from "../components/ui/RotatingWord";
import { useAuth } from "../lib/auth/AuthProvider";
import { useCities } from "../lib/hooks/useCities";
import { usePageTitle } from "../lib/hooks/usePageTitle";

/* What makes the service trustworthy, each backed by a real rule of the app. */
const TRUST: { key: string; icon: IconName }[] = [
  { key: "reviews", icon: "shield" },
  { key: "price", icon: "tag" },
  { key: "chat", icon: "chat" },
  { key: "cancel", icon: "calendar" },
];

const PRO_POINTS = ["rate", "choose", "chat", "reviews"] as const;

export function Landing() {
  const { t } = useTranslation();
  const { status } = useAuth();
  const navigate = useNavigate();
  const cityOptions = useCities();
  /* The home page: the brand alone, "M3allem.ma". */
  usePageTitle();
  /* No city until the visitor picks one: the headline then cycles through
     example cities, and the search box says "Choose a city" instead of
     showing a city the headline doesn't name. */
  const [city, setCity] = useState("");
  const cities = t("landing.cities", { returnObjects: true }) as string[];

  /* The hero search is a real form: submitting it opens the results page with
     the chosen city already in the URL, or every city if none was picked. */
  function onSearch(event: FormEvent) {
    event.preventDefault();
    navigate(city ? `/cleaners?city=${city}` : "/cleaners");
  }

  function chooseCity(slug: string) {
    setCity(slug);
  }

  return (
    <div>
      {/* ---------- hero: a photo of the moment the site is for, the search on top ----------
          A client welcoming an independent cleaner at the door. The photo
          fills the section; a dark gradient on the text side keeps the white
          text readable. In Arabic the text moves to the right, so the photo
          is mirrored to keep the people on the side without text (it holds
          no writing, so mirroring changes nothing else). */}
      {/* From laptop width the hero is as tall as the photo would be, but never
          taller than the screen minus a band, so the next section always peeks
          out and the page invites a scroll. What doesn't fit is cut from the bottom (the floor),
          never the heads. On phones the text needs the height, so the photo
          covers instead. */}
      {/* -mt-16/-mt-20: the hero slides under the sticky header (4rem, 5rem
          from laptop width), which is
          transparent here, so the photo reaches the top of the page. */}
      <section className="relative isolate -mt-16 overflow-hidden bg-ink lg:-mt-20 lg:h-[min(calc(56.25vw+5rem),calc(100svh-8rem))]">
        <img
          src="/images/hero.webp"
          srcSet="/images/hero-900.webp 900w, /images/hero.webp 1672w"
          sizes="100vw"
          alt=""
          fetchPriority="high"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-[70%_center] lg:object-[center_15%] rtl:-scale-x-100"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-r from-ink/90 via-ink/60 to-ink/10 rtl:bg-gradient-to-l"
        />
        {/* A light shade at the top, so the white header text reads on the
            bright part of the photo too. */}
        <div aria-hidden="true" className="absolute inset-x-0 top-0 -z-10 h-32 bg-gradient-to-b from-ink/60 to-transparent" />

        {/* No entrance animation up here: the first thing a visitor sees is on
            screen at once, not fading in. Sections further down still reveal
            as they scroll into view. */}
        <Container className="flex min-h-[38rem] flex-col justify-center pb-16 pt-32 sm:min-h-[42rem] sm:pb-24 sm:pt-36 lg:h-full lg:min-h-0 lg:pb-0 lg:pt-20">
          <div className="max-w-3xl">
            <p className="text-sm font-medium text-brand-100">{t("landing.badge")}</p>

            <h1 className="mt-4 font-display text-4xl font-semibold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
              {t("landing.titleBefore")}
              {/* The city on its own line: the box is as wide as the longest
                  city, so on the same line it would push a lone word down. */}
              <br />
              {/* Example cities, in turn, always: the headline says the service
                  covers several cities; the search below picks one. */}
              <RotatingWord words={cities} className="text-brand-500" />
            </h1>

            <p className="mt-5 max-w-xl text-lg text-white/80">{t("landing.subtitle")}</p>

            <form
              onSubmit={onSearch}
              className="mt-8 flex max-w-xl flex-col gap-2 rounded-card bg-surface p-2 shadow-lg sm:flex-row"
            >
              <label className="flex flex-1 items-center gap-2 px-3 text-muted">
                <Icon name="pin" className="h-5 w-5" />
                <span className="sr-only">{t("common.city")}</span>
                <select
                  className={`h-11 w-full bg-transparent focus:outline-none ${city ? "text-ink" : "text-muted"}`}
                  value={city}
                  onChange={(e) => chooseCity(e.target.value)}
                >
                  <option value="" disabled>
                    {t("landing.chooseCity")}
                  </option>
                  {cityOptions.map((option) => (
                    <option key={option.slug} value={option.slug}>
                      {option.name}
                    </option>
                  ))}
                </select>
              </label>
              <Button type="submit">
                {t("landing.search")}
                <Icon name="arrow" className="h-4 w-4" />
              </Button>
            </form>
          </div>
        </Container>
      </section>

      {/* ---------- why trust it: a forest panel, the cleaner at work and the four guarantees ---------- */}
      {/* No scroll animation here: the top of this panel is already on screen
          under the hero, and hidden until scrolled it read as an empty block. */}
      <Container className="py-16">
        <div className="grid gap-10 rounded-card bg-forest p-6 text-white sm:p-10 lg:grid-cols-2 lg:items-center lg:gap-14 lg:p-14">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-brand-500">
              <Icon name="shield" className="h-4 w-4" />
              {t("landing.trust.title")}
            </p>
            <h2 className="mt-3 font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
              {t("landing.trust.headingBefore")}{" "}
              <span className="text-brand-500">{t("landing.trust.headingHighlight")}</span>
            </h2>
            <p className="mt-4 max-w-md text-white/75">{t("landing.trust.text")}</p>
            {/* The same cleaner as in the hero, now at work: one person,
                independent, which is what the site connects you with. */}
            <img
              src="/images/why.webp"
              srcSet="/images/why-700.webp 700w, /images/why.webp 1200w"
              sizes="(min-width: 1024px) 40vw, 100vw"
              alt=""
              loading="lazy"
              className="mt-8 aspect-[4/3] w-full rounded-card object-cover"
            />
          </div>

          <ul className="space-y-6">
            {TRUST.map(({ key, icon }) => (
              <li key={key} className="flex gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-500 text-forest">
                  <Icon name={icon} className="h-6 w-6" />
                </span>
                <span>
                  <span className="block text-lg font-semibold">{t(`landing.trust.${key}.title`)}</span>
                  <span className="mt-1 block text-white/75">{t(`landing.trust.${key}.text`)}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </Container>

      {/* ---------- the two services: what each one includes ---------- */}
      <section className="border-y border-line bg-surface">
        <Container className="py-16 sm:py-20">
          <Reveal>
            <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-brand-600">
              <Icon name="sparkle" className="h-4 w-4" />
              {t("landing.services.eyebrow")}
            </p>
            <h2 className="mt-3 max-w-2xl font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
              {t("landing.services.title1")} <span className="text-brand-600">{t("landing.services.title2")}</span>{" "}
              {t("landing.services.title3")}
            </h2>
          </Reveal>
          <div className="mt-10">
            <ServicesSection />
          </div>
        </Container>
      </section>

      {/* ---------- how it works (anchor for the footer link) ---------- */}
      <section id="how" className="scroll-mt-20">
        <Container className="py-16">
          <Reveal>
            <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
              {t("landing.howItWorks")}
            </h2>
            <p className="mt-2 text-muted">{t("landing.howSubtitle")}</p>
          </Reveal>
          <div className="mt-8">
            <HowItWorks cities={cityOptions} />
          </div>
        </Container>
      </section>

      {/* ---------- for cleaners: the other side of the marketplace ----------
          Only for visitors: a logged-in client can't become a cleaner with the
          same account, and a cleaner already is one. */}
      {status === "guest" && (
        <Container className="py-16">
          <Reveal>
            {/* The portrait was shot on the panel's own green, so it sits on the
                panel's bottom edge with no visible frame. */}
            <div className="grid overflow-hidden rounded-card bg-forest text-white lg:grid-cols-[1.4fr_1fr]">
              <div className="px-6 py-10 sm:px-12 sm:py-14">
                <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-brand-500">
                  <Icon name="briefcase" className="h-4 w-4" />
                  {t("landing.pros.eyebrow")}
                </p>
                <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                  {t("landing.pros.title")}
                </h2>
                <p className="mt-4 max-w-md text-white/75">{t("landing.pros.text")}</p>
                <ul className="mt-8 grid gap-3 sm:grid-cols-2">
                  {PRO_POINTS.map((key) => (
                    <li key={key} className="flex items-start gap-3 rounded-field bg-white/5 p-4">
                      <Icon name="check" className="mt-0.5 h-5 w-5 text-brand-500" />
                      <span className="text-sm text-white/90">{t(`landing.pros.${key}`)}</span>
                    </li>
                  ))}
                </ul>
                <Link to="/register?role=provider" className={buttonClasses({ size: "lg", className: "mt-8" })}>
                  {t("landing.pros.cta")}
                  <Icon name="arrow" className="h-5 w-5" />
                </Link>
              </div>
              <div className="relative hidden lg:block">
                <img
                  src="/images/pro.webp"
                  srcSet="/images/pro-560.webp 560w, /images/pro.webp 900w"
                  sizes="30vw"
                  alt=""
                  loading="lazy"
                  className="absolute inset-x-0 bottom-0 mx-auto h-full w-auto max-w-none object-contain object-bottom"
                />
                {/* The studio backdrop is not perfectly even: its sides and top
                    fade into the panel's green, so no rectangle shows. */}
                <div aria-hidden="true" className="absolute inset-y-0 start-0 w-1/3 bg-gradient-to-r from-forest to-transparent rtl:bg-gradient-to-l" />
                <div aria-hidden="true" className="absolute inset-y-0 end-0 w-1/3 bg-gradient-to-l from-forest to-transparent rtl:bg-gradient-to-r" />
                <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1/4 bg-gradient-to-b from-forest to-transparent" />
              </div>
            </div>
          </Reveal>
        </Container>
      )}

      {/* ---------- questions (anchor for the footer link): the big two-tone
          title across the top, then a client booking from her sofa beside
          the answers ---------- */}
      <section id="faq" className="scroll-mt-20">
        <Container className="pb-20">
          <Reveal>
            <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-brand-600">
              <Icon name="sparkle" className="h-4 w-4" />
              {t("landing.faq.eyebrow")}
            </p>
            <h2 className="mt-3 max-w-3xl font-display text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
              {t("landing.faq.title1")} <span className="text-brand-600">{t("landing.faq.title2")}</span>
              <br />
              <span className="text-brand-600">{t("landing.faq.title3")}</span> {t("landing.faq.title4")}
            </h2>
          </Reveal>

          <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-14">
            {/* The list sets the row's height; the photo fills that frame. */}
            <div className="relative hidden lg:block">
              <img
                src="/images/faq.webp"
                srcSet="/images/faq-560.webp 560w, /images/faq.webp 900w"
                sizes="(min-width: 1024px) 45vw, 100vw"
                alt=""
                loading="lazy"
                className="absolute inset-0 h-full w-full rounded-card object-cover object-[center_25%]"
              />
            </div>
            <Faq />
          </div>
        </Container>
      </section>
    </div>
  );
}
