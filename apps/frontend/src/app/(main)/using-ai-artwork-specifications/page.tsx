"use client";
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArtworkContent, DEFAULT_ARTWORK_CONTENT } from '@sfp/shared-types';
import { ArtworkGuidance } from '@/components/ArtworkGuidance';
import { getArtworkContent } from '@/lib/artwork-content-api';
export default function ArtworkSpecificationsPage() {
  const [content, setContent] = useState<ArtworkContent>(DEFAULT_ARTWORK_CONTENT);
  useEffect(() => { let active = true; getArtworkContent().then(value => { if (active) setContent(value); }).catch(() => { /* Published defaults remain available if the API is offline. */ }); return () => { active = false; }; }, []);
  return <main className="min-h-screen bg-[#E8F1F8] pb-12"><div className="max-w-6xl mx-auto px-5 pt-6"><Link href="/" className="text-[#1C75BC] underline">Back to Home</Link></div><ArtworkGuidance content={content} /></main>;
}
