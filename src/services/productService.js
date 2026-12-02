import { api } from './api.js';

const FRESH_DATA_HEADERS = {
  'Cache-Control': 'no-cache',
  Pragma: 'no-cache',
};

export async function getProducts(params = {}, signal) {
  const response = await api.get('/produtos/', {
    params,
    signal,
    headers: FRESH_DATA_HEADERS,
  });
  return response.data;
}

export async function getProduct(productId, signal) {
  const response = await api.get(
    `/produtos/${encodeURIComponent(productId)}`,
    {
      signal,
      headers: FRESH_DATA_HEADERS,
    },
  );
  return response.data;
}
