import mongoose from 'mongoose';
import * as dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../apps/backend/.env') });

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017/sydney-funeral-printing";

const run = async () => {
  await mongoose.connect(MONGODB_URI);
  console.log("Connected to MongoDB");

  const db = mongoose.connection.db;
  const userDesigns = await db.collection("userdesigns").find({}).toArray();
  
  let updated = 0;
  for (const design of userDesigns) {
    if (!design.pageCount) {
      let pageCount = 0;
      if (design.pages && design.pages.length > 0) {
        pageCount = design.pages.length;
      } else if (design.cloudJsonUrl) {
        // We know standard booklets have at least 4 pages, 
        // but let's see if we can just default to 4 for existing ones
        // or check the actual file if it's local
        const fs = require('fs');
        if (design.cloudJsonUrl.startsWith('/uploads/')) {
          const filePath = path.join(process.cwd(), 'apps', 'backend', design.cloudJsonUrl);
          if (fs.existsSync(filePath)) {
            try {
              const fileContent = fs.readFileSync(filePath, 'utf-8');
              const pages = JSON.parse(fileContent);
              pageCount = pages.length;
            } catch (e) {}
          }
        }
      }
      
      if (pageCount === 0 && design.categoryId === "cat-174") {
        pageCount = 4; // fallback
      }

      if (pageCount > 0) {
        await db.collection("userdesigns").updateOne({ _id: design._id }, { $set: { pageCount } });
        updated++;
      }
    }
  }

  console.log(`Updated ${updated} designs with pageCount`);
  process.exit(0);
};

run().catch(console.error);
