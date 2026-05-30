// NeuraFix v1.0.0 — API Server
// Unified release: all 30 agents active, no phase gating.

import express from 'express';
import cors    from 'cors';
import helmet  from 'helmet';
import rateLimit from 'express-rate-limit';
import { registerAllAgents } from './engine/AgentRegistry';
import { phaseManager }      from './engine/PhaseManager';

import authRoutes          from './routes/auth';
import buildRoutes         from './routes/build';
import projectsRoutes      from './routes/projects';
import filesRoutes         from './routes/files';
import chatRoutes          from './routes/chat';
import creditsRoutes       from './routes/credits';
import billingRoutes       from './routes/billing';
import webhooksRoutes      from './routes/webhooks';
import healthRoutes        from './routes/health';
import cronRoutes          from './routes/cron';
import adminRoutes         from './routes/admin';
import galleryRoutes       from './routes/gallery';
import teamRoutes          from './routes/team';
import advancedRoutes      from './routes/advanced';
import enterpriseRoutes    from './routes/enterprise';
import notificationsRoutes from './routes/notifications';

const app  = express();
const PORT = process.env.API_PORT || 4000;

// ── Security ──────────────────────────────────────────────────────────────
app.use(helmet());
app.use(cors({
  origin: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
  credentials: true,
}));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 300, standardHeaders: true }));

// ── Raw body for webhook HMAC verification (BEFORE express.json) ──────────
app.use('/api/webhooks/github',          express.raw({ type: 'application/json' }));
app.use('/api/webhooks/stripe',          express.raw({ type: 'application/json' }));
app.use('/api/webhooks/razorpay',        express.raw({ type: 'application/json' }));
app.use('/api/billing/stripe/webhook',   express.raw({ type: 'application/json' }));
app.use('/api/billing/razorpay/webhook', express.raw({ type: 'application/json' }));

// ── Body parsing ──────────────────────────────────────────────────────────
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// ── Routes ────────────────────────────────────────────────────────────────
app.use('/api/auth',          authRoutes);
app.use('/api/build',         buildRoutes);
app.use('/api/projects',      projectsRoutes);
app.use('/api/files',         filesRoutes);
app.use('/api/chat',          chatRoutes);
app.use('/api/credits',       creditsRoutes);
app.use('/api/billing',       billingRoutes);
app.use('/api/webhooks',      webhooksRoutes);
app.use('/api/health',        healthRoutes);
app.use('/api/cron',          cronRoutes);
app.use('/api/admin',         adminRoutes);
app.use('/api/gallery',       galleryRoutes);
app.use('/api/team',          teamRoutes);
app.use('/api/advanced',      advancedRoutes);
app.use('/api/enterprise',    enterpriseRoutes);
app.use('/api/notifications', notificationsRoutes);

// ── Info endpoint ─────────────────────────────────────────────────────────
app.get('/api/info', (_, res) => res.json({
  name: 'NeuraFix API',
  version: '1.0.0',
  agents: 36,
  status: 'operational',
}));

// ── Error handler ─────────────────────────────────────────────────────────
app.use((err: any, _req: any, res: any, _next: any) => {
  console.error('[Error]', err.message);
  res.status(err.status || 500).json({ error: err.message || 'Internal Server Error' });
});

// ── Start ─────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🚀 NeuraFix v1.0.0 API  →  http://localhost:${PORT}`);
  registerAllAgents();
  phaseManager.logStartup();
});

export default app;
