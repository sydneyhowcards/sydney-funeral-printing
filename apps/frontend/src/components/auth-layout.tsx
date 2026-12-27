import Link from "next/link"
import Image from "next/image"

/** Logo above the form, for every login and sign-up page. */
export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col items-center gap-12 p-6 pt-12 md:pt-20">
      <Link href="/" className="flex flex-col items-center gap-3 text-center md:flex-row">
        <Image src="/logo.png" alt="" width={120} height={100} priority className="h-20 w-auto object-contain md:h-24" />
        <span className="gotham-black text-3xl leading-tight text-[#1C75BC] md:text-5xl">Sydney Funeral <strong className="font-black">Printing</strong></span>
      </Link>
      <div className="w-full max-w-xs xl:max-w-md">{children}</div>
    </div>
  )
}
