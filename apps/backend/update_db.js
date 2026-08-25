const m = require('mongoose');

m.connect('mongodb://SydneyFuneralPrinting:dzEJBpG45VvN9rGP@ac-ogn1vh4-shard-00-00.p1iossz.mongodb.net:27017,ac-ogn1vh4-shard-00-01.p1iossz.mongodb.net:27017,ac-ogn1vh4-shard-00-02.p1iossz.mongodb.net:27017/?ssl=true&replicaSet=atlas-fvhpxb-shard-0&authSource=admin&appName=sydney-funeral-printing')
  .then(async () => {
    await m.connection.db.collection('categories').updateOne(
      { id: 'cat-174' },
      { $set: { 'editorConfig.canAddPages': true, 'editorConfig.canDeletePages': true } }
    );
    console.log('done');
    process.exit(0);
  })
  .catch(e => {
    console.log(e);
    process.exit(1);
  });
