import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FiArrowLeft, FiBox, FiSearch, FiTruck } from 'react-icons/fi';
import { toast } from 'react-toastify';
import Header from '../../components/Header/Header.jsx';
import {
  cancelarPedidoAdmin,
  getAdminOrders,
  updateOrder,
} from '../../services/adminService.js';
import {
  notifyStoreDataChanged,
  subscribeToStoreDataChanged,
} from '../../services/storeRefresh.js';
import CancelOrderModal from './CancelOrderModal.jsx';
import styles from './OrdersPage.module.css';

const ORDER_FILTERS = [
  { value: 'aguardando_envio', label: 'Pendentes' },
  { value: 'enviado', label: 'Enviados' },
  { value: 'entregue', label: 'Entregues' },
  { value: 'expedidos', label: 'Vendas expedidas' },
  { value: 'todos', label: 'Todos' },
  { value: 'cancelado', label: 'Cancelados' },
];

const DELIVERY_STATUSES = {
  aguardando_envio: 'Aguardando envio',
  enviado: 'Enviado',
  entregue: 'Entregue',
  cancelado: 'Cancelado',
};

function formatCurrency(value) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number(value) || 0);
}

function formatDate(value) {
  if (!value) return 'Data não informada';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Data não informada'
    : date.toLocaleString('pt-BR');
}

function getDeliveryCountdown(order) {
  if (!order.data_limite_entrega) {
    return order.prazo_entrega_dias
      ? `Prazo estimado: ${order.prazo_entrega_dias} dias`
      : 'Prazo de entrega não informado';
  }

  const deadline = new Date(order.data_limite_entrega);
  if (Number.isNaN(deadline.getTime())) return 'Prazo de entrega não informado';
  const remainingDays = Math.ceil((deadline.getTime() - Date.now()) / 86400000);
  if (remainingDays > 1) return `Entrega estimada em ${remainingDays} dias`;
  if (remainingDays === 1) return 'Entrega estimada para amanhã';
  if (remainingDays === 0) return 'Prazo estimado termina hoje';
  return `Prazo estimado vencido há ${Math.abs(remainingDays)} dias`;
}

function matchesFilter(order, filter) {
  if (filter === 'todos') return true;
  if (filter === 'expedidos') {
    return ['enviado', 'entregue'].includes(order.status_entrega);
  }
  if (filter === 'cancelado') {
    return order.status === 'cancelado' || order.status_entrega === 'cancelado';
  }
  return order.status_entrega === filter;
}

