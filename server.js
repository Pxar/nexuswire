import express from 'express';
import cors from 'cors';
import compression from 'compression';
import helmet from 'helmet';
import morgan from 'morgan';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';

app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
app.use(compression());
app.use(cors());
app.use(morgan('combined'));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Health for Coolify - must return 200
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'nexuswire',
    version: '2.0.0',
    theme: 'light-only',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    env: {
      node: process.version,
      database: process.env.DATABASE_URL ? 'configured' : 'not-configured (in-memory mock)',
      redis: process.env.REDIS_URL ? 'configured' : 'not-configured',
      stripe: process.env.STRIPE_SECRET_KEY ? 'configured' : 'missing - subscriptions disabled',
      resend: process.env.RESEND_API_KEY ? 'configured' : 'missing - email disabled'
    }
  });
});
app.get('/health', (req, res) => res.status(200).send('OK'));
app.get('/api/healthz', (req, res) => res.status(200).json({ ok: true }));

// Mock data - works without DB on first deploy, swap to 【entity-Prisma¦canonical_name=Prisma】 later
const ARTICLES = [
  { id: '1', title: '【entity-Federal Reserve¦canonical_name=Federal Reserve】 Emergency Session Called Amidst Treasury Market Liquidity Shock', category: 'Markets', type: 'BREAKING', sources: 12, factCheck: 96.4, reads: 2848 },
  { id: '2', title: 'We Have Mistaken Acceleration For Progress - And AI Is Our Mirror', category: 'Tech', type: 'OPINION', sources: 7, factCheck: 94.1, reads: 1522 },
  { id: '3', title: "NEXUS DEEP: Inside OpenAI's Sora 2 - The 4 Breakthroughs That Actually Matter", category: 'AI', type: 'SPECIALTY', sources: 14, factCheck: 97.2, reads: 3210 }
];
const JOBS = [
  { id: '1', title: 'Senior AI Reporter', company: 'NexusWire', location: 'Melbourne / Remote', salary: '$110k - $145k', type: 'Full-time', featured: true, match: 94 },
  { id: '2', title: 'Tech Policy Editor', company: '【entity-The Age¦canonical_name=The Age】', location: 'Melbourne', salary: '$95k - $120k', type: 'Full-time', featured: true, match: 88 },
  { id: '3', title: 'Climate Data Journalist', company: '【entity-ABC News¦canonical_name=ABC News】', location: 'Sydney / Remote', salary: '$90k - $115k', type: 'Full-time', featured: false, match: 81 },
  { id: '4', title: 'Business Correspondent', company: 'AFR', location: 'Sydney', salary: '$105k - $135k', type: 'Full-time', featured: false, match: 76 }
];
const USERS = [
  { id: '1', name: 'Sarah Chen', email: 'sarah@nexuswire.au', plan: 'INSIDER', status: 'active', articlesRead: 142, joined: '2026-08-14' },
  { id: '2', name: 'David Park', email: 'david@nexuswire.au', plan: 'PRO', status: 'active', articlesRead: 89, joined: '2026-09-02' },
  { id: '3', name: 'Amina Yusuf', email: 'amina@example.com', plan: 'BASIC', status: 'active', articlesRead: 24, joined: '2026-11-20' },
  { id: '4', name: 'James Okafor', email: 'james@example.com', plan: 'FREE', status: 'active', articlesRead: 2, joined: '2026-12-10' }
];
const MODERATION = [
  { id: '1', content: 'This is fake news, Fed never met...', reason: 'misinfo', score: 0.91, status: 'awaiting_human', action: 'auto-held' },
  { id: '2', content: 'Spam link to crypto...', reason: 'spam', score: 0.97, status: 'auto_moderated', action: 'auto-removed' },
  { id: '3', content: 'Personal attack on reporter...', reason: 'harassment', score: 0.88, status: 'escalated', action: 'escalated_to_human' }
];

app.get('/api/articles', (req, res) => res.json({ success: true, count: ARTICLES.length, data: ARTICLES }));
app.get('/api/articles/:id', (req, res) => {
  const a = ARTICLES.find(x => x.id === req.params.id);
  if (!a) return res.status(404).json({ success: false, error: 'Article not found' });
  res.json({ success: true, data: a });
});
app.get('/api/jobs', (req, res) => res.json({ success: true, count: JOBS.length, data: JOBS }));
app.get('/api/users', (req, res) => res.json({ success: true, count: USERS.length, data: USERS }));
app.get('/api/moderation', (req, res) => res.json({ success: true, count: MODERATION.length, data: MODERATION }));
app.post('/api/moderation/:id/escalate', (req, res) => res.json({ success: true, message: 'Escalated to human review', id: req.params.id }));
app.get('/api/trends', (req, res) => res.json({ success: true, data: [
  { topic: 'Fed Rate Decision Leak', velocity: 324, category: 'Markets' },
  { topic: 'OpenAI Sora 2', velocity: 289, category: 'AI' },
  { topic: 'Melbourne Housing Policy', velocity: 212, category: 'Business' }
]}));
app.post('/api/subscribe', (req, res) => {
  const { email, plan } = req.body || {};
  if (!email) return res.status(400).json({ success: false, error: 'email required' });
  // TODO: wire Resend + Stripe here
  res.json({ success: true, message: 'Subscribed ' + email + ' to ' + (plan || 'Nexus Brief'), plan: plan || 'FREE' });
});
app.post('/api/breaking-alert', (req, res) => res.json({ success: true, message: 'Breaking alert queued - would send via Resend in production', queued: true }));

// Uploads: images + videos, 200MB, stored in public/uploads (Coolify persistent volume)
const uploadDir = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname.replace(/\s+/g, '-'))
});
const upload = multer({
  storage,
  limits: { fileSize: 200 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ok = /jpeg|jpg|png|webp|gif|mp4|mov|webm/.test(file.mimetype) || /jpeg|jpg|png|webp|gif|mp4|mov|webm/.test(path.extname(file.originalname).toLowerCase());
    cb(null, ok);
  }
});
app.post('/api/upload', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ success: false, error: 'No file or unsupported type. Use jpg/png/webp/mp4/mov' });
  const isVideo = /mp4|mov|webm/.test(req.file.mimetype) || /mp4|mov|webm/.test(req.file.filename);
  res.json({ success: true, type: isVideo ? 'video' : 'image', url: '/uploads/' + req.file.filename, filename: req.file.filename, size: req.file.size });
});
app.get('/api/uploads', (req, res) => {
  const files = fs.existsSync(uploadDir) ? fs.readdirSync(uploadDir).map(f => ({ filename: f, url: '/uploads/' + f })) : [];
  res.json({ success: true, count: files.length, data: files });
});

// Static frontend - light theme only
app.use('/uploads', express.static(uploadDir));
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1h' }));
app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ success: false, error: 'API route not found' });
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log('[NexusWire] v2.0.0 running on http://' + HOST + ':' + PORT + ' - Light theme only');
  console.log('[NexusWire] Health: http://' + HOST + ':' + PORT + '/api/health');
});