const DOLARAPI_TYPE_MAP = {
  oficial: 'oficial',
  blue: 'blue',
  mep: 'bolsa',
  ccl: 'contadoconliqui',
  tarjeta: 'tarjeta',
  mayorista: 'mayorista'
};

const DOLARSI_NAME_MAP = {
  oficial: 'Dolar Oficial',
  blue: 'Dolar Blue',
  mep: 'Dolar Bolsa',
  ccl: 'Dolar Contado con Liqui',
  tarjeta: 'Dolar turista',
  mayorista: 'Dolar Mayorista'
};

async function fetchBluelytics(tipo) {
  if (!['oficial', 'blue'].includes(tipo)) {
    throw new Error('Bluelytics no soporta tipo: ' + tipo);
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3000);

  try {
    const response = await fetch('https://api.bluelytics.com.ar/v2/latest', {
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    if (!response.ok) throw new Error('HTTP ' + response.status);
    const data = await response.json();
    
    return {
      compra: data[tipo].value_buy,
      venta: data[tipo].value_sell,
      promedio: data[tipo].value_avg,
      fecha: data.last_update,
      fuente: 'Bluelytics'
    };
  } catch (error) {
    clearTimeout(timeoutId);
    throw new Error('Bluelytics error: ' + error.message);
  }
}

async function fetchDolarAPI(tipo) {
  const apiType = DOLARAPI_TYPE_MAP[tipo];
  if (!apiType) throw new Error('DolarAPI no soporta tipo: ' + tipo);

  const url = 'https://dolarapi.com/v1/dolares/' + apiType;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3000);

  try {
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (!response.ok) throw new Error('HTTP ' + response.status);
    const data = await response.json();
    
    return {
      compra: data.compra,
      venta: data.venta,
      promedio: (data.compra + data.venta) / 2,
      fecha: data.fechaActualizacion,
      fuente: 'DolarAPI'
    };
  } catch (error) {
    clearTimeout(timeoutId);
    throw new Error('DolarAPI error: ' + error.message);
  }
}

async function fetchDolarSi(tipo) {
  const nombreBuscado = DOLARSI_NAME_MAP[tipo];
  if (!nombreBuscado) throw new Error('DolarSi no soporta tipo: ' + tipo);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch(
      'https://www.dolarsi.com/api/api.php?type=valoresprincipales',
      { signal: controller.signal }
    );
    clearTimeout(timeoutId);

    if (!response.ok) throw new Error('HTTP ' + response.status);
    const data = await response.json();
    const dolarData = data.find(d => d.casa.nombre === nombreBuscado);

    if (!dolarData) throw new Error('Tipo ' + tipo + ' no encontrado');

    const compra = parseFloat(dolarData.casa.compra.replace(',', '.'));
    const venta = parseFloat(dolarData.casa.venta.replace(',', '.'));

    return {
      compra,
      venta,
      promedio: (compra + venta) / 2,
      fecha: dolarData.casa.fecha || new Date().toISOString(),
      fuente: 'DolarSi'
    };
  } catch (error) {
    clearTimeout(timeoutId);
    throw new Error('DolarSi error: ' + error.message);
  }
}

function validateDolarData(data) {
  if (!data || !data.compra || !data.venta) return false;
  if (data.compra <= 0 || data.venta <= 0) return false;
  if (data.venta < data.compra) return false;
  if (data.compra < 100 || data.compra > 10000) return false;
  return true;
}

function getProviderStrategy(tipo) {
  if (['oficial', 'blue'].includes(tipo)) {
    return ['bluelytics', 'dolarapi', 'dolarsi'];
  }
  return ['dolarapi', 'dolarsi'];
}

export async function fetchDolarWithFallback(tipo) {
  const strategy = getProviderStrategy(tipo);
  const errors = [];

  for (const providerName of strategy) {
    try {
      let data;
      
      if (providerName === 'bluelytics') data = await fetchBluelytics(tipo);
      else if (providerName === 'dolarapi') data = await fetchDolarAPI(tipo);
      else if (providerName === 'dolarsi') data = await fetchDolarSi(tipo);
      else continue;

      if (validateDolarData(data)) {
        console.log('OK ' + tipo + ': ' + providerName + ' success');
        return { ...data, tipo, timestamp: new Date().toISOString() };
      }
    } catch (error) {
      console.warn('FAIL ' + providerName + ' failed:', error.message);
      errors.push({ provider: providerName, error: error.message });
    }
  }

  throw new Error('Todos los proveedores fallaron');
}