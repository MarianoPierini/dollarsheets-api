import { fetchDolarWithFallback } from '../lib/providers.js';
import { saveToCache, getFromCache, getStaleCache } from '../lib/cache.js';
import { isValidTipo, formatResponse, formatError, getCacheKey } from '../lib/utils.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') {
    return res.status(405).json(formatError('Method not allowed', 405));
  }

  try {
    const { tipo, attr, todos } = req.query;

    if (todos === 'true') {
      const tipos = ['oficial', 'blue', 'mep', 'ccl', 'tarjeta', 'mayorista'];
      const results = {};
      
      await Promise.all(
        tipos.map(async (t) => {
          try {
            results[t] = await fetchWithCache(t);
          } catch (error) {
            results[t] = { error: error.message };
          }
        })
      );
      
      return res.status(200).json(formatResponse(results));
    }

    if (!tipo) {
      return res.status(400).json(
        formatError('Parameter tipo required. Ex: ?tipo=blue', 400)
      );
    }

    if (!isValidTipo(tipo)) {
      return res.status(400).json(
        formatError(
          'Invalid tipo: ' + tipo + '. Valid: oficial, blue, mep, ccl, tarjeta, mayorista',
          400
        )
      );
    }

    const result = await fetchWithCache(tipo);

    if (attr) {
      if (!result[attr]) {
        return res.status(400).json(
          formatError('Attribute ' + attr + ' does not exist', 400)
        );
      }
      return res.status(200).json(formatResponse({ [attr]: result[attr] }));
    }

    return res.status(200).json(formatResponse(result));

  } catch (error) {
    console.error('Handler error:', error);
    return res.status(500).json(
      formatError(error.message || 'Internal error', 500)
    );
  }
}

async function fetchWithCache(tipo) {
  const cacheKey = getCacheKey(tipo);
  const cached = await getFromCache(cacheKey);
  
  if (cached) {
    console.log('Cache hit: ' + tipo);
    return cached;
  }

  console.log('Cache miss: ' + tipo);

  try {
    const data = await fetchDolarWithFallback(tipo);
    await saveToCache(cacheKey, data, 300);
    return data;
  } catch (error) {
    const stale = await getStaleCache(cacheKey, 3600);
    if (stale) {
      console.log('Stale cache: ' + tipo);
      return stale;
    }
    throw error;
  }
}