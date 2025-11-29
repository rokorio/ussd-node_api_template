const Redis = require('ioredis');

const redisHost = process.env.REDIS_HOST || '127.0.0.1';
const redisPort = process.env.REDIS_PORT || 6379;
const redisPassword = process.env.REDIS_PASSWORD || '';

let client;
try {
  client = new Redis({
    host: redisHost,
    port: redisPort,
    password: redisPassword || undefined
  });

  client.on('error', (err) => {
    console.error('Redis error', err);
  });
} catch (err) {
  console.warn('Redis not available, falling back to memory store', err);
  client = null;
}

// Fallback memory store
const memoryStore = new Map();
const DEFAULT_TTL = 300; // 5 minutes

async function setSession(sessionId, data, ttl = DEFAULT_TTL) {
  const value = JSON.stringify(data);
  if (client) {
    await client.setex(sessionId, ttl, value);
    return;
  }
  memoryStore.set(sessionId, { value, expireAt: Date.now() + ttl * 1000 });
}

async function getSession(sessionId) {
  if (client) {
    const v = await client.get(sessionId);
    return v ? JSON.parse(v) : null;
  }
  const entry = memoryStore.get(sessionId);
  if (!entry) return null;
  if (Date.now() > entry.expireAt) {
    memoryStore.delete(sessionId);
    return null;
  }
  return JSON.parse(entry.value);
}

async function deleteSession(sessionId) {
  if (client) {
    await client.del(sessionId);
    return;
  }
  memoryStore.delete(sessionId);
}

module.exports = {
  setSession,
  getSession,
  deleteSession
};
