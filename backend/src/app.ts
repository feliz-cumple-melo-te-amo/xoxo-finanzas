import 'reflect-metadata';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import dotenv from 'dotenv';
import routes from './routes';
import { errorHandler } from './middleware/errorHandler';
import { logger } from './utils/logger';
import { ensureDb } from './config/database';

dotenv.config();

const app = express();

// Middleware
app.use(helmet({
  contentSecurityPolicy: process.env.NODE_ENV === 'production' ? undefined : false,
  crossOriginEmbedderPolicy: false
}));
app.use(compression());

// Orígenes permitidos para llamar a la API desde el navegador.
// En desarrollo se acepta cualquier origen para que funcionen las previews
// (127.0.0.1, IPs de LAN, proxies de la plataforma) sin editar .env.
// En producción solo se permite la lista explícita de CORS_ORIGINS.
const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:3000,http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const isProduction = process.env.NODE_ENV === 'production';

app.use(cors({
  origin(origin, callback) {
    // Sin Origin: curl, health checks y peticiones mismo-origen.
    if (!origin || !isProduction || allowedOrigins.includes(origin)) {
      callback(null, true);
      return;
    }
    logger.warn(`CORS blocked origin: ${origin}`);
    callback(null, false);
  },
  credentials: true
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Logging middleware
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.path}`);
  next();
});

// Health check (independent of database)
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// Initialize the database lazily on the first API request (serverless-friendly)
app.use('/api/v1', async (req, res, next) => {
  try {
    await ensureDb();
    next();
  } catch (error) {
    next(error);
  }
});

// Routes
app.use('/api/v1', routes);

// Error handler
app.use(errorHandler);

export default app;
