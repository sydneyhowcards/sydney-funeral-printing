"use client";

import Link from "next/link";
import { useAuth } from "@/context/AuthContext";

const BUTTON =
  "flex items-center justify-center rounded-xl border-2 border-[#1C75BC] px-6 py-4 text-lg font-bold transition-colors";
const FOOTER_LINK = "text-white underline-offset-4 hover:underline";
const DELIVERY_COLUMN =
  "text-balance border-t border-white/20 pt-6 text-center font-light leading-relaxed xl:text-lg xl:leading-relaxed lg:flex lg:min-h-full lg:flex-col lg:justify-center lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8";
// The product picture's own background, top to bottom, so the blend carries on either side of it.
const PICTURE_BLEND = `linear-gradient(${[
  "#E8F1F8", "#E5EFF7", "#DCEAF3", "#CEE2EE", "#BFD9E9", "#B0D1E4", "#A2C8DF",
  "#93C0D9", "#85B7D4", "#79AECD", "#6EA5C4", "#649BBC", "#5A92B4", "#4F88AB",
  "#467EA1", "#3C7294", "#346686", "#2B5977", "#224D69", "#1B425C", "#163B54",
].join(", ")})`;
const CONTACT_EMAIL = "james@sydneyfuneralprinting.com.au";

const PRODUCT_LINKS = [
  { href: "/pricing?type=flat-a5-cards", label: "Memorial Cards (Flat)" },
  { href: "/pricing?type=folded-a5-cards", label: "Memorial Cards (Folded)" },
  { href: "/pricing?type=booklets", label: "Booklets" },
  { href: "/pricing?type=bookmarks", label: "Bookmarks" },
];
const HELP_LINKS = [
  { href: "/templates", label: "Browse templates" },
  { href: "/instant-quote", label: "Instant quote" },
  { href: "/artwork-specifications", label: "Artwork specifications" },
  { href: "/using-ai-artwork-specifications", label: "Using AI" },
];

function FooterColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="font-bold text-white">{title}</h2>
      <ul className="mt-4 space-y-3">{children}</ul>
    </div>
  );
}

