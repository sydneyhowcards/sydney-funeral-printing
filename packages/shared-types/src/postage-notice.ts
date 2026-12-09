/**
 * "Pick-up or postage?" notice, stored under WebsiteContent key "postage-notice"
 * and edited in Admin → Website Content.
 *  - At checkout it pops up when the customer chooses Australia Post.
 *  - On a site visit it pops up at most once every 24 hours per browser.
 */
export type PostageNoticeContent = {
  showAtCheckout: boolean;
  showOnVisit: boolean;
  title: string;
  /** Shown at checkout when Australia Post is selected. */
  checkoutMessage: string;
  /** Shown once a day on a site visit (the customer has no order yet). */
  visitMessage: string;
  acceptLabel: string;
  pickupLabel: string;
  visitButtonLabel: string;
};

const RECOMMEND =
  'We strongly recommend all our customers pick up their printing in person or by Uber/Taxi.';
const NO_RESPONSIBILITY =
  'Of course we take no responsibility for loss or damage once it leaves our shop, as it is out of our hands.';

export const DEFAULT_POSTAGE_NOTICE: PostageNoticeContent = {
  showAtCheckout: true,
  showOnVisit: true,
  title: 'Pick-up or Postage?',
  checkoutMessage: `${RECOMMEND} If you have time and are willing to risk receiving your job by post, please click below and fill in your postage details. ${NO_RESPONSIBILITY} (The postage fee will be added automatically to your order.)`,
  visitMessage: `${RECOMMEND} If you have time and are willing to risk receiving your job by post, choose Australia Post at checkout and fill in your postage details. ${NO_RESPONSIBILITY} (The postage fee will be added automatically to your order.)`,
  acceptLabel: 'I accept — send by post',
  pickupLabel: "I'll pick up instead",
  visitButtonLabel: 'Got it',
};
