"use client";

import Image from "next/image";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";

const BUTTON =
  "flex items-center justify-center rounded-xl border-2 border-[#1C75BC] px-6 py-4 text-lg font-bold transition-colors";
const FOOTER_LINK = "text-white/80 underline-offset-4 transition-colors hover:text-white hover:underline";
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
            <Link href="/templates" className={`${BUTTON} bg-[#1C75BC] text-white hover:bg-[#155a8f]`}>Browse templates</Link>
            <Link href="/instant-quote" className={`${BUTTON} text-[#1C75BC] hover:bg-[#1C75BC] hover:text-white`}>Instant quote</Link>
            <Link href="/using-ai-artwork-specifications" className={`${BUTTON} text-[#1C75BC] hover:bg-[#1C75BC] hover:text-white`}>Use AI instead</Link>
          </div>
        </div>
        {/* The picture starts as the page's #E8F1F8 and ends as the panel's #163B54, so neither join shows. */}
        <Link href="/templates" aria-label="Browse templates" className="mt-6 block bg-[#163B54]">
          <Image
            src="/home/product-range.jpg"
            alt="Memorial cards, folded cards, booklets and bookmarks arranged around an open booklet"
            width={2880}
            height={1340}
            sizes="100vw"
            className="block h-auto w-full"
          />
        </Link>
      </section>

      <footer className="bg-[#163B54] text-white">
        {/* Pulled up over the empty dark strip at the bottom of the picture. */}
        <section className="container relative mx-auto -mt-[4vw] grid grid-cols-1 gap-8 px-4 pb-12 md:grid-cols-2 lg:grid-cols-[1.15fr_1.1fr_1.1fr] lg:gap-12 lg:pb-16">
          <div className="text-center md:col-span-2 lg:col-span-1 lg:text-left">
            <h2 className="text-[56px] font-light leading-none tracking-tight lg:text-[56px] xl:text-[80px]">
              <span className="block text-[1.28em] font-extrabold leading-[0.9]">48-hour</span> turnaround*
            </h2>
            <p className="mx-auto mt-5 max-w-sm text-sm leading-relaxed text-white/80 lg:mx-0">
              *Larger orders might take a little longer. Please email{" "}
              <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-white underline underline-offset-2">{CONTACT_EMAIL}</a>{" "}
              for accurate turnaround times.
            </p>
          </div>
          <div className="border-t border-white/20 pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
            <h3 className="text-2xl font-bold">Pick up from Drummoyne</h3>
            <p className="mt-2 text-lg leading-relaxed text-white/90">Monday to Friday, 9:30am to 5pm.</p>
            <p className="mt-1 leading-relaxed text-white/75">
              Park out front between 10am and 3pm, or around the corner at clearway times. An Uber or taxi can collect
              for you.
            </p>
          </div>
          <div className="border-t border-white/20 pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
            <h3 className="text-2xl font-bold">Posted by Australia Post</h3>
            <p className="mt-2 text-lg leading-relaxed text-white/90">$20 flat rate to the Sydney metro area.</p>
            <p className="mt-1 leading-relaxed text-white/75">Please allow an extra 3 to 5 days.</p>
          </div>
        </section>

        <div className="container mx-auto grid grid-cols-1 gap-10 px-4 pt-4 pb-12 sm:grid-cols-2 lg:grid-cols-[2fr_1.2fr_1.2fr_1fr] lg:pb-16">
          <div>
            <p className="text-3xl tracking-tight">
              <span className="font-light">Sydney Funeral</span> <span className="font-extrabold">Printing</span>
            </p>
            <p className="mt-4 leading-relaxed text-white/80">Need a hand? We are happy to help.</p>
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
      </footer>
    </>
  );
}
