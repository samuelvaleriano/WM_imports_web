import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  FiArrowLeft,
  FiCheckCircle,
  FiCopy,
  FiLock,
  FiLoader,
  FiShield,
} from 'react-icons/fi';
import QRCode from 'qrcode';
import { toast } from 'react-toastify';
import CartDrawer from '../../components/CartDrawer/CartDrawer.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCart } from '../../context/useCart.js';
import { normalizeCep } from '../../services/shippingService.js';
import { api } from '../../services/api.js';
import styles from './CheckoutPage.module.css';

const publicKey = import.meta.env.DEV
  ? import.meta.env.VITE_MP_PUBLIC_KEY_TEST || import.meta.env.VITE_MP_PUBLIC_KEY
  : import.meta.env.VITE_MP_PUBLIC_KEY;
const PAYMENT_REQUEST_TIMEOUT_MS = 15000;
const CARD_PAYMENT_CUSTOMIZATION = {
  visual: { style: { theme: 'dark' } },
};
const CardPayment = lazy(async () => {
  const sdk = await import('@mercadopago/sdk-react');
  if (publicKey) sdk.initMercadoPago(publicKey, { locale: 'pt-BR' });
  return { default: sdk.CardPayment };
});

function formatCurrency(value) {
  return Number(value).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function formatCep(value) {
  const digits = String(value || '').replace(/\D/g, '');
  return digits.length === 8
    ? `${digits.slice(0, 5)}-${digits.slice(5)}`
    : digits;
}

function isPickupOption(option) {
  const id = String(option?.id || '').toLowerCase();
  const name = String(option?.name || '').trim().toLowerCase();
  const type = String(option?.type || '').toLowerCase();
  return (
    id.includes('retirada') ||
    id.includes('pickup') ||
    type === 'pickup' ||
    name === 'retirada na loja'
  );
}

function buildDeliveryAddress(option, address, shippingCep) {
  if (isPickupOption(option)) {
    return { value: 'Retirada na loja', error: '' };
  }

  const cep = String(address?.cep || shippingCep || '').replace(/\D/g, '');
  const logradouro = String(address?.logradouro || '').trim();
  const numero = String(address?.numero || '').trim();
  const complemento = String(address?.complemento || '').trim();
  const bairro = String(address?.bairro || '').trim();
  const cidade = String(address?.cidade || '').trim();
  const estado = String(address?.estado || '').trim().toUpperCase();

  if (!/^\d{8}$/.test(cep)) {
    return { value: '', error: 'Informe um CEP válido com 8 dígitos.' };
  }
  if (!logradouro || !numero || !bairro || !cidade || !/^[A-Z]{2}$/.test(estado)) {
    return {
      value: '',
      error: 'Preencha rua, número, bairro, cidade e UF para continuar.',
    };
  }

  const ruaNumero = `${logradouro}, ${numero}`;
  const complementoFormatado = complemento ? ` (${complemento})` : '';
  return {
    value: `${ruaNumero}${complementoFormatado} - ${bairro}, ${cidade}/${estado} - CEP: ${formatCep(cep)}`,
    error: '',
  };
}

function formatCpf(value) {
  return value
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1-$2');
}

function normalizeBuyerName(value) {
  return String(value || '').trim().replace(/\s+/g, ' ');
}

function isFullBuyerName(value) {
  return normalizeBuyerName(value).split(' ').filter(Boolean).length >= 2;
}

function isValidCpf(value) {
  const cpf = value.replace(/\D/g, '');
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;

  const calculateDigit = (length) => {
    let sum = 0;
    for (let index = 0; index < length; index += 1) {
      sum += Number(cpf[index]) * (length + 1 - index);
    }
    const remainder = (sum * 10) % 11;
    return remainder === 10 ? 0 : remainder;
  };

  return (
    calculateDigit(9) === Number(cpf[9]) &&
    calculateDigit(10) === Number(cpf[10])
  );
}

function getErrorMessage(error, fallback) {
  const detail = error.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => item?.msg || item?.message || JSON.stringify(item))
      .join(' ');
  }
  if (detail && typeof detail === 'object') {
    return detail.message || detail.msg || JSON.stringify(detail);
  }
  return error.message || fallback;
}

