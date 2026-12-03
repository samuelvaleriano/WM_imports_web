import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FiBox,
  FiCheckCircle,
  FiChevronRight,
  FiCreditCard,
  FiLock,
  FiPackage,
  FiTruck,
  FiUpload,
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import Header from '../../components/Header/Header.jsx';
import UserAvatar from '../../components/UserAvatar/UserAvatar.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import {
  changeMyPassword,
  getMyOrders,
  requestPasswordRecovery,
  updateMyProfile,
  uploadMyAvatar,
} from '../../services/profileService.js';
import { subscribeToStoreDataChanged } from '../../services/storeRefresh.js';
import { getUserAvatar, getUserDisplayName } from '../../utils/userProfile.js';
import styles from './ProfilePage.module.css';

const EMPTY_COUNTERS = {
  a_pagar: 0,
  preparando: 0,
  a_caminho: 0,
  entregues: 0,
};

const ORDER_STEPS = [
  { label: 'Pagamento', value: 'pagamento' },
  { label: 'Preparando', value: 'preparando' },
  { label: 'A caminho', value: 'a_caminho' },
  { label: 'Entregue', value: 'entregue' },
];

const STATUS_SHORTCUTS = [
  { value: 'a_pagar', label: 'A Pagar', Icon: FiCreditCard },
  { value: 'preparando', label: 'Preparando', Icon: FiPackage },
  { value: 'a_caminho', label: 'A caminho', Icon: FiTruck },
  { value: 'entregues', label: 'Entregues', Icon: FiCheckCircle },
];

const PENDING_PAYMENT_STATUSES = new Set([
  'a_pagar',
  'aguardando_pagamento',
  'pending',
  'pendente',
  'in_process',
  'em_analise',
]);
const PAID_STATUSES = new Set([
  'approved',
  'aprovado',
  'pago',
  'paid',
  'success',
  'succeeded',
]);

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

function getResponsePayload(response) {
  return response?.data ?? response;
}

function getOrderResults(response) {
  const payload = getResponsePayload(response);
  const orders = Array.isArray(payload)
    ? payload
    : payload?.pedidos || payload?.orders || payload?.resultados || [];
  return {
    orders: Array.isArray(orders) ? orders : [],
    counters:
      payload?.contadores ||
      payload?.counters ||
      response?.contadores ||
      response?.counters ||
      {},
  };
}

function getPaymentStatus(order) {
  return String(order.status_pagamento || order.status || '').toLowerCase();
}

function isAwaitingPayment(order) {
  return PENDING_PAYMENT_STATUSES.has(getPaymentStatus(order));
}

function isPaid(order) {
  return PAID_STATUSES.has(getPaymentStatus(order));
}

function getDeliveryStatus(order) {
  return String(order.status_entrega || '').toLowerCase();
}

function isCancelled(order) {
  return (
    getPaymentStatus(order) === 'cancelado' ||
    getDeliveryStatus(order) === 'cancelado'
  );
}

function matchesOrderFilter(order, filter) {
  if (filter === 'todos') return true;
  if (isCancelled(order)) return false;
  if (filter === 'a_pagar') return isAwaitingPayment(order);
  if (filter === 'preparando') {
    return (
      isPaid(order) &&
      ['aguardando_envio', 'preparando'].includes(getDeliveryStatus(order))
    );
  }
  if (filter === 'a_caminho') {
    return ['enviado', 'a_caminho', 'em_transito'].includes(
      getDeliveryStatus(order),
    );
  }
  return getDeliveryStatus(order) === 'entregue';
}

function getOrderCounters(orders, counters) {
  const calculated = {
    a_pagar: orders.filter(isAwaitingPayment).length,
    preparando: orders.filter((order) =>
      matchesOrderFilter(order, 'preparando'),
    ).length,
    a_caminho: orders.filter((order) =>
      matchesOrderFilter(order, 'a_caminho'),
    ).length,
    entregues: orders.filter((order) =>
      matchesOrderFilter(order, 'entregues'),
    ).length,
  };

  return Object.fromEntries(
    Object.keys(EMPTY_COUNTERS).map((key) => {
      const count = Number(counters?.[key]);
      return [
        key,
        Number.isFinite(count) && count >= 0 ? count : calculated[key],
      ];
    }),
  );
}

