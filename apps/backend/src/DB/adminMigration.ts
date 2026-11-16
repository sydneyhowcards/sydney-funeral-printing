import { Category } from '../app/modules/category/category.model';
import { Template } from '../app/modules/template/template.model';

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

export function normalizeUploadUrlString(url?: string | null): string {
  if (!url) return '';
  const trimmed = String(url).trim();
  const idx = trimmed.indexOf('/uploads/');
  if (idx !== -1) {
    return trimmed.slice(idx);
  }
  return trimmed;
}

export async function migrateUploadUrls() {
  try {
    const categories = await Category.find({
      $or: [
        { image: { $regex: '/uploads/' } },
        { images: { $elemMatch: { $regex: '/uploads/' } } },
      ],
    });
    for (const cat of categories) {
      let changed = false;
      if (cat.image && typeof cat.image === 'string' && cat.image.startsWith('http')) {
        const norm = normalizeUploadUrlString(cat.image);
        if (norm !== cat.image) {
          cat.image = norm;
          changed = true;
        }
      }
      if (Array.isArray(cat.images)) {
        const normImages = cat.images.map(img =>
          typeof img === 'string' && img.startsWith('http')
            ? normalizeUploadUrlString(img)
            : img,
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

    const templates = await Template.find({
      thumbnailUrl: { $regex: '^http.*\\/uploads\\/' },
    });
    for (const t of templates) {
      if (t.thumbnailUrl) {
        const norm = normalizeUploadUrlString(t.thumbnailUrl);
        if (norm !== t.thumbnailUrl) {
          await Template.updateOne(
            { _id: t._id },
            { $set: { thumbnailUrl: norm } },
          );
        }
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
