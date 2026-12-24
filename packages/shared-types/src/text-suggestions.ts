/**
 * Content for the public "Artwork Specifications" page,
 * stored under WebsiteContent key "text-suggestions" and edited in Admin → Website Content.
 */
export type TextSuggestionColumn = 1 | 2 | 3;
export type TextSuggestionSection = {
  title: string;
  /** Desktop column (1–3) the section sits in; sections stack within a column. */
  column: TextSuggestionColumn;
  options: string[];
};
export type TextSuggestionsContent = {
  title: string;
  introduction: string;
  /** Sections shown under the introduction, e.g. one per product. */
  sections: TextSuggestionSection[];
};

export const DEFAULT_TEXT_SUGGESTIONS: TextSuggestionsContent = {
  title: 'Artwork Specifications',
  introduction:
    'If you would like to prepare your own artwork instead of using one of our templates, please upload a print-ready PDF file with the following elements.',
  sections: [
    {
      title: 'Memorial Cards (Flat)',
      column: 1,
      options: [
        'High-resolution PDF file for print to A5 size (148mm wide x 210mm high) in portrait format, with crop marks and 5mm of bleed. The PDF must have 1 page if it is single sided and 2 pages if it is double sided.',
      ],
    },
    {
      title: 'Memorial Cards (Folded)',
      column: 1,
      options: [
        'High-resolution PDF file for print to A5 size (148mm wide x 210mm high) in portrait format, with crop marks and 5mm of bleed. The PDF must have 4 pages, with page 1 being the front cover and page 4 being the back cover. You can also supply your PDF set up as spreads, with page 1 being the outside and page 2 being the inside.',
      ],
    },
    {
      title: 'Booklets',
      column: 2,
      options: [
        'High-resolution PDF file for print to A5 size (148mm wide x 210mm high) in portrait format, with crop marks and 5mm of bleed. Pages must flow in consecutive order, with page 1 being the front cover and the last page being the back cover. The PDF must have a multiple of 4 pages to ensure there are no blanks.',
      ],
    },
    {
      title: 'Bookmarks',
      column: 2,
      options: [
        'High-resolution PDF file for print to a trim size of 50mm x 210mm, with crop marks and 5mm of bleed. The PDF must have 1 page if it is single sided and 2 pages if it is double sided.',
      ],
    },
  ],
};
