/**
 * KAAVAL VIZHI / VIGIL Backend Server
 * Express + Socket.IO + Adaptive Cyber Patrol Scheduler + Controlled Test-Site Server + OpenAPI 3.1.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { Server as SocketIOServer } from 'socket.io';
import { config, ROOT_DIR } from './config/env.js';
import { store } from './db/store.js';
import { graphEngine } from './db/graphStore.js';
import { createRateLimiter, sendError } from './middleware/security.js';
import { patrolScheduler } from './services/patrolScheduler.js';
import { createTestSiteApp } from './services/testSiteServer.js';

import authRoutes from './routes/authRoutes.js';
import citizenRoutes from './routes/citizenRoutes.js';
import complaintRoutes from './routes/complaintRoutes.js';
import investigationRoutes from './routes/investigationRoutes.js';
import patrolRoutes from './routes/patrolRoutes.js';
import financialRoutes from './routes/financialRoutes.js';
import graphRoutes from './routes/graphRoutes.js';
import verificationRoutes from './routes/verificationRoutes.js';
import evidenceRoutes from './routes/evidenceRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import adminRoutes from './routes/adminRoutes.js';

export async function createVigilServer({ startScheduler = false } = {}) {
  await store.init();
  await graphEngine.init();

  const app = express();
  const server = http.createServer(app);

  const corsOriginHandler =
    config.corsOrigin === '*'
      ? true
      : (origin, cb) => {
          if (!origin) return cb(null, true);
          const clean = origin.replace(/\/+$/, '');
          if (config.corsOrigin.includes(clean)) return cb(null, true);
          return cb(new Error(`Origin ${origin} not permitted by VIGIL CORS policy`));
        };

  const io = new SocketIOServer(server, {
    cors: {
      origin: config.corsOrigin === '*' ? '*' : config.corsOrigin,
      methods: ['GET', 'POST', 'PUT', 'DELETE'],
      credentials: config.corsOrigin !== '*',
    },
  });

  app.set('io', io);
  patrolScheduler.attachSocket(io);
  if (startScheduler) {
    patrolScheduler.start();
  }

  app.use(helmet({ crossOriginResourcePolicy: false }));
  app.use(
    cors({
      origin: corsOriginHandler,
      credentials: config.corsOrigin !== '*',
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );
  app.use(express.json({ limit: '15mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Global & Auth Rate Limiters
  app.use('/api/auth', createRateLimiter({ windowMs: 60_000, max: 30, keyPrefix: 'police-auth' }));
  app.use('/api', createRateLimiter({ windowMs: 60_000, max: 300, keyPrefix: 'general-api' }));

  const healthPayload = () => ({
    status: 'ok',
    service: 'kaaval-vizhi-vigil-backend',
    mode: config.mode,
    storageMode: store.storageMode,
    mongodbConnected: store.mongoConnected,
    mongodbDatabase: store.mongoConnected ? store.mongoDbName : null,
    graphMode: graphEngine.mode,
    patrolSchedulerRunning: patrolScheduler.running,
    complaintsLoaded: store.data.complaints.length,
    citizensRegistered: store.data.citizens.length,
    timestamp: new Date().toISOString(),
  });
  app.get('/api/health', (_req, res) => res.json(healthPayload()));
  app.get('/healthz', (_req, res) => res.json(healthPayload()));

  // Serve live OpenAPI 3.1 Specification for frontend team & Swagger/Postman import
  app.get('/api/openapi.json', (_req, res) => {
    const specPath = path.join(ROOT_DIR, 'docs', 'openapi.json');
    if (!fs.existsSync(specPath)) {
      return sendError(res, 404, 'OpenAPI specification file not found.', 'NOT_FOUND');
    }
    res.setHeader('Content-Type', 'application/json');
    return res.sendFile(specPath);
  });

  // Mount controlled test-site routes directly on the main app too (single-port PaaS compatibility)
  app.use(createTestSiteApp());

  app.use('/api/auth', authRoutes);
  app.use('/api/citizen', citizenRoutes);
  app.use('/api/complaints', complaintRoutes);
  app.use('/api/investigations', investigationRoutes);
  app.use('/api/patrol', patrolRoutes);
  app.use('/api/financial', financialRoutes);
  app.use('/api/graph', graphRoutes);
  app.use('/api/verification', verificationRoutes);
  app.use('/api/evidence', evidenceRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/admin', adminRoutes);

  // Standardized JSON 404 & Error Handlers (never leak HTML stack traces)
  app.use('/api', (_req, res) => sendError(res, 404, 'API endpoint not found.', 'NOT_FOUND'));
  app.use((err, _req, res, _next) => {
    const status = err.status || 500;
    return sendError(res, status, err.message || 'Internal server error.', err.code || 'INTERNAL_ERROR');
  });

  io.on('connection', (socket) => {
    socket.emit('vigil:connected', {
      mode: config.mode,
      storageMode: store.storageMode,
      patrolSchedulerRunning: patrolScheduler.running,
      timestamp: new Date().toISOString(),
    });
  });

  return { app, server, io };
}

const isDirectRun = process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('/src/server.js');
if (isDirectRun) {
  const { server } = await createVigilServer({ startScheduler: true });
  server.listen(config.port, '0.0.0.0', () => {
    console.log(
      `[KAAVAL VIZHI / VIGIL Backend] Listening on http://127.0.0.1:${config.port} (Mode: ${config.mode}, Storage: ${store.storageMode}, Adaptive Patrol: ON)`
    );
  });

  if (config.enableStandaloneTestSitePort && config.testSitePort !== config.port) {
    const testSiteApp = createTestSiteApp();
    testSiteApp.listen(config.testSitePort, '0.0.0.0', () => {
      console.log(`[VIGIL Controlled Test Sites] Listening on http://127.0.0.1:${config.testSitePort}/sites/finvest-vip`);
    });
  }
}