function getPaymentDetails(data) {
  const response = data?.data || data || {};
  const payment =
    response?.payment ||
    response?.pagamento ||
    response?.pedido?.pagamento ||
    response;
  const transaction =
    payment.point_of_interaction?.transaction_data ||
    payment.transaction_data ||
    {};
  const paymentMethod =
    payment.transactions?.payments?.[0]?.payment_method ||
    transaction.payment_method ||
    {};
  const firstText = (...values) =>
    values.find((value) => typeof value === 'string' && value.trim())?.trim() || '';

  return {
    id:
      payment.payment_id ??
      payment.pedido_id ??
      payment.id_pagamento ??
      payment.id,
    status: payment.status || payment.payment_status || 'pending',
    qrCode: firstText(
      payment.qr_code,
      payment.pix_copia_cola,
      payment.pix_qr_code,
      payment.copy_paste,
      payment.codigo_pix,
      transaction.qr_code,
      transaction.pix_copia_cola,
      transaction.copy_paste,
      transaction.codigo_pix,
      paymentMethod.qr_code,
      paymentMethod.pix_copia_cola,
      paymentMethod.copy_paste,
    ),
    qrCodeBase64: firstText(
      payment.qr_code_base64,
      payment.pix_qr_code_base64,
      payment.qrCodeBase64,
      transaction.qr_code_base64,
      transaction.pix_qr_code_base64,
      paymentMethod.qr_code_base64,
    ),
    ticketUrl: firstText(
      payment.ticket_url,
      payment.ticketUrl,
      payment.transaction_details?.external_resource_url,
      transaction.ticket_url,
      transaction.external_resource_url,
      paymentMethod.ticket_url,
      paymentMethod.external_resource_url,
    ),
  };
}

