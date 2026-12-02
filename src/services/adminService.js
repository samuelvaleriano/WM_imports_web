import { api } from "./api.js";

const ADMIN_STATS_PATH = "/admin/dashboard/resumo";
const ADMIN_ORDERS_PATH = "/admin/pedidos";
const ADMIN_USERS_PATH = "/admin/users";
const PRODUCTS_PATH = "/produtos";
const HERO_BANNER_PATH = "/admin/hero-banner";
const FRESH_DATA_HEADERS = {
  "Cache-Control": "no-cache",
  Pragma: "no-cache",
};

export async function getDashboardStats() {
  const response = await api.get(ADMIN_STATS_PATH, {
    headers: FRESH_DATA_HEADERS,
  });
  return response.data;
}

export async function getMonthlyRevenue(year, month, signal) {
  const response = await api.get("/admin/dashboard/faturamento-mensal", {
    params: { ano: year, ...(month ? { mes: month } : {}) },
    signal,
    headers: FRESH_DATA_HEADERS,
  });
  return response.data;
}

export async function getAdminOrders({
  status,
  paymentStatus = "pago",
  search,
  signal,
} = {}) {
  const response = await api.get(ADMIN_ORDERS_PATH, {
    params: {
      status: paymentStatus,
      ...(status ? { status_entrega: status } : {}),
      ...(search ? { busca: search } : {}),
    },
    signal,
    headers: FRESH_DATA_HEADERS,
  });
  return response.data;
}

export async function getAdminOrder(orderId, signal) {
  const response = await api.get(
    `${ADMIN_ORDERS_PATH}/${encodeURIComponent(orderId)}`,
    { signal },
  );
  return response.data;
}

export async function updateOrder(orderId, statusEntrega) {
  const response = await api.patch(
    `${ADMIN_ORDERS_PATH}/${encodeURIComponent(orderId)}/status-entrega`,
    { status_entrega: statusEntrega },
  );
  return response.data;
}

export async function cancelarPedidoAdmin(pedidoId, motivoCancelamento) {
  const response = await api.post(
    `${ADMIN_ORDERS_PATH}/${encodeURIComponent(pedidoId)}/cancelar`,
    { motivo_cancelamento: motivoCancelamento },
  );
  return response.data;
}

export async function createLojista(data) {
  const response = await api.post(ADMIN_USERS_PATH, {
    ...data,
    role: "admin",
  });
  return response.data;
}

export async function updateProduct(productId, data) {
  const response = await api.patch(`${PRODUCTS_PATH}/${productId}`, data);
  return response.data;
}

export async function deleteProduct(productId) {
  await api.delete(`${PRODUCTS_PATH}/${productId}`);
}

export async function uploadProductImage(file) {
  const formData = new FormData();
  formData.append("arquivo", file);
  const response = await api.post("/admin/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  const imageUrl = response.data.imagem_url || response.data.url;
  if (!imageUrl) throw new Error("A API não retornou a URL da imagem.");
  return imageUrl;
}

export async function getHeroBanner() {
  const response = await api.get(HERO_BANNER_PATH);
  return response.data;
}

export async function updateHeroBanner(data) {
  const response = await api.patch(HERO_BANNER_PATH, data);
  return response.data;
}
