import { env } from '../config/env.js';

function writeLog(level, message, meta = {}) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    service: 'karsakode-api',
    message,
    ...meta,
  };
  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  info: (msg, meta) => writeLog('info', msg, meta),
  warn: (msg, meta) => writeLog('warn', msg, meta),
  error: (msg, meta) => writeLog('error', msg, meta),
  async alertPaymentFailure(title, details = {}) {
    writeLog('error', `[PAYMENT_ALERT] ${title}`, details);
    if (env.alertWebhookUrl) {
      try {
        await fetch(env.alertWebhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: `🚨 [KarsaKode Payment Alert] ${title}\n${JSON.stringify(details, null, 2)}`,
          }),
        });
      } catch (err) {
        writeLog('error', 'Failed sending external payment alert webhook', { error: err.message });
      }
    }
  },
};