function getSafeTicketUrl(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

function isApproved(status) {
  return ['approved', 'aprovado'].includes(String(status).toLowerCase());
}

function isTerminalFailure(status) {
  return [
    'rejected',
    'rejected_by_issuer',
    'cancelled',
    'canceled',
    'refunded',
    'recusado',
    'cancelado',
  ].includes(String(status).toLowerCase());
}

function clearPendingPayment() {
  try {
    sessionStorage.removeItem('wm_imports_pending_payment');
  } catch (error) {
    console.error('Não foi possível limpar o pagamento pendente salvo:', error);
  }
}

function loadPendingPayment() {
  try {
    const savedPayment = sessionStorage.getItem('wm_imports_pending_payment');
    const payment = savedPayment ? JSON.parse(savedPayment) : null;
    if (
      !payment ||
      typeof payment.id === 'undefined' ||
      payment.pollingStopped
    ) {
      clearPendingPayment();
      return null;
    }
    const details = getPaymentDetails(payment);
    return {
      ...payment,
      ...details,
      id: details.id ?? payment.id,
    };
  } catch (error) {
    console.error('Não foi possível restaurar o pagamento pendente:', error);
    clearPendingPayment();
    return null;
  }
}

export default function CheckoutPage() {
  const location = useLocation();
  return (
    <CheckoutContent
      key={location.key}
      resetPendingPayment={location.state?.resetPendingPayment === true}
      pathname={location.pathname}
    />
  );
}

function CheckoutContent({ resetPendingPayment, pathname }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    cart,
    subtotal,
    selectedShipping,
    shippingOptions,
    isShippingLoading,
    usingFallbackShipping,
    shippingError,
    shippingCep,
    shippingAddress,
    isShippingQuoteCurrent,
    clearCart,
    openCart,
    selectShipping,
    refreshShippingOptions,
    updateShippingDetails,
  } = useCart();
  const [buyerName, setBuyerName] = useState(() =>
    normalizeBuyerName(
      user?.nome_completo ||
        user?.nomeCompleto ||
        user?.full_name ||
        user?.fullName ||
        user?.nome ||
        user?.name,
    ),
  );
  const [cpf, setCpf] = useState('');
  const [payment, setPayment] = useState(() =>
    resetPendingPayment ? null : loadPendingPayment(),
  );
  const [generatedPixQr, setGeneratedPixQr] = useState({
    qrCode: '',
    dataUrl: '',
    error: '',
  });
  const [method, setMethod] = useState(() =>
    !resetPendingPayment && payment?.method === 'cartao' ? 'cartao' : 'pix',
  );
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const cardSubmissionDataRef = useRef(null);
  const cardSetupErrorReportedRef = useRef(false);
  const pixFallbackCodeRef = useRef(null);
  const [copied, setCopied] = useState(false);
  const [statusError, setStatusError] = useState('');

  const normalizedBuyerName = normalizeBuyerName(buyerName);
  const buyerNameValid = isFullBuyerName(normalizedBuyerName);
  const buyerEmail = String(user?.email || '').trim().toLowerCase();
  const buyerEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyerEmail);
  const visibleStatusError = statusError || payment?.pollingError || '';
  const cpfDigits = cpf.replace(/\D/g, '');
  const hasVariationIds = cart.every(
    (item) =>
      Number.isInteger(Number(item.variacaoId)) && Number(item.variacaoId) > 0,
  );
  const checkoutItems = useMemo(
    () =>
      cart.map((item) => ({
        variacao_id: Number(item.variacaoId),
        quantidade: item.quantidade,
      })),
    [cart],
  );
  const paymentSubtotal = Number(subtotal.toFixed(2));
  const shippingSelected =
    Boolean(selectedShipping) && isShippingQuoteCurrent;
  const activeShipping = shippingSelected ? selectedShipping : null;
  const paymentShippingCost = Number(activeShipping?.price ?? 0);
  const paymentTotal = Number((paymentSubtotal + paymentShippingCost).toFixed(2));
  const shippingOptionId = activeShipping?.id || '';
  const shippingName = activeShipping?.name || '';
  const shippingDeliveryDays = Number(activeShipping?.deliveryDays);
  const paymentCep = normalizeCep(activeShipping?.cep || shippingCep);
  const paymentShippingDetails = useMemo(
    () => ({
      valor_total: paymentTotal,
      subtotal: paymentSubtotal,
      valor_frete: paymentShippingCost,
      frete_opcao: shippingOptionId,
      modalidade_frete: shippingName || null,
      prazo_entrega_dias:
        Number.isFinite(shippingDeliveryDays) && shippingDeliveryDays >= 0
          ? shippingDeliveryDays
          : null,
      cep: paymentCep,
    }),
    [
      paymentTotal,
      paymentSubtotal,
      paymentShippingCost,
      shippingOptionId,
      shippingName,
      shippingDeliveryDays,
      paymentCep,
    ],
  );
  const cardInitialization = useMemo(
    () => ({
      amount: paymentTotal,
      payer: {
        email: buyerEmail,
        identification: { type: 'CPF', number: cpfDigits },
      },
    }),
    [paymentTotal, buyerEmail, cpfDigits],
  );
  const { value: enderecoEntrega, error: enderecoEntregaError } =
    buildDeliveryAddress(activeShipping, shippingAddress, shippingCep);
  const canPay =
    shippingSelected && Boolean(enderecoEntrega) && buyerEmailValid;
  const buyerCpfValid = isValidCpf(cpfDigits);
  useEffect(() => {
    cardSubmissionDataRef.current = {
      buyerNameValid,
      buyerEmailValid,
      buyerCpfValid,
      canPay,
      hasVariationIds,
      enderecoEntrega,
      enderecoEntregaError,
      checkoutItems,
      paymentShippingDetails,
      cpfDigits,
      normalizedBuyerName,
      buyerEmail,
    };
  }, [
    buyerNameValid,
    buyerEmailValid,
    buyerCpfValid,
    canPay,
    hasVariationIds,
    enderecoEntrega,
    enderecoEntregaError,
    checkoutItems,
    paymentShippingDetails,
    cpfDigits,
    normalizedBuyerName,
    buyerEmail,
  ]);
  const pixAwaitingPayment =
    payment?.method === 'pix' &&
    Boolean(payment.id) &&
    !payment.pollingStopped &&
    !isApproved(payment.status) &&
    !isTerminalFailure(payment.status);

  useEffect(() => {
    if (
      payment?.method !== 'pix' ||
      !payment.qrCode ||
      payment.qrCodeBase64
    ) {
      return undefined;
    }

    let active = true;
    QRCode.toDataURL(payment.qrCode, {
      errorCorrectionLevel: 'M',
      margin: 1,
      width: 230,
      color: { dark: '#111111', light: '#ffffff' },
    })
      .then((dataUrl) => {
        if (active) {
          setGeneratedPixQr({
            qrCode: payment.qrCode,
            dataUrl,
            error: '',
          });
        }
      })
      .catch((error) => {
        if (!active) return;
        console.error('Não foi possível gerar a imagem do QR Code PIX:', error);
        setGeneratedPixQr({
          qrCode: payment.qrCode,
          dataUrl: '',
          error: 'Não foi possível gerar o QR visual. Use o código Copia e Cola.',
        });
      });

    return () => {
      active = false;
    };
  }, [payment?.method, payment?.qrCode, payment?.qrCodeBase64]);

  useEffect(() => {
    if (!resetPendingPayment) return;
    clearPendingPayment();
    navigate(pathname, { replace: true, state: null });
  }, [navigate, pathname, resetPendingPayment]);

  const showSuccess = useCallback(
    (paymentId) => {
      clearPendingPayment();
      clearCart();
      navigate('/checkout/sucesso', {
        replace: true,
        state: { paymentId },
      });
    },
    [clearCart, navigate],
  );

  useEffect(() => {
    if (
      !payment?.id ||
      isApproved(payment.status) ||
      isTerminalFailure(payment.status)
    ) {
      return undefined;
    }

    let active = true;
    let isPolling = false;
    let intervalId;
    const paymentId = payment.id;
    const checkStatus = async () => {
      if (!active || isPolling) return;
      isPolling = true;
      try {
        const { data } = await api.get(
          `/pagamentos/${encodeURIComponent(paymentId)}/status`,
        );
        if (!active) return;
        const details = getPaymentDetails(data);
        setPayment((current) => ({
          ...current,
          ...details,
          id: details.id ?? current.id,
          qrCode: details.qrCode || current.qrCode,
          qrCodeBase64: details.qrCodeBase64 || current.qrCodeBase64,
          ticketUrl: details.ticketUrl || current.ticketUrl,
        }));
        setStatusError('');

        if (isApproved(details.status)) {
          showSuccess(paymentId);
        } else if (isTerminalFailure(details.status)) {
          setStatusError('O pagamento não foi aprovado. Você pode tentar novamente.');
        }
      } catch (error) {
        if (!active) return;
        console.error('Erro ao consultar status do pagamento:', error);
        const statusCode = error.response?.status;
        if ([401, 403, 404].includes(statusCode)) {
          window.clearInterval(intervalId);
          const message =
            statusCode === 404
              ? 'O pedido não foi encontrado para esta conta. O pagamento anterior foi descartado; você já pode iniciar outro pedido.'
              : getErrorMessage(
                  error,
                  'A sessão não está autorizada para consultar este pagamento. O pagamento anterior foi descartado.',
                );
          clearPendingPayment();
          setPayment((current) =>
            current?.id === paymentId ? null : current,
          );
          setStatusError(message);
        } else {
          setStatusError(
            getErrorMessage(error, 'Não foi possível consultar o pagamento agora.'),
          );
        }
      } finally {
        isPolling = false;
      }
    };

    intervalId = window.setInterval(checkStatus, 5000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [
    payment?.id,
    payment?.status,
    showSuccess,
  ]);

  useEffect(() => {
    if (
      !payment?.id ||
      isApproved(payment.status) ||
      isTerminalFailure(payment.status)
    ) {
      clearPendingPayment();
      return;
    }
    try {
      sessionStorage.setItem('wm_imports_pending_payment', JSON.stringify(payment));
    } catch (error) {
      console.error('Não foi possível salvar o pagamento pendente:', error);
    }
  }, [payment]);

  const createPixPayment = async () => {
    if (submittingRef.current) return;
    if (!buyerNameValid) {
      toast.error('Informe seu nome e sobrenome completos antes de gerar o PIX.');
      return;
    }
    if (!buyerCpfValid) {
      toast.error('Informe um CPF válido para gerar o PIX.');
      return;
    }
    if (!buyerEmailValid) {
      toast.error('Informe um e-mail válido para gerar o PIX.');
      return;
    }
    if (!canPay) {
      toast.error(
        !shippingSelected
          ? 'Selecione uma opção de frete antes de pagar.'
          : enderecoEntregaError,
      );
      return;
    }
    if (!hasVariationIds) {
      toast.error('Remova e adicione novamente os itens antigos do carrinho.');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setStatusError('');
    try {
      const { data } = await api.post(
        '/pagamentos/pix',
        {
          itens: checkoutItems,
          ...paymentShippingDetails,
          cpf: cpfDigits,
          endereco_entrega: enderecoEntrega,
          nome: normalizedBuyerName,
          email: buyerEmail,
        },
        { timeout: PAYMENT_REQUEST_TIMEOUT_MS },
      );
      const details = getPaymentDetails(data);
      if (!details.id) {
        throw new Error('A API não retornou o identificador do pagamento PIX.');
      }
      setPayment({ ...details, method: 'pix' });
      if (isApproved(details.status)) showSuccess(details.id);
    } catch (error) {
      console.error('Erro ao criar pagamento PIX:', error);
      if (error.response?.status === 409) {
        refreshShippingOptions();
        toast.info(
          'O frete foi atualizado. Recalculamos as opções; confira a seleção antes de tentar novamente.',
        );
      } else {
        toast.error(
          getErrorMessage(error, error.message || 'Não foi possível gerar o PIX.'),
        );
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const submitCardPayment = useCallback(async (formData) => {
    if (submittingRef.current) return;
    const submissionData = cardSubmissionDataRef.current;
    if (!submissionData) return;
    if (!submissionData.buyerNameValid) {
      toast.error('Informe seu nome e sobrenome completos antes de pagar.');
      return;
    }
    if (
      !submissionData.buyerCpfValid ||
      !submissionData.buyerEmailValid ||
      !submissionData.canPay ||
      !submissionData.hasVariationIds
    ) {
      toast.error(
        !submissionData.enderecoEntrega
          ? submissionData.enderecoEntregaError || 'Confira o endereço de entrega.'
          : 'Confira o CPF, o frete e os itens do pedido antes de pagar.',
      );
      return;
    }
    const token = String(formData?.token || '').trim();
    const installments = Number(formData?.installments);
    const paymentMethodId = String(formData?.payment_method_id || '').trim();
    if (
      !token ||
      !Number.isInteger(installments) ||
      installments < 1 ||
      !paymentMethodId
    ) {
      toast.error('Confira os dados do cartão antes de enviar o pagamento.');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setStatusError('');
    try {
      const payload = {
        itens: submissionData.checkoutItems,
        ...submissionData.paymentShippingDetails,
        cpf: submissionData.cpfDigits,
        endereco_entrega: submissionData.enderecoEntrega,
        nome: submissionData.normalizedBuyerName,
        email: submissionData.buyerEmail,
        token,
        installments,
        payment_method_id: paymentMethodId,
      };
      const { data } = await api.post(
        '/pagamentos/cartao',
        payload,
        { timeout: PAYMENT_REQUEST_TIMEOUT_MS },
      );
      const details = getPaymentDetails(data);
      if (!details.id) {
        throw new Error('A API não retornou o identificador do pagamento.');
      }
      setPayment({ ...details, method: 'cartao' });
      if (isApproved(details.status)) showSuccess(details.id);
    } catch (error) {
      console.error('Erro ao criar pagamento com cartão:', error);
      if (error.response?.status === 409) {
        refreshShippingOptions();
        toast.info(
          'O frete foi atualizado. Recalculamos as opções; confira a seleção antes de tentar novamente.',
        );
      } else {
        toast.error(
          getErrorMessage(
            error,
            error.message || 'Não foi possível processar o cartão.',
          ),
        );
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, [refreshShippingOptions, showSuccess]);

  const handleCardReady = useCallback(() => {
    cardSetupErrorReportedRef.current = false;
  }, []);

  const handleCardError = useCallback((error) => {
    if (cardSetupErrorReportedRef.current) return;
    cardSetupErrorReportedRef.current = true;
    console.error('Erro no formulário do Mercado Pago:', error);
    toast.error(
      'Não foi possível carregar os campos seguros do cartão. Verifique a chave pública, o domínio autorizado e se o navegador ou a rede não está bloqueando o Mercado Pago.',
    );
  }, []);

  const copyFallbackPixCode = () => {
    const textarea = pixFallbackCodeRef.current;
    if (!textarea) return false;
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    return document.execCommand('copy');
  };

  const copyPixCode = async () => {
    if (!payment?.qrCode) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(payment.qrCode);
      } else if (!copyFallbackPixCode()) {
        throw new Error('O navegador não permitiu copiar o código PIX.');
      }
      setCopied(true);
      toast.success('Código PIX copiado.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      try {
        if (copyFallbackPixCode()) {
          setCopied(true);
          toast.success('Código PIX copiado.');
          window.setTimeout(() => setCopied(false), 2000);
          return;
        }
      } catch (fallbackError) {
        console.error('A cópia de fallback do código PIX falhou:', fallbackError);
      }
      console.error('Não foi possível copiar o código PIX:', error);
      toast.error('Não foi possível copiar. Selecione e copie o código manualmente.');
    }
  };

  const editPixPayment = () => {
    clearPendingPayment();
    setPayment(null);
    setStatusError('');
    setCopied(false);
  };

  const pixImageSource = payment?.qrCodeBase64
    ? payment.qrCodeBase64.startsWith('data:')
      ? payment.qrCodeBase64
      : `data:image/png;base64,${payment.qrCodeBase64}`
    : generatedPixQr.qrCode === payment?.qrCode
      ? generatedPixQr.dataUrl
      : '';
  const ticketUrl = getSafeTicketUrl(payment?.ticketUrl);

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link to="/" className={styles.logo} aria-label="Voltar para a loja WM Imports">
          WM<span>_IMPORTS</span>
        </Link>
        <div className={styles.secureLabel}>
          <FiLock size={15} />
          Checkout seguro
        </div>
      </header>

      <div className={styles.content}>
        <div className={styles.heading}>
          <Link to="/" className={styles.backLink}>
            <FiArrowLeft size={16} />
            Continuar comprando
          </Link>
          <p className={styles.eyebrow}>FINALIZAÇÃO DO PEDIDO</p>
          <h1>Pagamento</h1>
          <p>Revise seu pedido e escolha como deseja pagar.</p>
        </div>

        {cart.length === 0 ? (
          <section className={styles.emptyState}>
            <FiCheckCircle size={34} />
            <h2>Seu carrinho está vazio</h2>
            <p>Adicione produtos para continuar com o pagamento.</p>
            <Link to="/" className={styles.primaryButton}>Voltar à loja</Link>
          </section>
        ) : (
          <div className={styles.layout}>
            <section className={styles.paymentPanel} aria-labelledby="payment-title">
              <div className={styles.panelHeading}>
                <span className={styles.step}>01</span>
                <div>
                  <h2 id="payment-title">Dados do comprador</h2>
                  <p>Confira seus dados e informe o CPF do titular.</p>
                </div>
              </div>

              <div className={styles.buyerFields}>
                <label>
                  Nome completo <span>obrigatório</span>
                  <input
                    autoComplete="name"
                    value={buyerName}
                    onChange={(event) => {
                      setBuyerName(event.target.value);
                      setStatusError('');
                    }}
                    disabled={submitting || pixAwaitingPayment}
                    placeholder="Seu nome e sobrenome"
                    aria-invalid={!buyerNameValid}
                    aria-describedby="buyer-name-error"
                  />
                  {!buyerNameValid && (
                    <small className={styles.fieldError} id="buyer-name-error">
                      Informe seu nome e sobrenome conforme o cadastro.
                    </small>
                  )}
                </label>
                <label>
                  E-mail <span>obrigatório</span>
                  <input
                    value={buyerEmail}
                    readOnly
                    placeholder="E-mail da conta"
                    aria-invalid={!buyerEmailValid}
                  />
                  {!buyerEmailValid && (
                    <small className={styles.fieldError}>
                      Atualize o e-mail da sua conta para continuar.
                    </small>
                  )}
                </label>
                <label className={styles.cpfField}>
                  CPF <span>obrigatório</span>
                  <input
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={14}
                    placeholder="000.000.000-00"
                    value={formatCpf(cpfDigits)}
                    disabled={submitting || pixAwaitingPayment}
                    onChange={(event) => {
                      setCpf(event.target.value.replace(/\D/g, '').slice(0, 11));
                      setStatusError('');
                    }}
                    aria-invalid={cpfDigits.length === 11 && !buyerCpfValid}
                  />
                  {cpfDigits.length === 11 && !buyerCpfValid && (
                    <small className={styles.fieldError}>Digite um CPF válido.</small>
                  )}
                </label>
              </div>

              <div className={styles.panelHeading}>
                <span className={styles.step}>02</span>
                <div>
                  <h2>Forma de pagamento</h2>
                  <p>Escolha PIX ou cartão de crédito.</p>
                </div>
              </div>

              <div className={styles.methodTabs} role="tablist" aria-label="Forma de pagamento">
                <button
                  type="button"
                  className={method === 'pix' ? styles.activeTab : ''}
                  onClick={() => setMethod('pix')}
                  disabled={submitting || pixAwaitingPayment}
                  role="tab"
                  aria-selected={method === 'pix'}
                >
                  PIX
                  <span>Aprovação rápida</span>
                </button>
                <button
                  type="button"
                  className={method === 'cartao' ? styles.activeTab : ''}
                  onClick={() => setMethod('cartao')}
                  disabled={submitting || pixAwaitingPayment}
                  role="tab"
                  aria-selected={method === 'cartao'}
                >
                  Cartão
                  <span>Crédito</span>
                </button>
              </div>

              <section
                className={styles.shippingChoices}
                aria-labelledby="shipping-options-title"
              >
                <div className={styles.shippingChoicesHeading}>
                  <div>
                    <h3 id="shipping-options-title">Opções de frete</h3>
                    <p>
                      {shippingCep
                        ? `Entrega para o CEP ${formatCep(shippingCep)}`
                        : 'Informe seu CEP para calcular a entrega.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    className={styles.retryButton}
                    onClick={openCart}
                  >
                    {shippingCep ? 'Alterar CEP' : 'Informar CEP'}
                  </button>
                </div>
                {isShippingLoading && (
                  <p className={styles.shippingStatus} role="status">
                    <FiLoader className={styles.spinner} />
                    Calculando opções de frete...
                  </p>
                )}
                {shippingError && (
                  <div className={styles.shippingError} role="alert">
                    <p>{shippingError}</p>
                    <button
                      type="button"
                      className={styles.retryButton}
                      onClick={refreshShippingOptions}
                      disabled={isShippingLoading}
                    >
                      Tentar novamente
                    </button>
                  </div>
                )}
                {shippingOptions.length > 0 && (
                  <fieldset className={styles.shippingOptionList}>
                    <legend className={styles.srOnly}>
                      Selecione uma opção de frete
                    </legend>
                    {shippingOptions.map((option) => {
                      const isSelected =
                        selectedShipping?.id === option.id &&
                        normalizeCep(selectedShipping?.cep) ===
                          normalizeCep(option.cep);
                      return (
                        <label
                          className={`${styles.shippingOption} ${
                            isSelected ? styles.shippingOptionSelected : ''
                          }`}
                          key={option.id}
                        >
                          <input
                            type="radio"
                            name="checkout-shipping-option"
                            value={option.id}
                            checked={isSelected}
                            onChange={() => selectShipping(option)}
                          />
                          <span className={styles.shippingOptionDetails}>
                            <strong>{option.name}</strong>
                            <small>
                              Entrega em até {option.deliveryDays} dias úteis
                            </small>
                          </span>
                          <strong className={styles.shippingOptionPrice}>
                            {Number(option.price) === 0
                              ? 'Grátis'
                              : formatCurrency(option.price)}
                          </strong>
                        </label>
                      );
                    })}
                  </fieldset>
                )}
                {usingFallbackShipping && (
                  <p className={styles.shippingFallback} role="status">
                    Cotação estimada: a API de frete está temporariamente indisponível.
                  </p>
                )}
                {!shippingCep && (
                  <p className={styles.shippingHint}>
                    Use “Informar CEP” para calcular as opções de frete.
                  </p>
                )}
              </section>
              <section className={styles.deliveryAddress} aria-labelledby="delivery-address-title">
                <div className={styles.deliveryHeading}>
                  <div>
                    <h3 id="delivery-address-title">Endereço de entrega</h3>
                    <p>Esses dados serão incluídos no pedido e no e-mail de confirmação.</p>
                  </div>
                  {shippingAddress && !isPickupOption(activeShipping) && (
                    <span className={styles.deliveryCep}>
                      CEP {formatCep(shippingAddress.cep || shippingCep)}
                    </span>
                  )}
                </div>

                {isPickupOption(activeShipping) ? (
                  <p className={styles.pickupAddress}>Retirada na loja</p>
                ) : shippingAddress ? (
                  <>
                    <button
                      type="button"
                      className={styles.retryButton}
                      onClick={openCart}
                    >
                      Alterar CEP
                    </button>
                    <div className={styles.deliveryFields}>
                      <label>
                        Rua / logradouro *
                        <input
                          autoComplete="address-line1"
                          required
                          value={shippingAddress.logradouro || ''}
                          onChange={(event) =>
                            updateShippingDetails({ logradouro: event.target.value })
                          }
                        />
                      </label>
                      <label>
                        Número *
                        <input
                          inputMode="text"
                          required
                          value={shippingAddress.numero || ''}
                          onChange={(event) =>
                            updateShippingDetails({ numero: event.target.value })
                          }
                        />
                      </label>
                      <label>
                        Complemento
                        <input
                          value={shippingAddress.complemento || ''}
                          onChange={(event) =>
                            updateShippingDetails({ complemento: event.target.value })
                          }
                        />
                      </label>
                      <label>
                        Bairro *
                        <input
                          autoComplete="address-level3"
                          required
                          value={shippingAddress.bairro || ''}
                          onChange={(event) =>
                            updateShippingDetails({ bairro: event.target.value })
                          }
                        />
                      </label>
                      <label>
                        Cidade *
                        <input
                          autoComplete="address-level2"
                          required
                          value={shippingAddress.cidade || ''}
                          onChange={(event) =>
                            updateShippingDetails({ cidade: event.target.value })
                          }
                        />
                      </label>
                      <label>
                        UF *
                        <input
                          autoComplete="address-level1"
                          maxLength={2}
                          required
                          value={shippingAddress.estado || ''}
                          onChange={(event) =>
                            updateShippingDetails({
                              estado: event.target.value.toUpperCase(),
                            })
                          }
                        />
                      </label>
                    </div>
                    {enderecoEntregaError && (
                      <p className={styles.addressError} role="alert">
                        {enderecoEntregaError}
                      </p>
                    )}
                  </>
                ) : (
                  <div className={styles.noDeliveryAddress}>
                    <p>{enderecoEntregaError}</p>
                    <button
                      type="button"
                      className={styles.retryButton}
                      onClick={openCart}
                    >
                      Informar CEP no carrinho
                    </button>
                  </div>
                )}
              </section>
              {!hasVariationIds && (
                <p className={styles.notice} role="alert">
                  Um ou mais itens foram adicionados antes da integração do checkout.
                  Remova-os e adicione-os novamente para atualizar a variação.
                </p>
              )}

              {payment?.method === 'pix' && (
                <section className={styles.pixResult} aria-live="polite">
                  <h3>PIX gerado</h3>
                  {pixImageSource && (
                    <img
                      className={styles.qrCode}
                      src={pixImageSource}
                      alt="QR Code para pagamento PIX"
                    />
                  )}
                  {payment.qrCode &&
                    !pixImageSource &&
                    generatedPixQr.qrCode === payment.qrCode &&
                    generatedPixQr.error && (
                      <p className={styles.qrGenerationError} role="status">
                        {generatedPixQr.error}
                      </p>
                    )}
                  {payment.qrCode && (
                    <>
                      <label className={styles.pixCodeLabel} htmlFor="pix-code">
                        Código PIX copia e cola
                      </label>
                      <textarea
                        id="pix-code"
                        value={payment.qrCode}
                        readOnly
                        rows={4}
                      />
                      <button
                        type="button"
                        className={styles.secondaryButton}
                        onClick={copyPixCode}
                      >
                        <FiCopy size={16} />
                        {copied ? 'Copiado' : 'Copiar código PIX'}
                      </button>
                      <textarea
                        ref={pixFallbackCodeRef}
                        className={styles.pixCopyFallback}
                        value={payment.qrCode}
                        readOnly
                        aria-hidden="true"
                        tabIndex={-1}
                      />
                    </>
                  )}
                  {ticketUrl && (
                    <a
                      className={styles.ticketLink}
                      href={ticketUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Abrir pagamento PIX
                    </a>
                  )}
                  {!payment.qrCode && !payment.qrCodeBase64 && (
                    <p className={styles.statusError} role="alert">
                      A API não retornou os dados do QR Code PIX. Consulte o status ou tente
                      novamente com outro método.
                    </p>
                  )}
                  <p className={styles.pendingMessage}>
                    O pagamento será confirmado automaticamente. Esta página consulta o
                    status a cada 5 segundos.
                  </p>
                  <button
                    type="button"
                    className={`${styles.secondaryButton} ${styles.editPaymentButton}`}
                    onClick={editPixPayment}
                  >
                    Editar dados / Escolher outro método
                  </button>
                </section>
              )}

              {method === 'pix' && !payment && (
                <button
                  type="button"
                  className={styles.primaryButton}
                  onClick={createPixPayment}
                  disabled={
                    submitting ||
                    !buyerNameValid ||
                    !buyerEmailValid ||
                    !buyerCpfValid ||
                    !canPay ||
                    !hasVariationIds
                  }
                >
                  {submitting ? <FiLoader className={styles.spinner} /> : null}
                  {submitting ? 'Gerando PIX...' : 'Gerar QR Code PIX'}
                </button>
              )}

              {method === 'cartao' && (
                <div className={styles.cardPayment}>
                  {payment?.method === 'cartao' ? (
                    <p className={styles.pendingMessage} aria-live="polite">
                      Pagamento{' '}
                      {payment.status === 'pending'
                        ? 'em análise'
                        : payment.status}
                      .
                      A confirmação será consultada automaticamente.
                    </p>
                  ) : !publicKey ? (
                    <p className={styles.notice} role="alert">
                      Configure <code>VITE_MP_PUBLIC_KEY</code> no arquivo de ambiente
                      do frontend para habilitar o pagamento com cartão.
                    </p>
                  ) : !shippingSelected ? (
                    <p className={styles.hint}>
                      Selecione uma opção de frete acima para continuar.
                    </p>
                  ) : !enderecoEntrega ? (
                    <p className={styles.notice} role="alert">
                      {enderecoEntregaError}
                    </p>
                  ) : !buyerNameValid ? (
                    <p className={styles.hint}>
                      Informe seu nome completo acima para carregar o formulário seguro.
                    </p>
                  ) : !buyerEmailValid ? (
                    <p className={styles.hint}>
                      Atualize o e-mail da sua conta para continuar.
                    </p>
                  ) : !buyerCpfValid ? (
                    <p className={styles.hint}>
                      Informe um CPF válido acima para carregar o formulário seguro.
                    </p>
                  ) : (
                    <Suspense fallback={<p className={styles.hint}>Carregando pagamento seguro...</p>}>
                      <CardPayment
                        initialization={cardInitialization}
                        customization={CARD_PAYMENT_CUSTOMIZATION}
                        locale="pt-BR"
                        onSubmit={submitCardPayment}
                        onReady={handleCardReady}
                        onError={handleCardError}
                      />
                    </Suspense>
                  )}
                  {submitting && (
                    <div className={styles.paymentLoading} role="status">
                      <FiLoader className={styles.spinner} size={17} />
                      Processando pagamento...
                    </div>
                  )}
                </div>
              )}

              {visibleStatusError && (
                <div className={styles.statusError} role="alert">
                  <p>{visibleStatusError}</p>
                  {payment && isTerminalFailure(payment.status) && (
                    <button
                      type="button"
                      className={styles.retryButton}
                      onClick={() => {
                        setPayment(null);
                        setStatusError('');
                      }}
                    >
                      Tentar novamente
                    </button>
                  )}
                </div>
              )}
            </section>

            <aside className={styles.orderPanel} aria-labelledby="order-title">
              <h2 id="order-title">Resumo do pedido</h2>
              <div className={styles.orderItems}>
                {cart.map((item) => (
                  <div className={styles.orderItem} key={item.itemId}>
                    <div className={styles.productImage}>
                      {item.imagemUrl ? (
                        <img src={item.imagemUrl} alt="" />
                      ) : (
                        <span>WM</span>
                      )}
                    </div>
                    <div className={styles.productDetails}>
                      <strong>{item.nome}</strong>
                      <span>Tamanho {item.tamanho} · Qtd. {item.quantidade}</span>
                    </div>
                    <strong>{formatCurrency(item.preco * item.quantidade)}</strong>
                  </div>
                ))}
              </div>
              <div className={styles.summaryRow}>
                <span>Subtotal</span>
                <strong>{formatCurrency(subtotal)}</strong>
              </div>
              <div className={styles.summaryRow}>
                <span>Frete {activeShipping ? `· ${activeShipping.name}` : ''}</span>
                <strong>
                  {activeShipping
                    ? paymentShippingCost === 0
                      ? 'Grátis'
                      : formatCurrency(paymentShippingCost)
                    : 'Não selecionado'}
                </strong>
              </div>
              <div className={`${styles.summaryRow} ${styles.totalRow}`}>
                <span>Total</span>
                <strong>{formatCurrency(paymentTotal)}</strong>
              </div>
              <p className={styles.deliveryNote}>
                {isPickupOption(activeShipping)
                  ? 'Retirada na loja.'
                  : activeShipping
                  ? `Entrega para o CEP ${activeShipping.cep}.`
                  : 'Selecione uma opção de frete acima para continuar.'}
              </p>
              <div className={styles.securityNote}>
                <FiShield size={17} />
                <span>Seus dados de cartão são protegidos pelo Mercado Pago.</span>
              </div>
              <Link to="/" className={styles.backToStore}>Continuar comprando</Link>
            </aside>
          </div>
        )}
      </div>
      <CartDrawer />
    </main>
  );
}

export function CheckoutSuccessPage() {
  const location = useLocation();

  if (!location.state?.paymentId) {
    return <Navigate to="/checkout" replace />;
  }

  return (
    <main className={styles.successPage}>
      <section className={styles.successCard}>
        <FiCheckCircle size={54} />
        <p className={styles.eyebrow}>PEDIDO CONFIRMADO</p>
        <h1>Pagamento aprovado!</h1>
        <p>Obrigado pela compra. Seu pedido foi confirmado.</p>
        <Link to="/" className={styles.primaryButton}>Voltar à loja</Link>
      </section>
    </main>
  );
}
