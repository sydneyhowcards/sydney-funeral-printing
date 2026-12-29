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
 * To publish a revised design, ship it under a new id.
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
      ) as ITemplate;
      if (await LibraryInstall.exists({ _id: template.id })) continue;
      if (!(await Template.exists({ id: template.id }))) {
        // Copy the pictures beside the other uploads and point the pages at them.
        const publish = (source: string) => {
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
          const objects = page.canvasData.objects as { src?: string }[];
          for (const object of objects) if (object.src) object.src = publish(object.src);
        }
        if (template.thumbnailUrl) template.thumbnailUrl = publish(template.thumbnailUrl);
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
