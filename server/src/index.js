import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { fileURLToPath } from 'node:url';
import { connectDB, disconnectDB } from './db.js';
import authRouter from './routes/auth.js';
import productsRouter from './routes/products.js';
import uploadsRouter from './routes/uploads.js';
import adminRouter from './routes/admin.js';
import { ensureAdminAccount } from './adminBootstrap.js';
import { authCookieOptions, requireAuth } from './middleware/auth.js';
import { UPLOAD_DIR } from './uploads.js';
import { errorHandler, notFound } from './errors.js';
import { startReminderScheduler } from './reminders.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(currentDir, '../..');

const PORT = Number(process.env.PORT) || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/PramaanVault';

const app = express();
app.disable('x-powered-by');
if (process.env.NODE_ENV === 'production') {
  // Needed so secure cookies work behind Render/Railway/Heroku proxies.
  app.set('trust proxy', 1);
}

const envOrigins = [process.env.CORS_ORIGIN, process.env.CLIENT_URL]
  .filter(Boolean)
  .flatMap((value) => value.split(',').map((origin) => origin.trim()).filter(Boolean));
const allowedOrigins = envOrigins.length ? [...new Set(envOrigins)] : true;

function isDevLoopback(origin) {
  if (process.env.NODE_ENV === 'production') return false;
  try {
    const { hostname } = new URL(origin);
    return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
  } catch {
    return false;
  }
}

const corsOptions = {
  origin(origin, callback) {
    // Allow server-to-server/tools and same-origin requests with no Origin header.
    if (!origin || allowedOrigins === true) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    // Local development can be opened as localhost or 127.0.0.1.
    if (isDevLoopback(origin)) return callback(null, true);
    return callback(new Error(`CORS blocked for origin: ${origin}`));
  },
  credentials: true,
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// Uploaded bill images are private to signed-in users.
app.use('/uploads', requireAuth, express.static(UPLOAD_DIR, {
  maxAge: '7d',
  immutable: true,
  fallthrough: false,
}));

app.get('/api/health', (req, res) => {
  const policy = authCookieOptions(undefined, req);
  res.json({
    status: 'ok',
    service: 'PramaanVault-api',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    uptime: Math.round(process.uptime()),
    cookie: { secure: policy.secure, sameSite: policy.sameSite },
  });
});

app.use('/api/auth', authRouter);
app.use('/api/products', productsRouter);
app.use('/api/uploads', uploadsRouter);
app.use('/api/admin', adminRouter);

// In production, Express also serves the built React app from /dist.
const distDir = path.join(projectRoot, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get(/.*/, (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
      next();
      return;
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.use(notFound);
app.use(errorHandler);

async function start() {
  await connectDB(MONGODB_URI);
  await ensureAdminAccount();

  const server = app.listen(PORT, () => {
    console.log(`[server] PramaanVault API listening on http://localhost:${PORT}`);
    console.log(`[server] environment: ${process.env.NODE_ENV || 'development'}`);
  });

  const stopReminders = startReminderScheduler();

  const shutdown = async (signal) => {
    console.log(`\n[server] ${signal} received — shutting down.`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((error) => {
  console.error('[server] failed to start:', error.message);
  process.exit(1);
});

