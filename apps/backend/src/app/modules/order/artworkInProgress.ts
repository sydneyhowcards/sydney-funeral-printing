/**
 * Works out which customers have started but not ordered, for the admin Orders page.
 * Kept free of database calls so the rules can be tested on their own.
 */
export const PROGRESS_WINDOW_DAYS = 90;
export const SUMMARY_WINDOW_DAYS = 30;
export const QUIET_AFTER_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

type Id = { toString(): string };

export interface ProgressUser {
  _id: Id;
  name: string;
  email: string;
  verified?: boolean;
  createdAt: Date;
}
export interface ProgressDesign {
  _id: Id;
  userId: Id;
  title: string;
  category?: string;
  pageCount?: number;
  thumbnailUrl?: string;
  isPdfUpload?: boolean;
  createdAt: Date;
  updatedAt: Date;
}
export interface ProgressCartItem {
  designId: Id;
  quantity: number;
  updatedAt: Date;
}
export interface ProgressOrder {
  userId: Id;
  items: Array<{ sourceDesignId?: Id; designId?: Id }>;
}

export type ProgressStage = 'signed-up' | 'design-saved' | 'in-cart';

export interface ProgressEntry {
  id: string;
  customerName: string;
  email: string;
  emailConfirmed: boolean;
  stage: ProgressStage;
  title?: string;
  category?: string;
  pageCount?: number;
  thumbnailUrl?: string;
  isPdfUpload?: boolean;
  quantity?: number;
  startedAt: Date;
  lastWorkedOnAt: Date;
  goneQuiet: boolean;
}

export const buildArtworkInProgress = (
  users: ProgressUser[],
  designs: ProgressDesign[],
  cartItems: ProgressCartItem[],
  paidOrders: ProgressOrder[],
  now = new Date(),
) => {
  const windowStart = now.getTime() - PROGRESS_WINDOW_DAYS * DAY_MS;
  const quietBefore = now.getTime() - QUIET_AFTER_DAYS * DAY_MS;
  const usersById = new Map(users.map(user => [String(user._id), user]));
  const orderedUsers = new Set(paidOrders.map(order => String(order.userId)));
  const orderedDesigns = new Set(
    paidOrders.flatMap(order =>
      order.items.flatMap(item =>
        [item.sourceDesignId, item.designId].filter(Boolean).map(String),
      ),
    ),
  );
  const cartByDesign = new Map(
    cartItems.map(item => [String(item.designId), item]),
  );
  const usersWithDesigns = new Set(designs.map(d => String(d.userId)));

  const entries: ProgressEntry[] = [];
  const add = (entry: Omit<ProgressEntry, 'goneQuiet'>) => {
    const last = entry.lastWorkedOnAt.getTime();
    if (last >= windowStart)
      entries.push({ ...entry, goneQuiet: last < quietBefore });
  };

  for (const design of designs) {
    const id = String(design._id);
    const user = usersById.get(String(design.userId));
    const cart = cartByDesign.get(id);
    // Already ordered, unless they have put it back in the cart to order again.
    if (!user || (orderedDesigns.has(id) && !cart)) continue;
    add({
      id,
      customerName: user.name,
      email: user.email,
      emailConfirmed: user.verified !== false,
      stage: cart ? 'in-cart' : 'design-saved',
      title: design.title,
      category: design.category,
      pageCount: design.pageCount,
      thumbnailUrl: design.thumbnailUrl,
      isPdfUpload: design.isPdfUpload,
      quantity: cart?.quantity,
      startedAt: design.createdAt,
      lastWorkedOnAt:
        cart && cart.updatedAt > design.updatedAt
          ? cart.updatedAt
          : design.updatedAt,
    });
  }
  for (const user of users) {
    const id = String(user._id);
    if (usersWithDesigns.has(id) || orderedUsers.has(id)) continue;
    add({
      id,
      customerName: user.name,
      email: user.email,
      emailConfirmed: user.verified !== false,
      stage: 'signed-up',
      startedAt: user.createdAt,
      lastWorkedOnAt: user.createdAt,
    });
  }
  entries.sort(
    (a, b) => b.lastWorkedOnAt.getTime() - a.lastWorkedOnAt.getTime(),
  );

  const recent = users
    .filter(
      user =>
        user.createdAt.getTime() >= now.getTime() - SUMMARY_WINDOW_DAYS * DAY_MS,
    )
    .map(user => String(user._id));
  return {
    summary: {
      days: SUMMARY_WINDOW_DAYS,
      signedUp: recent.length,
      savedDesign: recent.filter(
        id => usersWithDesigns.has(id) || orderedUsers.has(id),
      ).length,
      ordered: recent.filter(id => orderedUsers.has(id)).length,
    },
    windowDays: PROGRESS_WINDOW_DAYS,
    quietAfterDays: QUIET_AFTER_DAYS,
    entries,
  };
};
