import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FiArrowLeft, FiBox, FiCheckCircle, FiTruck } from 'react-icons/fi';
import { toast } from 'react-toastify';
import Header from '../../components/Header/Header.jsx';
import {
  cancelarPedidoAdmin,
  getAdminOrder,
  updateOrder,
} from '../../services/adminService.js';
import { notifyStoreDataChanged } from '../../services/storeRefresh.js';
import CancelOrderModal from './CancelOrderModal.jsx';
import styles from './OrderDetailsPage.module.css';

const DELIVERY_STEPS = [
  { value: 'aguardando_envio', label: 'Pendente' },
  { value: 'enviado', label: 'Enviado' },
  { value: 'entregue', label: 'Entregue' },
];

function formatCurrency(value) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number(value) || 0);
}

function formatDate(value) {
  if (!value) return 'Não informado';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Não informado'
    : date.toLocaleString('pt-BR');
}

function getDeliveryCountdown(order) {
  if (!order.data_limite_entrega) {
    return order.prazo_entrega_dias
      ? `${order.prazo_entrega_dias} dias estimados pelo frete`
      : 'Prazo não informado';
  }
  const deadline = new Date(order.data_limite_entrega);
  if (Number.isNaN(deadline.getTime())) return 'Prazo não informado';
  const remainingDays = Math.ceil((deadline.getTime() - Date.now()) / 86400000);
  if (remainingDays > 1) return `Restam ${remainingDays} dias`;
  if (remainingDays === 1) return 'Restam 24 horas';
  if (remainingDays === 0) return 'Prazo estimado termina hoje';
  return `Prazo excedido há ${Math.abs(remainingDays)} dias`;
}

