import cors from 'cors';
import cookieParser from 'cookie-parser';
import express from 'express';
import { healthRouter } from './modules/health/health.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { errorHandler } from './lib/errors.js';
import { assetsRouter, publicAssetRouter } from './modules/assets/assets.routes.js';
import { allotmentsRouter } from './modules/allotments/allotments.routes.js';
import { reportsRouter } from './modules/reports/reports.routes.js';

export function createApp() {
  const app = express();
  app.use(cors({ origin: process.env.FRONTEND_URL ?? 'http://localhost:3000', credentials: true }));
  app.use(cookieParser());
  app.use(express.json());
  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/public/assets', publicAssetRouter);
  app.use('/api/assets', assetsRouter);
  app.use('/api/allotments', allotmentsRouter);
  app.use('/api/reports', reportsRouter);
  app.use(errorHandler);
  return app;
}

const app = createApp();
export default app;
