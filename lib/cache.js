import { Redis } from '@upstash/redis';

let redis;

function getRedisClient() {
  if (!redis) {
    redis = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL,
      token: process.env.UPSTASH_REDIS_REST_TOKEN,
    });
  }
  return redis;
}

export async function saveToCache(key, data, ttl = 300) {
  try {
    const client = getRedisClient();
    await client.set(key, JSON.stringify(data), { ex: ttl });
    return true;
  } catch (error) {
    console.error('Cache save error:', error);
    return false;
  }
}

export async function getFromCache(key) {
  try {
    const client = getRedisClient();
    const data = await client.get(key);
    if (!data) return null;
    return typeof data === 'string' ? JSON.parse(data) : data;
  } catch (error) {
    console.error('Cache get error:', error);
    return null;
  }
}

export async function getStaleCache(key, maxAge = 3600) {
  try {
    const data = await getFromCache(key);
    if (!data || !data.timestamp) return null;
    
    const age = (Date.now() - new Date(data.timestamp).getTime()) / 1000;
    if (age > maxAge) return null;
    
    return {
      ...data,
      stale: true,
      age: Math.round(age),
      warning: 'Datos con ' + Math.round(age / 60) + ' minutos de antiguedad'
    };
  } catch (error) {
    return null;
  }
}