const m = require('mongoose');
const uri = 'mongodb://SydneyFuneralPrinting:dzEJBpG45VvN9rGP@ac-ogn1vh4-shard-00-00.p1iossz.mongodb.net:27017,ac-ogn1vh4-shard-00-01.p1iossz.mongodb.net:27017,ac-ogn1vh4-shard-00-02.p1iossz.mongodb.net:27017/sydney-funeral-printing?ssl=true&replicaSet=atlas-fvhpxb-shard-0&authSource=admin&appName=sydney-funeral-printing';

m.connect(uri).then(async () => {
  console.log('Connected to Atlas');
  const r = await m.connection.db.collection('categories').updateOne(
    { id: 'cat-001' },
    { $set: {
      'editorConfig.canAddPages': true,
      'editorConfig.canDeletePages': true,
      'editorConfig.minPages': 4,
      'editorConfig.initialPageCount': 4
    }}
  );
  console.log('Updated Booklets editorConfig:', r.modifiedCount);
  process.exit(0);
}).catch(err => {
  console.error('Connection error:', err.message);
  process.exit(1);
});
