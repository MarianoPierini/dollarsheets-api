export function isValidTipo(tipo) {
  const valid = ['oficial', 'blue', 'mep', 'ccl', 'tarjeta', 'mayorista'];
  return valid.includes(tipo);
}

export function formatResponse(data, success = true) {
  return {
    success,
    data,
    timestamp: new Date().toISOString()
  };
}

export function formatError(message, code = 500) {
  return {
    success: false,
    error: { message, code },
    timestamp: new Date().toISOString()
  };
}

export function getCacheKey(tipo, attr = null) {
  return attr ? `dolar:${tipo}:${attr}` : `dolar:${tipo}`;
}