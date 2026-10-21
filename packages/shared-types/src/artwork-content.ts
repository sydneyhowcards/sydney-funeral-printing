export type ArtworkBlock = { text: string; example: boolean };
export type ArtworkSection = { title: string; blocks: ArtworkBlock[]; imageUrl: string; imageAlt: string; imageCaption: string };
export type ArtworkContent = { title: string; introduction: string[]; sections: ArtworkSection[]; specificationsTitle: string; specifications: string };
const remembrance = "Jane will always be remembered for her kindness, warmth, and the love she shared with those around her. Her gentle spirit and beautiful smile touched many lives and will never be forgotten. Though deeply missed, Jane's memory will live on in the hearts of her family and friends forever.";
const guidance = "Copy and paste the following black and red text into a new document. Replace all the red text with your own details and choose your own theme. Include a photo of your loved one with these instructions. Carefully check all information and imagery is correct before uploading your final design.";
const block = (text: string, example = false): ArtworkBlock => ({ text, example });
export const DEFAULT_ARTWORK_CONTENT: ArtworkContent = {
  title: 'Using AI & Artwork Specifications',
  introduction: [
    'Currently the best free AI options we have found work with ChatGPT. AI can produce artwork with 2 sides and if you upload one photo, you can get some amazing results.',
    'You can copy and paste the following instructions for Memorial Cards and Bookmarks only (as both have 2 sides). If you would like to prepare your own artwork for any other products please prepare your artwork to the following specifications before you upload:',
  ],
  sections: [
    { title: 'Memorial Card AI instructions', imageUrl: '/artwork/memorial-card-example.jpg', imageAlt: 'Example of a two-sided beach-themed memorial card', imageCaption: 'You should end up with something like this:', blocks: [
      block(guidance), block('Create a memorial card with the attached photo for:'), block('Jane Batchelor 1971-2026', true),
      block('Make A5 images next to each other for front and back of the card in portrait format. This will make a final image size of 297mm wide x 210mm high in landscape format suitable for commercial print. Keep all text at least 8mm from all edges and omit any borders.'),
      block('Make the theme of the card on both sides:'), block('Australian Beach', true), block('Use the following text:'), block(remembrance, true),
    ] },
    { title: 'Bookmark AI instructions', imageUrl: '/artwork/bookmark-example.jpg', imageAlt: 'Example of the front and back of a gardening-themed memorial bookmark', imageCaption: 'You should end up with something like this:', blocks: [
      block(guidance), block('Create a funeral memorial bookmark with the attached photo for:'), block('Jane Batchelor 1971-2026', true),
      block('Make the final image of the front and back next to each other with no gap so the final image size will be 130mm wide and 220mm high. The left-hand side will show the front of the bookmark and the right-hand side will show the back.\nAspect ratio: 13:22\nLeft/front: 65mm x 220mm\nRight/back: 65mm x 220mm\nAt 300 dpi: approximately 1535 x 2598 pixels\nAll text at least 10mm inside the outer edges of each 65 x 220mm panel. Omit any borders.'),
      block('Make the theme of the card on both sides:'), block('Gardening', true), block('Use the following text:'), block(remembrance, true),
    ] },
  ],
  specificationsTitle: 'Uploading your own Artwork and Multiple Page Document Printing',
  specifications: 'If you would like to prepare your own artwork instead of using one of our templates, please upload a print-ready PDF file to A5 size (148mm wide x 210mm high) in portrait format with crop marks and 5mm of bleed. Pages must be supplied in numerical order with page 1 being the front cover and the last page being the back cover. All files must have a multiple of 4 pages to ensure there are no blanks.',
};
