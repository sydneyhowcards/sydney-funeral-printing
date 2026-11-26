"use client";
import { useState } from 'react';
import { ArtworkContent } from '@sfp/shared-types';
import Image from 'next/image';
import { normalizeUploadUrl } from '@/lib/image-url';
export function ArtworkGuidance({ content }: { content: ArtworkContent }) {
  const [copied, setCopied] = useState<number | null>(null);
  const [copyError, setCopyError] = useState('');
  async function copy(index: number) {
    try { await navigator.clipboard.writeText(content.sections[index].blocks.slice(1).map(block => block.text).join('\n\n')); setCopied(index); setCopyError(''); }
    catch { setCopyError('Select the instructions below and copy them manually.'); }
  }
  return <article className="mx-auto max-w-6xl px-5 py-10 md:px-10 text-[#1C75BC]">
    <header className="mx-auto max-w-4xl text-center space-y-5 mb-12">
      <Image src="/logo.png" alt="Sydney Funeral Printing" width={150} height={125} className="mx-auto h-24 w-auto object-contain" />
      <h1 className="text-3xl md:text-5xl font-black leading-tight">{content.title}</h1>
      {content.introduction.map((text, index) => <p key={index} className="text-base md:text-lg leading-relaxed">{text}</p>)}
    </header>
    <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-[1fr_1fr_0.9fr] items-start">
      {content.sections.map((section, index) => <section key={index} className="space-y-5 min-w-0">
        <h2 className="text-xl font-bold">{section.title}</h2>
        {section.blocks.map((block, blockIndex) => <p key={blockIndex} className={`whitespace-pre-line text-sm md:text-base leading-relaxed ${block.example ? 'text-red-600' : 'text-slate-700'}`}>{block.text}</p>)}
        <button type="button" onClick={() => copy(index)} className="rounded-lg border border-[#1C75BC] px-4 py-2 font-semibold text-sm hover:bg-white">{copied === index ? 'Instructions copied' : 'Copy AI instructions'}</button>
        <p className="font-medium text-sm">{section.imageCaption}</p>
        {/* Content-managed external image hosts do not require a new Next build. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={normalizeUploadUrl(section.imageUrl)} alt={section.imageAlt} className="w-full h-auto object-contain" loading="lazy" />
      </section>)}
      <aside className="bg-[#1C75BC] text-white p-6 rounded-lg md:col-span-2 lg:col-span-1 space-y-5">
        <h2 className="text-xl font-bold">{content.specificationsTitle}</h2>
        <p className="whitespace-pre-line text-base leading-relaxed">{content.specifications}</p>
      </aside>
    </div>
    <p role="status" className="mt-5">{copyError}</p>
  </article>;
}