/** Everything on the front page below the four product pictures. */
export function HomeLowerSection() {
  const { user, logout } = useAuth();

  return (
    <>
      <section>
        <div className="container mx-auto px-4 pt-2 text-center">
          <h2 className="text-4xl font-light tracking-tight text-[#1C75BC] lg:text-5xl">
            Begin with a <span className="font-extrabold">beautiful design</span>
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg leading-relaxed text-slate-600">
            Choose a template, then add your own photos and words.
          </p>
          <div className="mx-auto mt-8 grid max-w-4xl grid-cols-1 gap-4 md:grid-cols-3">
            <Link href="/templates" prefetch className={`${BUTTON} bg-[#1C75BC] text-white hover:bg-[#155a8f]`}>Browse templates</Link>
            <Link href="/instant-quote" className={`${BUTTON} text-[#1C75BC] hover:bg-[#1C75BC] hover:text-white`}>Instant quote</Link>
            <Link href="/using-ai-artwork-specifications" className={`${BUTTON} text-[#1C75BC] hover:bg-[#1C75BC] hover:text-white`}>Use AI instead</Link>
          </div>
        </div>
        {/* The blend starts as the page's #E8F1F8 and ends as the panel's #163B54, so neither join shows. */}
        <Link href="/templates" prefetch aria-label="Browse templates" className="mt-6 block overflow-hidden" style={{ backgroundImage: PICTURE_BLEND }}>
          <div className="container mx-auto md:px-4">
            {/* Wider than its column so the products, not the picture's empty edges, line up with the four photos above. */}
            {/* Ready-made sizes, not next/image: the live server's on-demand resizer hung on this picture. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/home/new-product-range-1920.webp"
              srcSet={[828, 1200, 1920, 2880].map((w) => `/home/new-product-range-${w}.webp ${w}w`).join(", ")}
              sizes="(min-width: 1536px) 1745px, 100vw"
              alt="Memorial cards, folded cards, booklets and bookmarks arranged around an open booklet"
              width={2880}
              height={1340}
              loading="lazy"
              className="block h-auto w-full md:-ml-[8.4%] md:w-[116%] md:max-w-none"
            />
          </div>
        </Link>
      </section>

      <footer className="flow-root bg-[#163B54] text-white">
        {/* Pulled up over the empty dark strip at the bottom of the picture. */}
        <section className="container relative mx-auto -mt-[3.5vw] 2xl:-mt-20 grid max-w-[1300px] grid-cols-1 gap-7 px-4 pb-12 md:grid-cols-2 lg:grid-cols-[auto_1fr_1fr] lg:items-center lg:gap-8">
          <div className="text-center md:col-span-2 lg:col-span-1">
            <h2 className="text-[60px] font-light leading-none tracking-tight lg:text-[60px] xl:text-[84px]">
              <span className="block text-[1.2em] font-extrabold leading-[0.9]">48-hour</span> turnaround*
            </h2>
            <p className="mt-4 text-balance text-xs leading-relaxed text-white/90 lg:max-w-[320px] xl:text-[11.5px] xl:max-w-none xl:whitespace-nowrap">
              *Larger orders may take longer. Please email{" "}
              <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-white underline underline-offset-2">{CONTACT_EMAIL}</a>
            </p>
          </div>
          <div className={DELIVERY_COLUMN}>
            <p>
              <strong className="font-extrabold">Pick up from Drummoyne</strong>{" "}
              <span className="whitespace-nowrap">176 Victoria Road,</span> Drummoyne 2047. Monday to Friday, 9:30am to
              5pm. Park out front between 10am and 3pm, or around the corner at clearway times. An Uber or taxi can
              collect for you.
            </p>
          </div>
          <div className={DELIVERY_COLUMN}>
            <p>
              <strong className="font-extrabold">Posted by Australia Post</strong> We strongly recommend pick up in
              person, but if you have time we can post to you. $20 flat rate to the Sydney metro area. Please allow an
              extra 3 to 5 days.
            </p>
          </div>
        </section>

        <div className="bg-black">
          <div className="container mx-auto grid grid-cols-1 gap-10 px-4 py-12 sm:grid-cols-2 lg:grid-cols-[2fr_1.2fr_1.2fr_1fr] lg:pb-16">
            <div>
              <p className="text-3xl tracking-tight">
                <span className="font-light">Sydney Funeral</span> <span className="font-extrabold">Printing</span>
              </p>
              <p className="mt-4 leading-relaxed text-white">Need a hand? We are happy to help.</p>
              <a href={`mailto:${CONTACT_EMAIL}`} className="mt-1 inline-block break-all font-semibold underline-offset-4 hover:underline">
                {CONTACT_EMAIL}
              </a>
            </div>
            <FooterColumn title="Our printing">
              {PRODUCT_LINKS.map(({ href, label }) => (
                <li key={href}><Link href={href} className={FOOTER_LINK}>{label}</Link></li>
              ))}
            </FooterColumn>
            <FooterColumn title="Planning your order">
              {HELP_LINKS.map(({ href, label }) => (
                <li key={href}><Link href={href} className={FOOTER_LINK}>{label}</Link></li>
              ))}
            </FooterColumn>
            <FooterColumn title="Your account">
              {user ? (
                <>
                  <li><Link href="/my-designs" className={FOOTER_LINK}>My designs</Link></li>
                  <li><button type="button" onClick={() => logout()} className={`cursor-pointer ${FOOTER_LINK}`}>Log out</button></li>
                </>
              ) : (
                <>
                  <li><Link href="/login" className={FOOTER_LINK}>Log in</Link></li>
                  <li><Link href="/register" className={FOOTER_LINK}>Create an account</Link></li>
                </>
              )}
            </FooterColumn>
          </div>
        </div>
      </footer>
    </>
  );
}