function getOrderStatus(order) {
  if (isCancelled(order)) return { label: 'Cancelado', className: 'cancelled' };
  const status = getDeliveryStatus(order);
  if (status === 'entregue') return { label: 'Entregue', className: 'delivered' };
  if (['enviado', 'a_caminho', 'em_transito'].includes(status)) {
    return { label: 'A caminho', className: 'inTransit' };
  }
  return { label: isPaid(order) ? 'Preparando' : 'Aguardando pagamento', className: 'preparing' };
}

function getPaymentStatusLabel(order) {
  if (isCancelled(order)) return 'Pagamento cancelado';
  if (isAwaitingPayment(order)) return 'Aguardando pagamento';
  if (isPaid(order)) return 'Pagamento aprovado';
  return order.status_pagamento || order.status || 'Pagamento não informado';
}

function getLogisticsStep(order) {
  if (!isPaid(order)) return -1;
  const status = getDeliveryStatus(order);
  if (status === 'entregue') return 3;
  if (['enviado', 'a_caminho', 'em_transito'].includes(status)) return 2;
  return 1;
}

function getUserFromResponse(response) {
  const payload = getResponsePayload(response);
  return payload?.usuario || payload?.user || payload?.perfil || payload || {};
}

function getErrorMessage(error, fallback) {
  const detail = error.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => item?.msg || item?.message || JSON.stringify(item))
      .join('; ');
  }
  if (detail && typeof detail === 'object') {
    return detail.message || detail.msg || JSON.stringify(detail);
  }
  return error.message || fallback;
}

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const [orders, setOrders] = useState([]);
  const [counters, setCounters] = useState(EMPTY_COUNTERS);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState('');
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [activeFilter, setActiveFilter] = useState('');
  const [profileName, setProfileName] = useState(getUserDisplayName(user));
  const [savingName, setSavingName] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [sendingRecovery, setSendingRecovery] = useState(false);
  const avatarInputRef = useRef(null);
  const orderListRef = useRef(null);
  const email = String(user?.email || '').trim();

  useEffect(
    () => subscribeToStoreDataChanged(() => {
      setOrdersLoading(true);
      setOrdersError('');
      setRefreshVersion((version) => version + 1);
    }),
    [],
  );

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    getMyOrders(controller.signal)
      .then((response) => {
        if (!active) return;
        const result = getOrderResults(response);
        setOrders(result.orders);
        setCounters(getOrderCounters(result.orders, result.counters));
      })
      .catch((error) => {
        if (!active || controller.signal.aborted) return;
        console.error('Erro ao carregar pedidos do cliente:', error);
        setOrdersError(
          getErrorMessage(error, 'Não foi possível carregar seus pedidos.'),
        );
      })
      .finally(() => {
        if (active) setOrdersLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [refreshVersion]);

  const filteredOrders = useMemo(
    () =>
      activeFilter
        ? orders.filter((order) => matchesOrderFilter(order, activeFilter))
        : orders,
    [activeFilter, orders],
  );

  const showOrders = (filter) => {
    setActiveFilter(filter);
    window.requestAnimationFrame(() => {
      orderListRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleProfileSubmit = async (event) => {
    event.preventDefault();
    const name = profileName.trim();
    if (name.length < 2) {
      toast.error('Informe um nome válido.');
      return;
    }

    setSavingName(true);
    try {
      const response = await updateMyProfile({ nome: name });
      const responseUser = getUserFromResponse(response);
      updateUser({
        ...responseUser,
        nome: name,
        nome_completo: name,
      });
      toast.success('Nome atualizado com sucesso.');
    } catch (error) {
      console.error('Erro ao atualizar o perfil:', error);
      toast.error(
        getErrorMessage(error, 'Não foi possível atualizar seu nome.'),
      );
    } finally {
      setSavingName(false);
    }
  };

  const handleAvatarChange = async (event) => {
    const fileInput = event.currentTarget;
    const selectedFile = fileInput.files?.[0];
    if (!selectedFile) {
      fileInput.value = '';
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(selectedFile.type)) {
      fileInput.value = '';
      toast.error('Escolha uma imagem PNG, JPEG ou WEBP.');
      return;
    }
    if (selectedFile.size > 5 * 1024 * 1024) {
      fileInput.value = '';
      toast.error('A imagem deve ter no máximo 5 MB.');
      return;
    }

    setUploadingAvatar(true);
    try {
      const response = await uploadMyAvatar(selectedFile);
      const responseUser = getUserFromResponse(response);
      const responsePayload = getResponsePayload(response);
      const avatarUrl =
        getUserAvatar(responseUser) ||
        getUserAvatar(responsePayload) ||
        (typeof responsePayload?.url === 'string'
          ? responsePayload.url.trim()
          : '');
      if (!avatarUrl) {
        throw new Error('A API não retornou a URL da foto de perfil.');
      }
      updateUser({ ...responseUser, avatar_url: avatarUrl });
      toast.success('Foto de perfil atualizada.');
    } catch (error) {
      console.error('Erro ao enviar a foto de perfil:', error);
      toast.error(
        getErrorMessage(error, 'Não foi possível atualizar sua foto.'),
      );
    } finally {
      fileInput.value = '';
      setUploadingAvatar(false);
    }
  };

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();
    if (!currentPassword || newPassword.length < 6) {
      toast.error('Informe sua senha atual e uma nova senha com ao menos 6 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('A confirmação da nova senha não confere.');
      return;
    }

    setSavingPassword(true);
    try {
      await changeMyPassword({
        senha_atual: currentPassword,
        nova_senha: newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Senha alterada com sucesso.');
    } catch (error) {
      console.error('Erro ao alterar a senha:', error);
      toast.error(getErrorMessage(error, 'Não foi possível alterar sua senha.'));
    } finally {
      setSavingPassword(false);
    }
  };

  const handlePasswordRecovery = async () => {
    if (!email) {
      toast.error('Não encontramos um e-mail para esta conta.');
      return;
    }

    setSendingRecovery(true);
    try {
      await requestPasswordRecovery(email);
      toast.success('Se o e-mail estiver cadastrado, você receberá as instruções de recuperação.');
    } catch (error) {
      console.error('Erro ao solicitar recuperação de senha:', error);
      toast.error(
        getErrorMessage(error, 'Não foi possível solicitar a recuperação de senha.'),
      );
    } finally {
      setSendingRecovery(false);
    }
  };

  return (
    <>
      <Header />
      <main className={styles.page}>
        <div className={styles.content}>
          <section className={styles.purchasesCard} aria-labelledby="purchases-title">
            <div className={styles.purchasesHeading}>
              <h1 id="purchases-title">Minhas compras</h1>
              <button type="button" onClick={() => showOrders('todos')}>
                Histórico <FiChevronRight size={17} aria-hidden="true" />
              </button>
            </div>
            <div className={styles.shortcuts} aria-label="Filtrar pedidos por etapa">
              {STATUS_SHORTCUTS.map(({ value, label, Icon }) => (
                <button
                  type="button"
                  key={value}
                  className={`${styles.shortcut} ${
                    activeFilter === value ? styles.shortcutActive : ''
                  }`}
                  onClick={() => showOrders(value)}
                  aria-pressed={activeFilter === value}
                >
                  <span className={styles.shortcutIcon}>
                    <Icon size={24} strokeWidth={1.7} aria-hidden="true" />
                    {counters[value] > 0 && (
                      <span className={styles.counterBadge}>
                        {counters[value]}
                      </span>
                    )}
                  </span>
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </section>

          <section className={styles.profileSection} aria-labelledby="profile-title">
            <div className={styles.sectionHeading}>
              <div>
                <p className={styles.eyebrow}>SUA CONTA</p>
                <h2 id="profile-title">Dados do perfil e segurança</h2>
              </div>
            </div>

            <div className={styles.profileGrid}>
              <section className={styles.profileCard} aria-labelledby="personal-data-title">
                <h3 id="personal-data-title">Dados pessoais</h3>
                <div className={styles.avatarEditor}>
                  <UserAvatar user={user} size="large" />
                  <div>
                    <strong>Foto de perfil</strong>
                    <p>Imagem PNG, JPEG ou WEBP de até 5 MB.</p>
                    <input
                      ref={avatarInputRef}
                      className={styles.visuallyHidden}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleAvatarChange}
                      disabled={uploadingAvatar}
                    />
                    <button
                      type="button"
                      className={styles.secondaryButton}
                      onClick={() => avatarInputRef.current?.click()}
                      disabled={uploadingAvatar}
                    >
                      <FiUpload size={15} aria-hidden="true" />
                      {uploadingAvatar ? 'Enviando...' : 'Alterar foto'}
                    </button>
                  </div>
                </div>

                <form className={styles.form} onSubmit={handleProfileSubmit}>
                  <label>
                    Nome de exibição
                    <input
                      autoComplete="name"
                      value={profileName}
                      onChange={(event) => setProfileName(event.target.value)}
                      maxLength={120}
                      required
                    />
                  </label>
                  <label>
                    E-mail
                    <input value={email} readOnly />
                  </label>
                  <button
                    type="submit"
                    className={styles.primaryButton}
                    disabled={savingName}
                  >
                    {savingName ? 'Salvando...' : 'Salvar nome'}
                  </button>
                </form>
              </section>

              <section className={styles.profileCard} aria-labelledby="security-title">
                <h3 id="security-title">Segurança</h3>
                <div className={styles.securityIntro}>
                  <span className={styles.securityIcon}>
                    <FiLock size={19} aria-hidden="true" />
                  </span>
                  <p>Use uma senha forte para manter sua conta protegida.</p>
                </div>
                <form className={styles.form} onSubmit={handlePasswordSubmit}>
                  <label>
                    Senha atual
                    <input
                      type="password"
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(event) => setCurrentPassword(event.target.value)}
                      required
                    />
                  </label>
                  <label>
                    Nova senha
                    <input
                      type="password"
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(event) => setNewPassword(event.target.value)}
                      minLength={6}
                      required
                    />
                  </label>
                  <label>
                    Confirmar nova senha
                    <input
                      type="password"
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      minLength={6}
                      required
                    />
                  </label>
                  <button
                    type="submit"
                    className={styles.primaryButton}
                    disabled={savingPassword}
                  >
                    {savingPassword ? 'Alterando...' : 'Alterar senha'}
                  </button>
                </form>
                <div className={styles.recovery}>
                  <div>
                    <strong>Esqueceu sua senha?</strong>
                    <p>Enviaremos as instruções para {email || 'seu e-mail cadastrado'}.</p>
                  </div>
                  <button
                    type="button"
                    className={styles.recoveryButton}
                    onClick={handlePasswordRecovery}
                    disabled={sendingRecovery || !email}
                  >
                    {sendingRecovery ? 'Enviando...' : 'Recuperar senha'}
                  </button>
                </div>
              </section>
            </div>
          </section>

          <section
            className={styles.ordersSection}
            aria-labelledby="orders-title"
            ref={orderListRef}
          >
            <div className={styles.ordersHeading}>
              <div>
                <p className={styles.eyebrow}>ACOMPANHE SEUS PEDIDOS</p>
                <h2 id="orders-title">
                  {activeFilter
                    ? STATUS_SHORTCUTS.find((item) => item.value === activeFilter)?.label ||
                      'Histórico de compras'
                    : 'Histórico de compras'}
                </h2>
              </div>
              {activeFilter && (
                <button
                  type="button"
                  className={styles.clearFilter}
                  onClick={() => setActiveFilter('')}
                >
                  Mostrar todos
                </button>
              )}
            </div>

            {ordersLoading ? (
              <div className={styles.state} role="status">Carregando seus pedidos...</div>
            ) : ordersError ? (
              <div className={styles.stateError} role="alert">{ordersError}</div>
            ) : filteredOrders.length === 0 ? (
              <div className={styles.state}>
                <FiBox size={28} aria-hidden="true" />
                {orders.length === 0
                  ? 'Você ainda não tem compras.'
                  : 'Nenhum pedido encontrado nesta etapa.'}
              </div>
            ) : (
              <div className={styles.orderList}>
                {filteredOrders.map((order) => {
                  const paymentPending = isAwaitingPayment(order);
                  const status = getOrderStatus(order);
                  const activeStep = getLogisticsStep(order);
                  const orderId = order.id ?? order.pedido_id;
                  return (
                    <article
                      className={styles.orderCard}
                      key={orderId}
                    >
                      <div className={styles.orderHeader}>
                        <div>
                          <h3>Pedido #{orderId}</h3>
                          <p>Compra em {formatDate(order.created_at || order.data_criacao)}</p>
                        </div>
                        <div className={styles.badges}>
                          <span className={`${styles.paymentBadge} ${
                            paymentPending ? styles.paymentPending : styles.paymentApproved
                          }`}>
                            {getPaymentStatusLabel(order)}
                          </span>
                          <span className={`${styles.deliveryBadge} ${styles[status.className]}`}>
                            {status.label}
                          </span>
                        </div>
                      </div>

                      {!isCancelled(order) ? (
                        <ol className={styles.timeline} aria-label="Progresso da entrega">
                          {ORDER_STEPS.map((step, index) => {
                            const complete = index <= activeStep;
                            const stepDate =
                              index === 0
                                ? order.data_pagamento
                                : index === 2
                                  ? order.data_envio
                                  : index === 3
                                    ? order.data_entrega
                                    : null;
                            return (
                              <li
                                key={step.value}
                                className={complete ? styles.stepComplete : ''}
                              >
                                <span className={styles.stepMarker}>
                                  {complete ? (
                                    <FiCheckCircle size={15} aria-hidden="true" />
                                  ) : (
                                    index + 1
                                  )}
                                </span>
                                <strong>{step.label}</strong>
                                {stepDate && <small>{formatDate(stepDate)}</small>}
                              </li>
                            );
                          })}
                        </ol>
                      ) : (
                        <p className={styles.cancelledNotice}>
                          Este pedido foi cancelado.
                          {order.motivo_cancelamento
                            ? ` Motivo: ${order.motivo_cancelamento}`
                            : ''}
                        </p>
                      )}

                      <div className={styles.orderDetails}>
                        <div>
                          <span>Endereço de entrega</span>
                          <strong>{order.endereco_entrega || 'Retirada na loja'}</strong>
                        </div>
                        <div>
                          <span>Frete</span>
                          <strong>
                            {order.modalidade_frete || 'Não informado'} · {formatCurrency(order.valor_frete)}
                          </strong>
                        </div>
                        <div>
                          <span>Prazo / previsão</span>
                          <strong>
                            {order.data_limite_entrega
                              ? `${formatDate(order.data_limite_entrega)} · ${getDeliveryCountdown(order)}`
                              : getDeliveryCountdown(order)}
                          </strong>
                        </div>
                        <div>
                          <span>Total do pedido</span>
                          <strong>{formatCurrency(order.total ?? order.valor_total)}</strong>
                        </div>
                      </div>

                      <div className={styles.itemsHeading}>
                        <h4>Itens do pedido</h4>
                        <span>{order.itens?.length || 0} produto(s)</span>
                      </div>
                      <div className={styles.items}>
                        {(order.itens || []).map((item, index) => {
                          const quantity = Number(item.quantidade) || 0;
                          const unitPrice = Number(
                            item.preco_unitario ?? item.preco ?? item.valor_unitario,
                          ) || 0;
                          const imageUrl =
                            item.imagem_url || item.imagem_capa || item.imagem;
                          return (
                            <article
                              className={styles.orderItem}
                              key={`${item.produto_id || item.id || item.nome}-${item.tamanho}-${index}`}
                            >
                              <div className={styles.itemImage}>
                                {imageUrl ? (
                                  <img src={imageUrl} alt="" loading="lazy" />
                                ) : (
                                  <FiBox size={22} aria-hidden="true" />
                                )}
                              </div>
                              <div className={styles.itemDescription}>
                                <strong>{item.nome || 'Camisa de futebol'}</strong>
                                <span>Tamanho {item.tamanho || 'Único'} · Quantidade {quantity}</span>
                              </div>
                              <strong className={styles.itemPrice}>
                                {formatCurrency(unitPrice * quantity)}
                              </strong>
                            </article>
                          );
                        })}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