export default function OrderDetailsPage() {
  const { orderId } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    getAdminOrder(orderId, controller.signal)
      .then((data) => {
        if (active) setOrder(data);
      })
      .catch((requestError) => {
        if (!active || controller.signal.aborted) return;
        console.error('Erro ao carregar detalhes do pedido:', requestError);
        setError('Não foi possível carregar os detalhes deste pedido.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [orderId]);

  const handleStatusChange = async () => {
    const nextStatus =
      order.status_entrega === 'aguardando_envio' ? 'enviado' : 'entregue';
    setSaving(true);
    try {
      setOrder(await updateOrder(order.id, nextStatus));
      toast.success(
        nextStatus === 'enviado'
          ? 'Pedido marcado como enviado.'
          : 'Pedido marcado como entregue.',
      );
    } catch (requestError) {
      console.error('Erro ao atualizar o status de entrega:', requestError);
      toast.error('Não foi possível atualizar o status do pedido.');
    } finally {
      setSaving(false);
    }
  };

  const nextStatus =
    order?.status !== 'cancelado' && order?.status_entrega === 'aguardando_envio'
      ? 'enviado'
      : order?.status !== 'cancelado' && order?.status_entrega === 'enviado'
        ? 'entregue'
        : null;
  const isCancelled =
    order?.status === 'cancelado' || order?.status_entrega === 'cancelado';
  const canCancel =
    !isCancelled &&
    order &&
    order.status !== 'cancelado' &&
    order.status_entrega !== 'entregue';

  const handleCancellation = async (reason) => {
    setCancelling(true);
    try {
      const result = await cancelarPedidoAdmin(order.id, reason);
      const canceledOrder =
        result?.pedido && typeof result.pedido === 'object'
          ? result.pedido
          : result;
      setOrder((current) => ({
        ...current,
        ...(canceledOrder && typeof canceledOrder === 'object'
          ? canceledOrder
          : {}),
        status:
          canceledOrder?.status === 'cancelado'
            ? canceledOrder.status
            : 'cancelado',
        status_entrega:
          canceledOrder?.status_entrega === 'entregue'
            ? canceledOrder.status_entrega
            : 'cancelado',
        motivo_cancelamento:
          canceledOrder?.motivo_cancelamento ?? (reason || null),
      }));
      setCancelDialogOpen(false);
      notifyStoreDataChanged();
      toast.success('Venda cancelada. O estoque e as notificações foram atualizados.');
    } catch (requestError) {
      console.error('Erro ao cancelar venda:', requestError);
      toast.error(
        requestError.response?.data?.detail ||
          'Não foi possível cancelar esta venda.',
      );
    } finally {
      setCancelling(false);
    }
  };

  return (
    <>
      <Header />
      <main className={styles.page}>
        <div className={styles.content}>
          <Link to="/admin/pedidos" className={styles.backLink}>
            <FiArrowLeft size={17} /> Voltar aos pedidos
          </Link>
          {loading ? (
            <div className={styles.state} role="status">Carregando pedido...</div>
          ) : error ? (
            <div className={styles.error} role="alert">{error}</div>
          ) : order ? (
            <>
              <header className={styles.heading}>
                <div>
                  <p className={styles.eyebrow}>ACOMPANHAMENTO DE PEDIDO</p>
                  <h1>Pedido #{order.id}</h1>
                  <p>Comprado em {formatDate(order.created_at)}</p>
                </div>
                {(nextStatus || canCancel) && (
                  <div className={styles.headingActions}>
                    {nextStatus && (
                      <button
                        type="button"
                        className={styles.primaryAction}
                        onClick={handleStatusChange}
                        disabled={saving || cancelling}
                      >
                        {saving
                          ? 'Salvando...'
                          : nextStatus === 'enviado'
                            ? 'Marcar como enviado'
                            : 'Marcar como entregue'}
                      </button>
                    )}
                    {canCancel && (
                      <button
                        type="button"
                        className={styles.cancelAction}
                        onClick={() => setCancelDialogOpen(true)}
                        disabled={saving || cancelling}
                      >
                        Cancelar Venda
                      </button>
                    )}
                  </div>
                )}
              </header>

              <section className={styles.statusCard} aria-label="Status de entrega">
                <div className={styles.statusHeading}>
                  <FiTruck size={20} />
                  <div>
                    <strong className={isCancelled ? styles.canceledBadge : ''}>
                      {isCancelled
                        ? 'Cancelado'
                        : DELIVERY_STEPS.find(
                            (step) => step.value === order.status_entrega,
                          )?.label || order.status_entrega}
                    </strong>
                    <span>Status do pagamento: {order.status}</span>
                  </div>
                </div>
                {isCancelled ? (
                  <div className={styles.cancellationReason}>
                    <strong>Motivo do cancelamento</strong>
                    <p>{order.motivo_cancelamento || 'Motivo não informado.'}</p>
                  </div>
                ) : (
                  <ol className={styles.timeline}>
                    {DELIVERY_STEPS.map((step, index) => {
                      const activeIndex = DELIVERY_STEPS.findIndex(
                        (item) => item.value === order.status_entrega,
                      );
                      const complete = index <= activeIndex;
                      const date =
                        step.value === 'enviado'
                          ? order.data_envio
                          : step.value === 'entregue'
                            ? order.data_entrega
                            : order.data_pagamento;
                      return (
                        <li
                          key={step.value}
                          className={complete ? styles.stepComplete : ''}
                        >
                          <span className={styles.stepMarker}>
                            {complete ? <FiCheckCircle size={16} /> : index + 1}
                          </span>
                          <strong>{step.label}</strong>
                          {date && <small>{formatDate(date)}</small>}
                        </li>
                      );
                    })}
                  </ol>
                )}
              </section>

              <div className={styles.informationGrid}>
                <section className={styles.card}>
                  <h2>Cliente e entrega</h2>
                  <dl>
                    <div><dt>Nome</dt><dd>{order.cliente?.nome || 'Cliente'}</dd></div>
                    <div><dt>E-mail</dt><dd>{order.cliente?.email || 'Não informado'}</dd></div>
                    <div><dt>Endereço</dt><dd>{order.endereco_entrega || 'Retirada na loja'}</dd></div>
                    <div><dt>Comprado em</dt><dd>{formatDate(order.created_at)}</dd></div>
                    <div><dt>Pago em</dt><dd>{formatDate(order.data_pagamento)}</dd></div>
                  </dl>
                </section>
                <section className={styles.card}>
                  <h2>Frete e prazo</h2>
                  <dl>
                    <div><dt>Modalidade</dt><dd>{order.modalidade_frete || 'Não informado'}</dd></div>
                    <div><dt>Prazo estimado</dt><dd>{order.prazo_entrega_dias ? `${order.prazo_entrega_dias} dias` : 'Não informado'}</dd></div>
                    <div><dt>Previsão</dt><dd>{formatDate(order.data_limite_entrega)}</dd></div>
                    <div><dt>Contagem</dt><dd>{getDeliveryCountdown(order)}</dd></div>
                    <div><dt>Frete</dt><dd>{formatCurrency(order.valor_frete)}</dd></div>
                  </dl>
                </section>
              </div>

              <section className={styles.card}>
                <div className={styles.itemsHeading}>
                  <h2>Itens do pedido</h2>
                  <strong>{formatCurrency(order.total)}</strong>
                </div>
                <div className={styles.items}>
                  {(order.itens || []).map((item, index) => (
                    <article
                      className={styles.item}
                      key={`${item.produto_id}-${item.tamanho}-${index}`}
                    >
                      <div className={styles.itemImage}>
                        {item.imagem_url ? (
                          <img src={item.imagem_url} alt="" loading="lazy" />
                        ) : (
                          <FiBox size={25} aria-hidden="true" />
                        )}
                      </div>
                      <div>
                        <h3>{item.nome}</h3>
                        <p>Tamanho {item.tamanho} · Quantidade {item.quantidade}</p>
                      </div>
                      <strong>
                        {formatCurrency(Number(item.preco_unitario) * Number(item.quantidade))}
                      </strong>
                    </article>
                  ))}
                </div>
              </section>
            </>
          ) : null}
        </div>
      </main>
      {cancelDialogOpen && (
        <CancelOrderModal
          onClose={() => setCancelDialogOpen(false)}
          onConfirm={handleCancellation}
          loading={cancelling}
        />
      )}
    </>
  );
}
