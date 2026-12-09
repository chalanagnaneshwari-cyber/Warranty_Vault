import mongoose from 'mongoose';

export async function connectDB(uri) {
  mongoose.set('strictQuery', true);

  mongoose.connection.on('error', (error) => {
    console.error('[db] connection error:', error.message);
  });

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  console.log(`[db] connected to "${mongoose.connection.name}"`);
  return mongoose.connection;
}

export async function disconnectDB() {
  await mongoose.disconnect();
}
