import { api } from './api.js';

export const FREE_SHIPPING_THRESHOLD = 299;
const SHIPPING_REQUEST_TIMEOUT_MS = 10000;

const FALLBACK_SHIPPING_OPTIONS = [
  { id: 'pac', name: 'Econômico (PAC)', price: 18.9, deliveryDays: 7 },
  { id: 'sedex', name: 'Expresso (SEDEX)', price: 32.5, deliveryDays: 3 },
];

export function normalizeCep(cep) {
  return String(cep ?? '').replace(/\D/g, '').slice(0, 8);
}

export function getFallbackShippingOptions(cep) {
  const normalizedCep = normalizeCep(cep);
  if (normalizedCep.length !== 8) {
    throw new Error('Informe um CEP válido com 8 dígitos.');
  }

  return FALLBACK_SHIPPING_OPTIONS.map((option) => ({
    ...option,
    cep: normalizedCep,
  }));
}

export async function calculateShippingOptions({
  cep,
  subtotal,
  quantity,
  signal,
}) {
  const normalizedCep = normalizeCep(cep);
  if (normalizedCep.length !== 8) {
    throw new Error('Informe um CEP válido com 8 dígitos.');
  }

  try {
    const { data } = await api.post(
      '/frete/calcular',
      {
        cep: normalizedCep,
        subtotal: Number(Number(subtotal).toFixed(2)),
        quantidade_itens: quantity,
      },
      { signal, timeout: SHIPPING_REQUEST_TIMEOUT_MS },
    );
    if (!Array.isArray(data?.opcoes)) {
      throw new TypeError('A API de frete retornou uma resposta inválida.');
    }

    return {
      options: data.opcoes.map((option) => {
        const price = Number(option.valor);
        const deliveryDays = Number(option.prazo_dias);
        if (
          !option.id ||
          !Number.isFinite(price) ||
          price < 0 ||
          !Number.isFinite(deliveryDays) ||
          deliveryDays < 0
        ) {
          throw new TypeError('A API de frete retornou uma opção inválida.');
        }
        return {
          id: String(option.id),
          name: option.nome || String(option.id),
          price,
          deliveryDays,
          cep: normalizeCep(data.cep || normalizedCep),
        };
      }),
      usedFallback: false,
    };
  } catch (error) {
    if (
      signal?.aborted ||
      error?.name === 'AbortError' ||
      error?.name === 'CanceledError' ||
      error?.code === 'ERR_CANCELED'
    ) {
      throw error;
    }
    if (
      error.response?.status === 404 ||
      (error.isAxiosError && !error.response)
    ) {
      return {
        options: getFallbackShippingOptions(normalizedCep),
        usedFallback: true,
      };
    }
    throw error;
  }
}
