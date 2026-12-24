"use client";
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { TextSuggestionsContent, DEFAULT_TEXT_SUGGESTIONS } from '@sfp/shared-types';
import { TextSuggestions } from '@/components/TextSuggestions';
import { getTextSuggestions } from '@/lib/text-suggestions-api';

export default function ArtworkSpecificationsPage() {
  const [content, setContent] = useState<TextSuggestionsContent>(DEFAULT_TEXT_SUGGESTIONS);
  useEffect(() => {
    let active = true;
    getTextSuggestions()
      .then(value => { if (active) setContent(value); })
      .catch(() => { /* Default text stays visible if the API is offline. */ });
    return () => { active = false; };
  }, []);

  return (
    <main className="min-h-screen bg-[#E8F1F8] pb-16">
      <TextSuggestions content={content} />
      <div className="max-w-6xl mx-auto px-5 text-center">
        <Link href="/" className="text-[#1C75BC] underline">Back to Home</Link>
      </div>
    </main>
  );
}
