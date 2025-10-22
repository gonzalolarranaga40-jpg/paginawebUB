export default async function handler(req, res) {
  const { method, headers, query } = req;

  // Manejo de preflight simple
  if (method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  const segs = Array.isArray(query.path) ? query.path.join('/') : (query.path || '');
  const targetUrl = `http://34.176.250.35:8080/system/api/${segs}`;

  // Leer body completamente para evitar pasar el stream directo
  let body;
  if (method !== 'GET' && method !== 'HEAD') {
    body = await new Promise((resolve, reject) => {
      let data = '';
      req.on('data', (chunk) => (data += chunk));
      req.on('end', () => resolve(data));
      req.on('error', reject);
    });
  }

  const fwdHeaders = {
    'content-type': headers['content-type'] || 'application/json',
    'authorization': headers['authorization'] || '',
    'accept': headers['accept'] || 'application/json',
  };

  try {
    const upstream = await fetch(targetUrl, {
      method,
      headers: fwdHeaders,
      body,
      redirect: 'manual',
    });

    res.status(upstream.status);
    upstream.headers.forEach((value, key) => {
      if (!['content-encoding', 'transfer-encoding'].includes(key)) {
        res.setHeader(key, value);
      }
    });

    const buf = Buffer.from(await upstream.arrayBuffer());
    res.send(buf);
  } catch (e) {
    console.error('Proxy error:', e);
    res.status(502).json({ message: 'Bad gateway', error: String(e?.message || e) });
  }
}


