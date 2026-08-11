import express from 'express';
import session from 'express-session';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import config from './config.js';
import { initDatabase } from './database.js';
import { HttpError } from './utils/validate.js';
import authRoutes from './routes/auth.js';
import apiRoutes from './routes/api.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

if (config.isProd) {
  app.set('trust proxy', 1);
}

app.disable('x-powered-by');

app.use(cors({
  origin: config.corsOrigin,
  credentials: true,
}));

app.use(express.json({ limit: config.jsonBodyLimit }));
app.use(express.urlencoded({ extended: true, limit: config.jsonBodyLimit }));

app.use(session({
  name: 'neko.sid',
  secret: config.sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: config.sessionMaxAgeMs,
    httpOnly: true,
    secure: config.isProd,
    sameSite: 'lax',
  },
}));

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer-when-downgrade');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  next();
});

app.use('/api/auth', authRoutes);
app.use('/api', apiRoutes);

app.use(express.static(path.join(__dirname, '..', 'dist')));

app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) {
    return res.status(404).json({ success: false, message: '接口不存在' });
  }
  const indexPath = path.join(__dirname, '..', 'dist', 'index.html');
  res.sendFile(indexPath, (err) => {
    if (err) next(err);
  });
});

app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  const expose = err.expose || err instanceof HttpError || status < 500;
  if (status >= 500) {
    console.error('[server]', err);
  }
  res.status(status).json({
    success: false,
    message: expose ? err.message : '服务器内部错误',
  });
});

async function startServer() {
  await initDatabase();
  app.listen(config.port, () => {
    console.log(`Server running on http://localhost:${config.port} (${config.nodeEnv})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
