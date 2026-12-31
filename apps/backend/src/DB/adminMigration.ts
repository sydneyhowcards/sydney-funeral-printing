import fs from 'fs';
import { Category } from '../app/modules/category/category.model';
import { Media } from '../app/modules/media/media.model';
import { Template } from '../app/modules/template/template.model';
import { UserDesign } from '../app/modules/userDesign/userDesign.model';
import { WebsiteContent } from '../app/modules/websiteContent/websiteContent.model';
import { localDesignPath } from '../helpers/storageHelper';

const paperDefaults: Record<string, string> = {
  'cat-001': 'Printed on 150gsm paper',
  'cat-002': 'Printed on premium 300gsm cardstock',
  'cat-003': 'Printed on high-quality 300gsm silk card',
  'cat-004': 'Printed on 350gsm card and laminated',
  'cat-174': 'Printed on 150gsm paper',
  'cat-916': 'Printed on premium 300gsm cardstock',
  'cat-357': 'Printed on high-quality 300gsm silk card',
  'cat-375': 'Printed on 350gsm card and laminated',
};

// Missing fields only: an intentionally cleared label must stay blank.
export async function backfillPaperDescriptions() {
  for (const [id, paperDescription] of Object.entries(paperDefaults)) {
    await Category.updateOne(
      { id, paperDescription: { $exists: false } },
      { $set: { paperDescription } },
    );
  }
}

export function categorySuggestion(
  name: string,
  categories: { id: string; name: string }[],
) {
  const matches = categories.filter(
    category =>
      category.name.trim().toLowerCase() === name.trim().toLowerCase(),
  );
  return matches.length === 1 ? matches[0].id : undefined;
}

const LEGACY_HTTP_UPLOAD_REGEX = '^https?:\\/\\/[^/]+\\/uploads\\/';

export function normalizeUploadUrlString(url?: string | null): string {
  if (!url) return '';
  const trimmed = String(url).trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.pathname.startsWith('/uploads/')) {
        return `${parsed.pathname}${parsed.search}${parsed.hash}`;
      }
      return trimmed;
    } catch {
      /* Fall back to substring check for malformed URLs. */
    }
  }
  const match = trimmed.match(/^\/\/[^/]+(\/uploads\/.*)$/i);
  if (match) return match[1];
  return trimmed;
}

export function normalizeUploadUrlsInValue(value: unknown): {
  value: unknown;
  changed: boolean;
} {
  if (typeof value === 'string') {
    // Leave wording alone: spaces and blank lines around it are part of the layout.
    if (!/^\s*(https?:)?\/\/[^/]+\/uploads\//i.test(value)) return { value, changed: false };
    const normalized = normalizeUploadUrlString(value);
    return { value: normalized, changed: normalized !== value };
  }
  if (Array.isArray(value)) {
    let changed = false;
    const next = value.map(item => {
      const res = normalizeUploadUrlsInValue(item);
      if (res.changed) changed = true;
      return res.value;
    });
    return { value: changed ? next : value, changed };
  }
  if (value && typeof value === 'object') {
    let changed = false;
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      const res = normalizeUploadUrlsInValue(entry);
      if (res.changed) changed = true;
      out[key] = res.value;
    }
    return { value: changed ? out : value, changed };
  }
  return { value, changed: false };
}

async function migrateLocalDesignJsonFile(
  cloudJsonUrl?: string,
  owner?: string,
): Promise<void> {
  if (!cloudJsonUrl) return;
  try {
    const targetPath = localDesignPath(cloudJsonUrl, owner);
    if (!targetPath || !fs.existsSync(targetPath)) return;
    const raw = await fs.promises.readFile(targetPath, 'utf8');
    const parsed = JSON.parse(raw);
    const { value, changed } = normalizeUploadUrlsInValue(parsed);
    if (changed) {
      await fs.promises.writeFile(targetPath, JSON.stringify(value), 'utf8');
    }
  } catch (err) {
    console.error('Error migrating local design JSON URLs:', err);
  }
}

