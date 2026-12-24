import Image from 'next/image';
import { TextSuggestionsContent } from '@sfp/shared-types';

/** Renders the "Artwork Specifications" page. Shared by the public page and the admin preview. */
export function TextSuggestions({ content }: { content: TextSuggestionsContent }) {
  const columns = ([1, 2, 3] as const)
    .map(column => content.sections.filter(section => section.column === column))
    .filter(column => column.length > 0);

  return (
    <article className="mx-auto max-w-6xl px-5 py-10 md:px-10 text-[#1C75BC]">
      <header className="mx-auto max-w-4xl text-center mb-14">
        <Image src="/logo.png" alt="Sydney Funeral Printing" width={150} height={125} className="mx-auto h-24 w-auto object-contain mb-10" />
        <h1 className="text-4xl md:text-6xl font-black leading-tight mb-6 whitespace-pre-line">{content.title}</h1>
        {content.introduction && (
          <p className="text-base md:text-lg font-medium leading-relaxed max-w-3xl mx-auto whitespace-pre-line">
            {content.introduction}
          </p>
        )}
      </header>
      <div className={`grid gap-10 md:grid-cols-2 items-start ${columns.length > 2 ? "lg:grid-cols-3" : ""}`}>
        {columns.map((column, columnIndex) => (
          <div key={columnIndex} className="space-y-10 min-w-0">
            {column.map((section, sectionIndex) => (
              <section key={sectionIndex} className="space-y-4">
                <h2 className="text-xl font-bold">{section.title}</h2>
                {section.options.map((option, optionIndex) => (
                  <div key={optionIndex} className="text-sm md:text-base leading-loose">
                    {section.options.length > 1 && <p>Option {optionIndex + 1}:</p>}
                    <p className="whitespace-pre-line break-words">{option}</p>
                  </div>
                ))}
              </section>
            ))}
          </div>
        ))}
      </div>
    </article>
  );
}
