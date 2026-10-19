import mongoose from 'mongoose';
import config from '../config';
import { Media } from '../app/modules/media/media.model';
import { UserDesign } from '../app/modules/userDesign/userDesign.model';
import { Template } from '../app/modules/template/template.model';

// Dry-run unless --apply is explicitly supplied. Unresolved records remain admin-only.
const main = async () => {
  await mongoose.connect(config.database_url);
  const apply = process.argv.includes('--apply');
  let privateCount = 0,
    sharedCount = 0,
    unresolved = 0;
  for await (const media of Media.find({
    $or: [{ uploadedBy: { $exists: false } }, { uploadedBy: null }],
  }).cursor()) {
    const design =
      media.templateId && mongoose.isValidObjectId(media.templateId)
        ? await UserDesign.findById(media.templateId).select('userId')
        : null;
    if (design) {
      privateCount++;
      if (apply)
        await Media.updateOne(
          { _id: media._id },
          {
            $set: { uploadedBy: String(design.userId), visibility: 'private' },
          },
        );
    } else if (
      media.templateId &&
      (await Template.exists({ id: media.templateId }))
    ) {
      sharedCount++;
      if (apply)
        await Media.updateOne(
          { _id: media._id },
          { $set: { visibility: 'shared' } },
        );
    } else {
      unresolved++;
    }
  }
  console.log({
    mode: apply ? 'applied' : 'dry-run',
    privateCount,
    sharedCount,
    unresolved,
  });
};
main()
  .catch(error => {
    console.error(
      'Migration failed:',
      error instanceof Error ? error.message : 'Unknown error',
    );
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
