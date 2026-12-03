import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';

export function notFoundHandler(_req, res) {
  res.status(404).json({ error: 'Endpoint tidak ditemukan.' });
}

export function errorHandler(err, req, res, _next) {
  if (err?.name === 'ZodError') {
    const issues = err.issues?.map((i) => ({ path: i.path.join('.'), message: i.message })) || [];
    return res.status(400).json({
      error: issues[0]?.message || 'Data masukan tidak valid.',
      issues,
    });
  }

  if (err?.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'Ukuran file melebihi batas maksimal 15 MB.' });
  }

  if (err?.code === '23505') {
    return res.status(409).json({ error: 'Data dengan kode atau email tersebut sudah terdaftar.' });
  }

  const status = err.statusCode || err.status || 500;
  logger.error('API Error', {
    status,
    method: req.method,
    path: req.originalUrl,
    error: err.message,
    stack: env.isProd ? undefined : err.stack,
  });

  res.status(status).json({
    error: status >= 500 && env.isProd ? 'Terjadi kesalahan pada server. Tim kami telah diberitahu.' : err.message || 'Terjadi kesalahan.',
  });
}
