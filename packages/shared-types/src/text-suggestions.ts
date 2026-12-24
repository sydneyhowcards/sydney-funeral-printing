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
  /** Optional extra sections shown under the introduction. */
  sections: TextSuggestionSection[];
};

export const DEFAULT_TEXT_SUGGESTIONS: TextSuggestionsContent = {
  title: 'Artwork Specifications',
  introduction: [
    'If you would like to prepare your own artwork instead of using one of our templates, please upload a print-ready PDF file.',
    'Cards and booklets should be A5 size (148mm wide x 210mm high) in portrait format, with crop marks and 5mm of bleed.',
    'Pages must be supplied in numerical order, with page 1 being the front cover and the last page being the back cover.',
    'All booklet files must have a multiple of 4 pages to ensure there are no blanks.',
    'Bookmarks have a trim size of 50 x 210mm.',
  ].join('\n\n'),
  sections: [],
};
