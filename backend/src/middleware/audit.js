import { query } from '../config/db.js';
import { logger } from '../utils/logger.js';

export async function recordAuditLog({
  userId = null,
  action,
  entityType = null,
  entityId = null,
  req = null,
  details = {},
}) {
  try {
    const ip = req?.ip || req?.headers?.['x-forwarded-for'] || null;
    const ua = req?.headers?.['user-agent'] || null;
    await query(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, ip_address, user_agent, details)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [userId, action, entityType, entityId ? String(entityId) : null, ip, ua, JSON.stringify(details)]
    );
  } catch (err) {
    logger.warn('Failed to write audit log', { action, error: err.message });
  }
}
