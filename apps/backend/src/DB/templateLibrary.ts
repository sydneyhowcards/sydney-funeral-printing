import { createHash } from 'crypto';
import fs from 'fs';
import path from 'path';
import { Schema, model } from 'mongoose';
import { Template } from '../app/modules/template/template.model';
import { TemplateService } from '../app/modules/template/template.service';
import type { ITemplate } from '../app/modules/template/template.interface';

/**
 * Approved templates that ship with the code (apps/backend/template-library).
 *
 * Each JSON file is added to its product once, the first time the server starts with it. The record
 * below outlives the template, so one that is edited or deleted in the admin is never put back.
 * To publish a revised design, change its file and add the old version's fingerprint to `replaces`.
 */
export const LibraryInstall = model(
  'LibraryInstall',
  new Schema({ _id: String }, { timestamps: true }),
);

/**
 * The first Bowling Green designs shipped with faded backgrounds whose fade setting still said 100,
 * so the editor restored them to full strength after an edit. Corrects only pictures still in that
 * exact state; anything changed in the admin is left alone.
 */
export async function correctLibraryFades() {
  for (const kind of ['flat', 'folded', 'booklet', 'bookmark']) {
    const id = `template-library-bowling-green-${kind}`;
    try {
      const template = await TemplateService.getSingleTemplate(id);
      if (!template?.pages?.length) continue;
      // Pages live in a separate design file, so go through the service rather than the database.
      const pages = JSON.parse(JSON.stringify(template.pages)) as ITemplate['pages'];
      let corrected = false;
      for (const page of pages || []) {
        const objects = (page.canvasData?.objects || []) as { opacity?: number; ghosting?: number }[];
        for (const object of objects) {
          if (object.opacity !== 0.38 || object.ghosting !== 100) continue;
          object.ghosting = 38;
          corrected = true;
        }
      }
      if (!corrected) continue;
      await TemplateService.updateTemplate(id, { pages });
      console.log(`Template library: corrected the faded background in ${id}`);
    } catch (error) {
      console.error(`Template library: could not correct ${id}`, error);
    }
  }
}

const PICTURE = /^library:([a-z0-9-]+\.(?:jpg|png))$/;

/** `replaces` lists the fingerprints of the earlier versions this design may take over from. */
type LibraryTemplate = ITemplate & {
  replaces?: string[];
  /** The earlier name, when a revised design is also renamed. A name changed in the admin is kept. */
  replacesTitle?: string;
  /** For a file that only corrects a preview: the preview picture it takes over from. */
  replacesPreview?: string;
};

/** Copies a design's pictures beside the other uploads and points its pages at them. */
function publishPictures(template: ITemplate, library: string, uploads: string) {
  const publish = (source: string) => {
    if (/^\/uploads\/[\w.-]+$/.test(source)) return source; // already on the website
    const picture = PICTURE.exec(source)?.[1];
    if (!picture) throw new Error(`unexpected picture ${source.slice(0, 60)}`);
    fs.mkdirSync(uploads, { recursive: true });
    fs.copyFileSync(
      path.join(library, 'images', picture),
      path.join(uploads, `library-${picture}`),
    );
    return `/uploads/library-${picture}`;
  };
  for (const page of template.pages || []) {
    const objects = (page.canvasData?.objects || []) as { src?: string }[];
    for (const object of objects) if (object.src) object.src = publish(object.src);
  }
  if (template.thumbnailUrl) template.thumbnailUrl = publish(template.thumbnailUrl);
}

/** Identifies what is on a design's pages, ignoring key order, tiny rounding and where pictures are kept. */
export function designFingerprint(pages: unknown): string {
  const tidy = (value: unknown, key = ''): unknown => {
    if (typeof value === 'number') return Math.round(value * 100) / 100;
    if (key === 'src' && typeof value === 'string')
      return value.replace(/^library:/, '').replace(/^.*\/uploads\/(library-)?/, '');
    if (Array.isArray(value)) return value.map(item => tidy(item));
    if (value && typeof value === 'object')
      return Object.fromEntries(
        Object.entries(value).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, tidy(v, k)]),
      );
    return value;
  };
  return createHash('sha256').update(JSON.stringify(tidy(JSON.parse(JSON.stringify(pages ?? []))))).digest('hex');
}

/**
 * Brings designs already on the website up to the version shipped here, but only where the pages are
 * still exactly an earlier version we know. One edited or deleted in the admin is left alone.
 * Files in `updates/` do the same for designs that were first made in the admin.
 */
export async function updateTemplateLibrary(
  library = path.join(process.cwd(), 'template-library'),
  uploads = path.join(process.cwd(), 'uploads'),
) {
  const files = [library, path.join(library, 'updates')].flatMap(folder =>
    fs.existsSync(folder) ? fs.readdirSync(folder).filter(f => f.endsWith('.json')).map(f => path.join(folder, f)) : [],
  );
  for (const file of files) {
    try {
      const template = JSON.parse(fs.readFileSync(file, 'utf8')) as LibraryTemplate;
      const { replaces, replacesPreview, replacesTitle } = template;
      if (replacesPreview) {
        const shown = await TemplateService.getSingleTemplate(template.id);
        if (shown?.thumbnailUrl !== replacesPreview) continue;
        publishPictures(template, library, uploads);
        await TemplateService.updateTemplate(
          template.id,
          { thumbnailUrl: template.thumbnailUrl },
          { keepOldFiles: true },
        );
        console.log(`Template library: new preview for ${template.id}`);
        continue;
      }
      if (!replaces?.length || !template.pages?.length) continue;
      const current = await TemplateService.getSingleTemplate(template.id);
      if (!current?.pages?.length || !replaces.includes(designFingerprint(current.pages))) continue;
      publishPictures(template, library, uploads);
      // The old pages and preview stay on the server: another design may share them, and they are the way back.
      await TemplateService.updateTemplate(
        template.id,
        {
          pages: template.pages,
          ...(template.thumbnailUrl && { thumbnailUrl: template.thumbnailUrl }),
          ...(replacesTitle && current.title === replacesTitle && { title: template.title }),
        },
        { keepOldFiles: true },
      );
      console.log(`Template library: updated ${template.id}`);
    } catch (error) {
      console.error(`Template library: could not update ${path.basename(file)}`, error);
    }
  }
}

export async function installTemplateLibrary(
  library = path.join(process.cwd(), 'template-library'),
  uploads = path.join(process.cwd(), 'uploads'),
) {
  if (!fs.existsSync(library)) return;
  // Oldest first, so the admin's "newest first" list shows them in file order.
  for (const name of fs.readdirSync(library).filter(f => f.endsWith('.json')).sort().reverse()) {
    try {
      const template = JSON.parse(
        fs.readFileSync(path.join(library, name), 'utf8'),
      ) as LibraryTemplate;
      delete template.replaces;
      delete template.replacesTitle;
      if (await LibraryInstall.exists({ _id: template.id })) continue;
      if (!(await Template.exists({ id: template.id }))) {
        publishPictures(template, library, uploads);
        await TemplateService.createTemplate(template);
      }
      await LibraryInstall.create({ _id: template.id });
      console.log(`Template library: added ${template.title} (${template.id})`);
    } catch (error) {
      // One bad file must never stop the website starting; it is retried next time.
      console.error(`Template library: could not add ${name}`, error);
    }
  }
}
