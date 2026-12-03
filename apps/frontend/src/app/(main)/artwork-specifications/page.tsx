import Image from 'next/image';
import Link from 'next/link';

type TextSection = { title: string; options: string[] };

const LOREM_LONG =
  'Lorem ipsum dolor sit amet, consectetuer adipiscing elit. Aenean commodo ligula eget dolor. Aenean massa. Cum sociis natoque penatibus et magnis dis parturient montes, nascetur ridiculus mus. Donec quam felis, ultricies nec, pellentesque eu, pretium quis, sem. Nulla consequat massa quis enim. Donec pede justo, fringilla vel, aliquet nec, vulputate eget, arcu. In enim justo, rhoncus ut, imperdiet a, venenatis vitae, justo. Nullam dictum felis eu pede mollis pretium. Integer tincidunt. Cras dapibus. Vivamus elementum semper nisi. Aenean vulputate eleifend tellus. Aenean leo ligula, porttitor eu, consequat vitae, eleifend ac, enim. Aliquam lorem ante, dapibus in, viverra quis, feugiat a, tellus. Phasellus viverra nulla ut metus varius laoreet. Quisque rutrum. Aenean imperdiet. Etiam ultricies nisi vel augue. Curabitur ullamcorper ultricies nisi. Nam eget dui. Etiam rhoncus. Maecenas tempus, tellus eget condimentum rhoncus, sem quam semper libero, sit amet adipiscing sem neque sed ipsum. Nam quam nunc, blandit vel, luctus pulvinar, hendrerit id, lorem. Maecenas nec odio et ante tincidunt tempus. Donec vitae sapien ut libero venenatis faucibus. Nullam quis ante. Etiam sit amet orci eget eros faucibus tincidunt. Duis leo. Sed fringilla mauris sit amet nibh. Donec sodales sagittis magna. Sed consequat, leo eget bibendum sodales, augue velit cursus nunc,';

const LOREM_SHORT =
  'Lorem ipsum dolor sit amet, consectetuer adipiscing elit. Aenean commodo ligula eget dolor. Aenean massa. Cum sociis natoque penatibus et magnis dis parturient montes, nascetur ridiculus mus. Donec quam felis, ultricies nec, pellentesque eu, pretium quis, sem. Memorial Cards';

const LOREM_THANKS =
  'Aenean vulputate eleifend tellus. Aenean leo ligula, porttitor eu, consequat vitae, eleifend ac, enim. Aliquam lorem ante, dapibus in, viverra quis, feugiat a, tellus. Phasellus viverra nulla ut metus varius laoreet. Quisque rutrum. Aenean imperdiet. Etiam ultricies nisi vel augue. Curabitur ullamcorper ultricies nisi. Nam eget dui. Etiam rhoncus. Maecenas tempus, tellus eget condimentum rhoncus, sem quam semper libero, sit amet adipiscing sem neque sed ipsum. Nam quam nunc, blandit vel, luctus pulvinar, hendrerit id, lorem. Maecenas nec odio et ante tincidunt tempus. Donec vitae sapien ut libero venenatis faucibus. Nullam quis ante. Etiam sit amet orci eget eros faucibus tincidunt. Duis leo. Sed fringilla mauris sit amet nibh. Donec sodales sagittis magna. Sed consequat, leo eget bibendum sodales, augue velit cursus nunc,';

// Each inner array is one column on desktop; sections stack within a column.
const COLUMNS: TextSection[][] = [
  [{ title: 'Order of ceremony', options: [LOREM_LONG] }],
  [
    { title: 'Memorial Cards', options: [LOREM_SHORT] },
    { title: 'Bookmarks', options: [LOREM_SHORT] },
  ],
  [{ title: 'Thank you cards', options: [LOREM_THANKS, LOREM_THANKS] }],
];

export const metadata = {
  title: 'Artwork Specifications | Sydney Funeral Printing',
  description: 'Suggested text options for orders of ceremony, memorial cards, bookmarks and thank you cards.',
};

export default function ArtworkSpecificationsPage() {
  return (
    <main className="min-h-screen bg-[#E8F1F8] pb-16 text-[#1C75BC]">
      <div className="max-w-6xl mx-auto px-5 pt-6">
        <Link href="/" className="text-[#1C75BC] underline">Back to Home</Link>
      </div>
      <article className="mx-auto max-w-6xl px-5 py-10 md:px-10">
        <header className="mx-auto max-w-4xl text-center mb-14">
          <Image src="/logo.png" alt="Sydney Funeral Printing" width={150} height={125} className="mx-auto h-24 w-auto object-contain mb-10" />
          <h1 className="text-4xl md:text-6xl font-black leading-tight mb-6">
            Need help with<br />what to say?
          </h1>
          <p className="text-base md:text-lg font-medium leading-relaxed max-w-3xl mx-auto">
            Feel free to copy and paste from our suggested text options. Want to make it original? Use AI and paste your suggestion into Chat GPT or Perplexity and ask to rewrite.
          </p>
        </header>
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-3 items-start">
          {COLUMNS.map((column, columnIndex) => (
            <div key={columnIndex} className="space-y-10 min-w-0">
              {column.map(section => (
                <section key={section.title} className="space-y-4">
                  <h2 className="text-xl font-bold">{section.title}</h2>
                  {section.options.map((option, optionIndex) => (
                    <div key={optionIndex} className="text-sm md:text-base leading-loose">
                      <p>Option {optionIndex + 1}:</p>
                      <p>{option}</p>
                    </div>
                  ))}
                </section>
              ))}
            </div>
          ))}
        </div>
      </article>
    </main>
  );
}