export default function OrdersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedFilter = searchParams.get('status') || 'aguardando_envio';
  const activeFilter = ORDER_FILTERS.some(({ value }) => value === requestedFilter)
    ? requestedFilter
    : 'aguardando_envio';
  const searchTerm = searchParams.get('busca') || '';
  const [refreshVersion, setRefreshVersion] = useState(0);
  const requestKey = `${activeFilter}\u0000${searchTerm}\u0000${refreshVersion}`;
  const [requestResult, setRequestResult] = useState({
    key: '',
    orders: [],
    error: '',
  });
  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const [cancellingOrderId, setCancellingOrderId] = useState(null);
  const [orderToCancel, setOrderToCancel] = useState(null);
  const loading = requestResult.key !== requestKey;
  const error =
    requestResult.key === requestKey ? requestResult.error : '';
  const orders =
    requestResult.key === requestKey ? requestResult.orders : [];

  useEffect(
    () => subscribeToStoreDataChanged(() => {
      setRefreshVersion((current) => current + 1);
    }),
    [],
  );

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const status = ['todos', 'expedidos', 'cancelado'].includes(activeFilter)
      ? undefined
      : activeFilter;
    const paymentStatus = activeFilter === 'cancelado' ? 'cancelado' : 'pago';

    getAdminOrders({
      status,
      paymentStatus,
      search: searchTerm,
      signal: controller.signal,
    })
      .then((data) => {
        if (!active) return;
        const results = Array.isArray(data) ? data : data.orders || [];
        setRequestResult({
          key: requestKey,
          orders: results.filter((order) => matchesFilter(order, activeFilter)),
          error: '',
        });
      })
      .catch((requestError) => {
        if (!active || controller.signal.aborted) return;
        console.error('Erro ao carregar pedidos do lojista:', requestError);
        setRequestResult({
          key: requestKey,
          orders: [],
          error: 'Não foi possível carregar os pedidos.',
        });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [activeFilter, requestKey, searchTerm]);

  const setFilter = (filter) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('status', filter);
    setSearchParams(nextParams, { replace: true });
  };

  const handleSearch = (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const searchValue = String(formData.get('busca') || '');
    const nextParams = new URLSearchParams(searchParams);
    if (searchValue.trim()) {
      nextParams.set('busca', searchValue.trim());
    } else {
      nextParams.delete('busca');
    }
    setSearchParams(nextParams, { replace: true });
  };

  const handleDeliveryStatus = async (order) => {
    const nextStatus =
      order.status_entrega === 'aguardando_envio' ? 'enviado' : 'entregue';
    setUpdatingOrderId(order.id);
    try {
      const updatedOrder = await updateOrder(order.id, nextStatus);
      setRequestResult((current) => {
        if (current.key !== requestKey) return current;
        return {
          ...current,
          orders: current.orders
            .map((item) => (item.id === order.id ? updatedOrder : item))
            .filter((item) => matchesFilter(item, activeFilter)),
        };
      });
      toast.success(
        nextStatus === 'enviado'
          ? 'Pedido marcado como enviado.'
          : 'Pedido marcado como entregue.',
      );
    } catch (requestError) {
      console.error('Erro ao atualizar a entrega do pedido:', requestError);
      toast.error('Não foi possível atualizar o status do pedido.');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleCancellation = async (reason) => {
    if (!orderToCancel) return;
    setCancellingOrderId(orderToCancel.id);
    try {
      await cancelarPedidoAdmin(orderToCancel.id, reason);
      setRequestResult((current) => {
        if (current.key !== requestKey) return current;
        return {
          ...current,
          orders: current.orders.filter((item) => item.id !== orderToCancel.id),
        };
      });
      setOrderToCancel(null);
      notifyStoreDataChanged();
      toast.success('Venda cancelada. O estoque e as notificações foram atualizados.');
    } catch (requestError) {
      console.error('Erro ao cancelar venda:', requestError);
      toast.error(
        requestError.response?.data?.detail ||
          'Não foi possível cancelar esta venda.',
      );
    } finally {
      setCancellingOrderId(null);
    }
  };

  return (
    <>
      <Header />
      <main className={styles.page}>
        <div className={styles.content}>
          <Link to="/admin" className={styles.backLink}>
            <FiArrowLeft size={17} /> Voltar ao dashboard
          </Link>
          <div className={styles.heading}>
            <div>
              <p className={styles.eyebrow}>PAINEL DO LOJISTA</p>
              <h1>Gestão de pedidos</h1>
              <p>Consulte dados dos clientes e acompanhe cada entrega.</p>
            </div>
            <form className={styles.search} onSubmit={handleSearch}>
              <label className={styles.visuallyHidden} htmlFor="order-search">
                Buscar por cliente ou número do pedido
              </label>
              <input
                id="order-search"
                key={searchTerm}
                name="busca"
                defaultValue={searchTerm}
                placeholder="Cliente ou número do pedido"
              />
              <button type="submit" aria-label="Buscar pedidos">
                <FiSearch size={18} />
              </button>
            </form>
          </div>

          <nav className={styles.filters} aria-label="Filtrar fluxo de pedidos">
            {ORDER_FILTERS.map((filter) => (
              <button
                type="button"
                key={filter.value}
                className={
                  activeFilter === filter.value ? styles.activeFilter : ''
                }
                onClick={() => setFilter(filter.value)}
                aria-pressed={activeFilter === filter.value}
              >
                {filter.label}
              </button>
            ))}
          </nav>

          {loading ? (
            <div className={styles.state} role="status">Carregando pedidos...</div>
          ) : error ? (
            <div className={styles.stateError} role="alert">{error}</div>
          ) : orders.length === 0 ? (
            <div className={styles.state}>
              <FiBox size={30} />
              Nenhum pedido encontrado neste filtro.
            </div>
          ) : (
            <section className={styles.orderList} aria-label="Pedidos">
              {orders.map((order) => {
                const firstItem = order.itens?.[0];
                const isCancelled =
                  order.status === 'cancelado' ||
                  order.status_entrega === 'cancelado';
                const deliveryStatus =
                  isCancelled
                    ? 'Cancelado'
                    : DELIVERY_STATUSES[order.status_entrega] || 'Status desconhecido';
                const statusClass = isCancelled ? 'cancelado' : order.status_entrega;
                const nextStatus = !isCancelled && order.status_entrega === 'aguardando_envio'
                    ? 'enviado'
                    : !isCancelled && order.status_entrega === 'enviado'
                      ? 'entregue'
                      : null;
                const canCancel =
                  !isCancelled &&
                  order.status !== 'cancelado' &&
                  order.status_entrega !== 'entregue';

                return (
                  <article className={styles.orderCard} key={order.id}>
                    <Link
                      to={`/admin/pedidos/${order.id}`}
                      className={styles.orderContent}
                    >
                      <div className={styles.thumbnail}>
                        {firstItem?.imagem_url ? (
                          <img src={firstItem.imagem_url} alt="" loading="lazy" />
                        ) : (
                          <FiBox size={28} aria-hidden="true" />
                        )}
                      </div>
                      <div className={styles.orderInfo}>
                        <div className={styles.orderTitle}>
                          <h2>Pedido #{order.id}</h2>
                          <span className={`${styles.status} ${styles[statusClass] || ''}`}>
                            {deliveryStatus}
                          </span>
                        </div>
                        <p className={styles.customer}>
                          {order.cliente?.nome || 'Cliente'}
                          {order.cliente?.email && <span>{order.cliente.email}</span>}
                        </p>
                        <p className={styles.orderMeta}>
                          Compra: {formatDate(order.created_at)}
                        </p>
                        <p className={styles.address}>
                          {order.endereco_entrega || 'Retirada na loja'}
                        </p>
                        <div className={styles.orderSummary}>
                          <span>
                            {firstItem
                              ? `${firstItem.nome} · ${firstItem.tamanho} · ${firstItem.quantidade} un.`
                              : 'Itens do pedido'}
                            {order.itens?.length > 1
                              ? ` + ${order.itens.length - 1} item(ns)`
                              : ''}
                          </span>
                          <strong>{formatCurrency(order.total)}</strong>
                        </div>
                        <p className={styles.deliveryEstimate}>
                          <FiTruck size={16} aria-hidden="true" />
                          {order.modalidade_frete || 'Frete não informado'}
                          {order.prazo_entrega_dias
                            ? ` · ${order.prazo_entrega_dias} dias estimados`
                            : ''}
                          {order.data_limite_entrega
                            ? ` · ${getDeliveryCountdown(order)}`
                            : ''}
                        </p>
                        {isCancelled && order.motivo_cancelamento && (
                          <p className={styles.cancelReason}>
                            Motivo: {order.motivo_cancelamento}
                          </p>
                        )}
                      </div>
                    </Link>
                    <div className={styles.cardActions}>
                      {nextStatus && (
                        <button
                          type="button"
                          onClick={() => handleDeliveryStatus(order)}
                          disabled={
                            updatingOrderId === order.id ||
                            cancellingOrderId === order.id
                          }
                        >
                          {updatingOrderId === order.id
                            ? 'Salvando...'
                            : nextStatus === 'enviado'
                              ? 'Marcar como enviado'
                              : 'Marcar como entregue'}
                        </button>
                      )}
                      {canCancel && (
                        <button
                          type="button"
                          className={styles.cancelButton}
                          onClick={() => setOrderToCancel(order)}
                          disabled={
                            updatingOrderId === order.id ||
                            cancellingOrderId === order.id
                          }
                        >
                          Cancelar Venda
                        </button>
                      )}
                      <Link to={`/admin/pedidos/${order.id}`}>Ver detalhes</Link>
                    </div>
                  </article>
                );
              })}
            </section>
          )}
        </div>
      </main>
      {orderToCancel && (
        <CancelOrderModal
          onClose={() => setOrderToCancel(null)}
          onConfirm={handleCancellation}
          loading={cancellingOrderId === orderToCancel.id}
        />
      )}
    </>
  );
}