export async function migrateUploadUrls() {
  try {
    const categories = await Category.find({
      $or: [
        { image: { $regex: LEGACY_HTTP_UPLOAD_REGEX } },
        { images: { $elemMatch: { $regex: LEGACY_HTTP_UPLOAD_REGEX } } },
      ],
    });
    for (const cat of categories) {
      let changed = false;
      if (cat.image && typeof cat.image === 'string') {
        const norm = normalizeUploadUrlString(cat.image);
        if (norm !== cat.image) {
          cat.image = norm;
          changed = true;
        }
      }
      if (Array.isArray(cat.images)) {
        const normImages = cat.images.map(img =>
          typeof img === 'string' ? normalizeUploadUrlString(img) : img,
        );
        if (JSON.stringify(normImages) !== JSON.stringify(cat.images)) {
          cat.images = normImages;
          changed = true;
        }
      }
      if (changed) {
        await Category.updateOne(
          { _id: cat._id },
          { $set: { image: cat.image, images: cat.images } },
        );
      }
    }

    const templates = await Template.find({}).select(
      'thumbnailUrl cloudJsonUrl pages',
    );
    for (const t of templates) {
      const updates: Record<string, unknown> = {};
      if (t.thumbnailUrl) {
        const norm = normalizeUploadUrlString(t.thumbnailUrl);
        if (norm !== t.thumbnailUrl) updates.thumbnailUrl = norm;
      }
      if (t.cloudJsonUrl) {
        await migrateLocalDesignJsonFile(t.cloudJsonUrl);
        const norm = normalizeUploadUrlString(t.cloudJsonUrl);
        if (norm !== t.cloudJsonUrl) updates.cloudJsonUrl = norm;
      }
      if (Array.isArray(t.pages) && t.pages.length > 0) {
        const pagesRes = normalizeUploadUrlsInValue(t.pages);
        if (pagesRes.changed) updates.pages = pagesRes.value;
      }
      if (Object.keys(updates).length > 0) {
        await Template.updateOne({ _id: t._id }, { $set: updates });
      }
    }

    const designs = await UserDesign.find({}).select(
      'userId thumbnailUrl pdfUrl previewUrls cloudJsonUrl pages',
    );
    for (const d of designs) {
      const updates: Record<string, unknown> = {};
      if (d.thumbnailUrl) {
        const norm = normalizeUploadUrlString(d.thumbnailUrl);
        if (norm !== d.thumbnailUrl) updates.thumbnailUrl = norm;
      }
      if (d.pdfUrl) {
        const norm = normalizeUploadUrlString(d.pdfUrl);
        if (norm !== d.pdfUrl) updates.pdfUrl = norm;
      }
      if (Array.isArray(d.previewUrls) && d.previewUrls.length > 0) {
        const normPreviews = d.previewUrls.map(u => normalizeUploadUrlString(u));
        if (JSON.stringify(normPreviews) !== JSON.stringify(d.previewUrls)) {
          updates.previewUrls = normPreviews;
        }
      }
      if (d.cloudJsonUrl) {
        await migrateLocalDesignJsonFile(
          d.cloudJsonUrl,
          d.userId ? String(d.userId) : undefined,
        );
        const norm = normalizeUploadUrlString(d.cloudJsonUrl);
        if (norm !== d.cloudJsonUrl) updates.cloudJsonUrl = norm;
      }
      if (Array.isArray(d.pages) && d.pages.length > 0) {
        const pagesRes = normalizeUploadUrlsInValue(d.pages);
        if (pagesRes.changed) updates.pages = pagesRes.value;
      }
      if (Object.keys(updates).length > 0) {
        await UserDesign.updateOne({ _id: d._id }, { $set: updates });
      }
    }

    const mediaDocs = await Media.find({
      url: { $regex: LEGACY_HTTP_UPLOAD_REGEX },
    }).select('url');
    for (const item of mediaDocs) {
      const norm = normalizeUploadUrlString(item.url);
      if (norm !== item.url) {
        await Media.updateOne({ _id: item._id }, { $set: { url: norm } });
      }
    }

    const siteDocs = await WebsiteContent.find({});
    for (const doc of siteDocs) {
      const res = normalizeUploadUrlsInValue(doc.content);
      if (res.changed) {
        await WebsiteContent.updateOne(
          { _id: doc._id },
          { $set: { content: res.value } },
        );
      }
    }
  } catch (err) {
    console.error('Error migrating upload URLs:', err);
  }
}

// Read-only audit. Assignments require an explicit update from the Admin UI.
export async function auditTemplateCategories() {
  const categories = await Category.find({}).select('id name').lean();
  const ids = new Set(categories.map(category => category.id));
  const templates = await Template.find({})
    .select('id title category categoryId')
    .lean();
  return templates
    .filter(template => !ids.has(template.categoryId || ''))
    .map(template => ({
      id: template.id,
      title: template.title,
      category: template.category,
      categoryId: template.categoryId,
      suggestedCategoryId: categorySuggestion(
        template.category || '',
        categories,
      ),
    }));
}
