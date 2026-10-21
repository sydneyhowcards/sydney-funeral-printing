import { randomUUID } from 'crypto';
import type { FilterQuery } from 'mongoose';
import { z } from 'zod';
import { Template } from './template.model';
import { ITemplate } from './template.interface';
import { TemplateService } from './template.service';
import { Category } from '../category/category.model';
import ApiError from '../../../errors/ApiError';
import { UserDesign } from '../userDesign/userDesign.model';
import { readDesignJson } from '../../../helpers/storageHelper';

export const templateListQuery = z.object({
  categoryId: z.string().max(100).optional(),
  search: z.string().trim().max(100).default(''),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24),
  sort: z.enum(['newest', 'name']).default('newest'),
});
export const copyTemplateSchema = z.object({
  body: z.object({
    title: z.string().trim().min(1).max(200),
    categoryId: z.string().min(1).max(100),
  }),
});

export function templateFilter(
  categoryId: string | undefined,
  search: string,
  validIds: string[],
): FilterQuery<ITemplate> {
  const filter: FilterQuery<ITemplate> = {};
  if (categoryId === '__unassigned__') filter.categoryId = { $nin: validIds };
  else if (categoryId) filter.categoryId = categoryId;
  if (search)
    filter.title = {
      $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      $options: 'i',
    };
  return filter;
}

export async function listAdminTemplates(query: unknown) {
  const options = templateListQuery.parse(query);
  const categories = await Category.find({}).select('id name').lean();
  const ids = categories.map(category => category.id);
  const filter = templateFilter(options.categoryId, options.search, ids);
  const [items, total, groups] = await Promise.all([
    Template.find(filter)
      .select('id title category categoryId canvasSize updatedAt thumbnailUrl')
      .sort(
        options.sort === 'name'
          ? { title: 1, id: 1 }
          : { createdAt: -1, id: 1 },
      )
      .skip((options.page - 1) * options.limit)
      .limit(options.limit)
      .lean(),
    Template.countDocuments(filter),
    Template.aggregate<{ _id: string | null; count: number }>([
      { $group: { _id: '$categoryId', count: { $sum: 1 } } },
    ]),
  ]);
  const counts: Record<string, number> = { __unassigned__: 0 };
  for (const group of groups) {
    const key =
      group._id && ids.includes(group._id) ? group._id : '__unassigned__';
    counts[key] = (counts[key] || 0) + group.count;
  }
  return { items, total, counts, page: options.page, limit: options.limit };
}

export async function copyTemplate(
  id: string,
  title: string,
  categoryId: string,
) {
  const source = await TemplateService.getSingleTemplate(id);
  if (!source) throw new ApiError(404, 'Template not found');
  const category = await Category.findOne({ id: categoryId });
  if (!category) throw new ApiError(400, 'Choose an existing product');
  if (
    source.categoryId &&
    source.categoryId !== categoryId &&
    (await Category.exists({ id: source.categoryId }))
  )
    throw new ApiError(
      400,
      'Copy this template within its product to preserve print dimensions',
    );
  // A named copy is a new template, not an update or a customer/order record.
  // Pages are written to a fresh JSON object; referenced artwork is retained.
  return TemplateService.createTemplate({
    id: `template-${randomUUID()}`,
    title: title.trim(),
    description: source.description,
    category: category.name,
    categoryId: category.id,
    canvasSize: {
      width: source.canvasSize.width,
      height: source.canvasSize.height,
    },
    bleed: source.bleed,
    finalSize: {
      width: source.finalSize.width,
      height: source.finalSize.height,
    },
    pages: JSON.parse(JSON.stringify(source.pages || [])),
    thumbnailUrl: source.thumbnailUrl,
    isPublic: source.isPublic,
    version: source.version,
  } as ITemplate);
}

export async function importPersonalDesign(
  id: string,
  userId: string,
  title: string,
  categoryId: string,
) {
  if (!/^[a-f\d]{24}$/i.test(id)) throw new ApiError(400, 'Invalid design ID');
  const source = await UserDesign.findOne({
    _id: id,
    userId,
    isOrderSnapshot: { $ne: true },
  });
  if (!source) throw new ApiError(404, 'Personal design not found');
  const category = await Category.findOne({ id: categoryId });
  if (!category) throw new ApiError(400, 'Choose an existing product');
  const pages = source.cloudJsonUrl
    ? await readDesignJson(source.cloudJsonUrl, userId)
    : source.pages || [];
  if (!pages.length) throw new ApiError(400, 'Design has no pages');
  const canvasSize = { width: pages[0].width, height: pages[0].height };
  if (!(canvasSize.width > 0 && canvasSize.height > 0))
    throw new ApiError(400, 'Design dimensions are missing');
  const config = category.editorConfig;
  if (
    (config?.canvasWidth &&
      Math.abs(config.canvasWidth - canvasSize.width) > 1) ||
    (config?.canvasHeight &&
      Math.abs(config.canvasHeight - canvasSize.height) > 1)
  )
    throw new ApiError(400, 'Design dimensions do not match this product');
  const bleed = source.bleed || 0;
  return TemplateService.createTemplate({
    id: `template-${randomUUID()}`,
    title: title.trim(),
    category: category.name,
    categoryId,
    canvasSize,
    bleed,
    finalSize: {
      width: canvasSize.width + (2 * bleed * 72) / 25.4,
      height: canvasSize.height + (2 * bleed * 72) / 25.4,
    },
    pages: JSON.parse(JSON.stringify(pages)),
    thumbnailUrl: source.thumbnailUrl,
    isPublic: false,
    version: '1.0.0',
  } as ITemplate);
}
