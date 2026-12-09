import 'dotenv/config';
import { connectDB, disconnectDB } from './db.js';
import { User } from './models/User.js';
import { Product } from './models/Product.js';
import { seedSamplesForUser } from './seedData.js';
import { removeUpload } from './uploads.js';

const args = process.argv.slice(2);
const reset = args.includes('--reset');
const emailIndex = args.indexOf('--email');
const email = emailIndex >= 0 ? String(args[emailIndex + 1] || '').toLowerCase() : null;
const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/warrantyvault';

try {
  await connectDB(uri);

  const users = email ? await User.find({ email }) : await User.find();
  if (users.length === 0) {
    console.log(`[seed] no users${email ? ` matching ${email}` : ''} found.`);
    console.log('[seed] register an account in the app first.');
  }

  let total = 0;
  for (const user of users) {
    if (reset) {
      const products = await Product.find({ owner: user._id }).select('bill');
      await Product.deleteMany({ owner: user._id });
      await Promise.all(products.map((product) => removeUpload(product.bill)));
      console.log(`[seed] cleared ${products.length} product(s) for ${user.email}.`);
    }

    const count = await seedSamplesForUser(user._id);
    if (count > 0) {
      console.log(`[seed] inserted ${count} sample product(s) for ${user.email}.`);
      total += count;
    } else {
      console.log(`[seed] ${user.email} already has products — skipped.`);
    }
  }

  console.log(`[seed] done. ${total} product(s) inserted.`);
} catch (error) {
  console.error('[seed] failed:', error.message);
  process.exitCode = 1;
} finally {
  await disconnectDB();
}
