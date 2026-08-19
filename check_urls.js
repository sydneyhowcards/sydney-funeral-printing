const mongoose = require('mongoose');

async function check() {
  await mongoose.connect('mongodb://localhost:27017/sydney-funeral-printing');
  const db = mongoose.connection.db;
  
  const template1 = await db.collection('templates').findOne({ id: 'template-1787113866989' });
  console.log('template-1787113866989:', template1 ? template1.cloudJsonUrl : 'not found');
  
  const template2 = await db.collection('templates').findOne({ id: 'template-1787114255107' });
  console.log('template-1787114255107:', template2 ? template2.cloudJsonUrl : 'not found');
  
  process.exit(0);
}

check();
