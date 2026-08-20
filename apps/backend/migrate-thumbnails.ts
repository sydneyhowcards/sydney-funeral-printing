import mongoose from 'mongoose';
import { Template } from './src/app/modules/template/template.model';
// @ts-ignore
import { TemplateService } from './src/app/modules/template/template.service';

const MONGODB_URI = 'mongodb://SydneyFuneralPrinting:dzEJBpG45VvN9rGP@ac-ogn1vh4-shard-00-00.p1iossz.mongodb.net:27017,ac-ogn1vh4-shard-00-01.p1iossz.mongodb.net:27017,ac-ogn1vh4-shard-00-02.p1iossz.mongodb.net:27017/?ssl=true&replicaSet=atlas-fvhpxb-shard-0&authSource=admin&appName=sydney-funeral-printing';

async function migrate() {
  await mongoose.connect(MONGODB_URI);
  console.log('Connected to MongoDB');

  const templates = await Template.find({});
  let count = 0;

  for (const template of templates) {
    if (template.thumbnailUrl && template.thumbnailUrl.startsWith('data:image/')) {
      console.log(`Migrating thumbnail for template ${template.id}...`);
      // Since saveBase64ImageToCloud is not exported, I need to fetch it or implement the logic again.
      // Wait, let's export it in template.service.ts first.
      
      const newUrl = await (TemplateService as any).saveBase64ImageToCloud(template.id, template.thumbnailUrl);
      template.thumbnailUrl = newUrl;
      await template.save();
      count++;
    }
  }

  console.log(`Migrated ${count} templates.`);
  process.exit(0);
}

migrate().catch(err => {
  console.error(err);
  process.exit(1);
});
