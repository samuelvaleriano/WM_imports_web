import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiArrowRight,
  FiCheckCircle,
  FiLoader,
  FiShoppingBag,
  FiX,
} from 'react-icons/fi';
import { useCart } from '../../context/useCart.js';
import {
  calculateShippingOptions,
  FREE_SHIPPING_THRESHOLD,
  normalizeCep,
} from '../../services/shippingService.js';
import { buscarEnderecoPorCep } from '../../services/cepService.js';
import CartItem from '../CartItem/CartItem.jsx';
import styles from './CartDrawer.module.css';

function formatCurrency(value) {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function formatCep(cep) {
  const normalizedCep = normalizeCep(cep);
  return normalizedCep.length > 5
    ? `${normalizedCep.slice(0, 5)}-${normalizedCep.slice(5)}`
    : normalizedCep;
}

function getErrorMessage(error, fallback) {
  const { detail } = error.response?.data || {};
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

export default function CartDrawer() {
  const navigate = useNavigate();
  const {
    cart,
    totalItems,
    subtotal,
    shippingCep,
    shippingAddress,
    selectedShipping,
    shippingCost,
    isFreeShipping,
    total,
    isCartOpen,
    closeCart,
    updateQuantity,
    removeFromCart,
    updateShippingCep,
    updateShippingAddress,
    selectShipping,
    clearSelectedShipping,
    refreshShippingOptions,
    shippingRefreshVersion,
  } = useCart();
  const closeButtonRef = useRef(null);
  const [cepInput, setCepInput] = useState(formatCep(shippingCep));
  const [isCepLoading, setIsCepLoading] = useState(false);
  const [isShippingLoading, setIsShippingLoading] = useState(false);
  const [shippingOptions, setShippingOptions] = useState([]);
  const [usingFallbackShipping, setUsingFallbackShipping] = useState(false);
  const [shippingError, setShippingError] = useState('');
  const [addressError, setAddressError] = useState('');
  const [lookupAttempt, setLookupAttempt] = useState(0);
  const [quoteAttempt, setQuoteAttempt] = useState(0);
  const selectedShippingRef = useRef(selectedShipping);
  const lastQuoteKeyRef = useRef('');
  const handledQuoteAttemptRef = useRef(quoteAttempt);
  const handledShippingRefreshVersionRef = useRef(shippingRefreshVersion);
  const bodyStylesRef = useRef(null);

  useEffect(() => {
    selectedShippingRef.current = selectedShipping;
  }, [selectedShipping]);

  const lookupCep = useCallback(
    async (cep, signal) => {
      const normalizedCep = normalizeCep(cep);
      const address = await buscarEnderecoPorCep(normalizedCep, signal);
      updateShippingCep(normalizedCep);
      updateShippingAddress(address);
      setAddressError('');
    },
    [updateShippingAddress, updateShippingCep],
  );

  useEffect(() => {
    const normalizedCep = normalizeCep(cepInput);
    if (normalizedCep.length !== 8) {
      return undefined;
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(async () => {
      setIsCepLoading(true);
      try {
        await lookupCep(normalizedCep, controller.signal);
      } catch (error) {
        if (!controller.signal.aborted) {
          setAddressError(
            error.message || 'Não foi possível consultar o CEP.',
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsCepLoading(false);
        }
      }
    }, 350);

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [cepInput, lookupAttempt, lookupCep]);

  useEffect(() => {
    const normalizedCep = normalizeCep(cepInput);
    if (normalizedCep.length !== 8 || normalizedCep !== shippingCep) {
      return undefined;
    }
    const manualRetry = quoteAttempt !== handledQuoteAttemptRef.current;
    handledQuoteAttemptRef.current = quoteAttempt;
    const forcedRefresh =
      shippingRefreshVersion !== handledShippingRefreshVersionRef.current;
    handledShippingRefreshVersionRef.current = shippingRefreshVersion;
    const currentSubtotal = Number(subtotal.toFixed(2));
    const currentTotalItems = totalItems;
    const quoteKey = `${normalizedCep}:${currentSubtotal}:${currentTotalItems}`;
    if (
      !manualRetry &&
      !forcedRefresh &&
      lastQuoteKeyRef.current === quoteKey
    ) {
      return undefined;
    }
    const controller = new AbortController();
    let active = true;
    const previousSelection = selectedShippingRef.current;
    setIsShippingLoading(true);
    setShippingOptions([]);
    setUsingFallbackShipping(false);
    setShippingError('');
    if (previousSelection) clearSelectedShipping();

    calculateShippingOptions({
      cep: normalizedCep,
      subtotal: currentSubtotal,
      quantity: currentTotalItems,
      signal: controller.signal,
    })
      .then(({ options, usedFallback }) => {
        if (!active) return;
        lastQuoteKeyRef.current = quoteKey;
        const currentOptions = options.map((option) => ({
          ...option,
          quotedSubtotal: currentSubtotal,
          quotedQuantity: currentTotalItems,
          quoteVersion: shippingRefreshVersion,
        }));
        setShippingOptions(currentOptions);
        setUsingFallbackShipping(usedFallback);
        setShippingError('');
        if (!currentOptions.length) {
          setShippingError('Nenhuma opção de frete disponível para este CEP.');
        }

        const matchingOption = currentOptions.find(
          (option) => option.id === previousSelection?.id,
        );
        if (matchingOption) {
          selectShipping(matchingOption);
        } else if (previousSelection) {
          clearSelectedShipping();
        }
      })
      .catch((error) => {
        if (!active || controller.signal.aborted) return;
        console.error('Não foi possível calcular o frete:', error);
        setShippingOptions([]);
        setUsingFallbackShipping(false);
        clearSelectedShipping();
        setShippingError(
          getErrorMessage(error, 'Não foi possível calcular o frete. Tente novamente.'),
        );
      })
      .finally(() => {
        if (active && !controller.signal.aborted) {
          setIsShippingLoading(false);
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [
    cepInput,
    shippingCep,
    subtotal,
    totalItems,
    quoteAttempt,
    shippingRefreshVersion,
    selectShipping,
    clearSelectedShipping,
  ]);

  const releaseBodyStyles = useCallback(() => {
    const previousStyles = bodyStylesRef.current;
    if (!previousStyles) return;

    document.body.style.overflow =
      previousStyles.overflow === 'hidden' ? '' : previousStyles.overflow;
    document.body.style.pointerEvents =
      previousStyles.pointerEvents === 'none'
        ? ''
        : previousStyles.pointerEvents;
    bodyStylesRef.current = null;
  }, []);

  useLayoutEffect(() => {
    if (!isCartOpen) return undefined;

    bodyStylesRef.current = {
      overflow: document.body.style.overflow,
      pointerEvents: document.body.style.pointerEvents,
    };
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') closeCart();
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      releaseBodyStyles();
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isCartOpen, closeCart, releaseBodyStyles]);

  if (!isCartOpen) return null;

  const handleCheckout = () => {
    releaseBodyStyles();
    closeCart();
    try {
      sessionStorage.removeItem('wm_imports_pending_payment');
    } catch (error) {
      console.error('Não foi possível limpar o pagamento anterior:', error);
    }
    navigate('/checkout', { state: { resetPendingPayment: true } });
  };

  const handleCepSubmit = (event) => {
    event.preventDefault();
    const cep = normalizeCep(cepInput);

    if (cep.length !== 8) {
      setShippingError('Digite um CEP válido com 8 números.');
      setShippingOptions([]);
      setIsShippingLoading(false);
      return;
    }

    setShippingError('');
    setIsShippingLoading(true);
    setLookupAttempt((attempt) => attempt + 1);
    refreshShippingOptions();
    setQuoteAttempt((attempt) => attempt + 1);
  };

  return (
    <div className={styles.overlay} onMouseDown={closeCart}>
      <aside
        className={styles.drawer}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-drawer-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className={styles.header}>
          <div>
            <p className={styles.kicker}>WM IMPORTS</p>
            <h2 className={styles.title} id="cart-drawer-title">
              Meu carrinho <span>({totalItems})</span>
            </h2>
          </div>
          <button
            ref={closeButtonRef}
            className={styles.closeButton}
            type="button"
            onClick={closeCart}
            aria-label="Fechar carrinho"
          >
            <FiX size={21} />
          </button>
        </header>

        {cart.length === 0 ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>
              <FiShoppingBag size={30} />
            </div>
            <h3>Seu carrinho está vazio</h3>
            <p>Escolha seu próximo manto e ele aparecerá aqui.</p>
            <button
              className={styles.continueButton}
              type="button"
              onClick={closeCart}
            >
              Continuar comprando
              <FiArrowRight size={16} />
            </button>
          </div>
        ) : (
          <>
            <div className={styles.items} aria-label="Itens do carrinho">
              {cart.map((item) => (
                <CartItem
                  key={item.itemId}
                  item={item}
                  onIncrement={() =>
                    updateQuantity(
                      item.produtoId,
                      item.tamanho,
                      item.quantidade + 1,
                    )
                  }
                  onDecrement={() =>
                    updateQuantity(
                      item.produtoId,
                      item.tamanho,
                      item.quantidade - 1,
                    )
                  }
                  onRemove={() =>
                    removeFromCart(item.produtoId, item.tamanho)
                  }
                />
              ))}
            </div>

            <section className={styles.shipping}>
              <div className={styles.shippingHeading}>
                <h3>Calcular entrega</h3>
                <span>Informe seu CEP</span>
              </div>
              <form className={styles.cepForm} onSubmit={handleCepSubmit}>
                <label className={styles.srOnly} htmlFor="cart-cep">
                  CEP de entrega
                </label>
                <input
                  id="cart-cep"
                  className={styles.cepInput}
                  inputMode="numeric"
                  autoComplete="postal-code"
                  maxLength={9}
                  placeholder="00000-000"
                  value={cepInput}
                  onChange={(event) => {
                    const cep = normalizeCep(event.target.value);
                    setCepInput(formatCep(cep));
                    setIsCepLoading(false);
                    setShippingOptions([]);
                    setUsingFallbackShipping(false);
                    setShippingError('');
                    setAddressError('');
                    setIsShippingLoading(cep.length === 8);
                    updateShippingCep(cep);
                  }}
                  aria-invalid={Boolean(shippingError)}
                  aria-describedby={[
                    shippingError ? 'cart-cep-error' : null,
                    isCepLoading ? 'cart-cep-loading' : null,
                  ].filter(Boolean).join(' ') || undefined}
                />
                <button
                  className={styles.cepButton}
                  type="submit"
                  disabled={isCepLoading || isShippingLoading}
                >
                  {isCepLoading || isShippingLoading ? (
                    <>
                      <FiLoader className={styles.spinner} size={15} />
                      Calculando
                    </>
                  ) : (
                    'Calcular'
                  )}
                </button>
              </form>
              {isCepLoading && (
                <p className={styles.shippingLoading} id="cart-cep-loading" role="status">
                  Buscando endereço...
                </p>
              )}
              {isShippingLoading && (
                <p className={styles.shippingLoading} role="status">
                  Consultando opções de frete...
                </p>
              )}
              {addressError && (
                <p className={styles.shippingError} role="alert">
                  {addressError}
                </p>
              )}
              {shippingError && (
                <p className={styles.shippingError} id="cart-cep-error" role="alert">
                  {shippingError}
                </p>
              )}

              {shippingAddress &&
                normalizeCep(shippingAddress.cep) === normalizeCep(cepInput) && (
                <div className={styles.addressFields} aria-label="Endereço localizado">
                  <label className={styles.addressField}>
                    <span>Logradouro</span>
                    <input
                      value={shippingAddress.logradouro}
                      readOnly
                      placeholder="Não informado para este CEP"
                    />
                  </label>
                  <label className={styles.addressField}>
                    <span>Bairro</span>
                    <input
                      value={shippingAddress.bairro}
                      readOnly
                      placeholder="Não informado para este CEP"
                    />
                  </label>
                  <label className={styles.addressField}>
                    <span>Cidade</span>
                    <input value={shippingAddress.cidade} readOnly />
                  </label>
                  <label className={styles.addressField}>
                    <span>Estado</span>
                    <input value={shippingAddress.estado} readOnly />
                  </label>
                </div>
              )}

              {shippingOptions.length > 0 && (
                <>
                  <fieldset className={styles.options}>
                    <legend className={styles.srOnly}>Opções de entrega</legend>
                    {shippingOptions.map((option) => {
                      const optionIsFree = Number(option.price) === 0;
                      const isSelected = selectedShipping?.id === option.id;

                      return (
                        <label
                          className={`${styles.shippingOption} ${
                            isSelected ? styles.shippingOptionSelected : ''
                          }`}
                          key={option.id}
                        >
                          <input
                            type="radio"
                            name="shipping-option"
                            value={option.id}
                            checked={isSelected}
                            onChange={() => selectShipping(option)}
                          />
                          <span className={styles.radioMark} aria-hidden="true" />
                          <span className={styles.optionDetails}>
                            <strong>{option.name}</strong>
                            <small>
                              Entrega em até {option.deliveryDays} dias úteis
                            </small>
                          </span>
                          <span className={styles.optionPrice}>
                            {optionIsFree ? (
                              <>
                                <del>{formatCurrency(option.price)}</del>
                                <strong>Grátis</strong>
                              </>
                            ) : (
                              <strong>{formatCurrency(option.price)}</strong>
                            )}
                          </span>
                        </label>
                      );
                    })}
                  </fieldset>
                  {usingFallbackShipping && (
                    <p className={styles.shippingFallback} role="status">
                      Cotação estimada: a API de frete está temporariamente indisponível.
                    </p>
                  )}
                </>
              )}

              <div className={styles.freeShipping}>
                <div className={styles.freeShippingText}>
                  <FiCheckCircle size={16} />
                  <span>
                    {isFreeShipping
                      ? 'Você ganhou frete grátis!'
                      : `Faltam ${formatCurrency(
                          Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal),
                        )} para ganhar frete grátis`}
                  </span>
                </div>
                <div
                  className={styles.progressTrack}
                  role="progressbar"
                  aria-label="Progresso para frete grátis"
                  aria-valuemin={0}
                  aria-valuemax={FREE_SHIPPING_THRESHOLD}
                  aria-valuenow={Math.min(subtotal, FREE_SHIPPING_THRESHOLD)}
                >
                  <span
                    className={styles.progressFill}
                    style={{
                      width: `${Math.min(
                        (subtotal / FREE_SHIPPING_THRESHOLD) * 100,
                        100,
                      )}%`,
                    }}
                  />
                </div>
              </div>
            </section>

            <footer className={styles.summary}>
              <div className={styles.summaryRow}>
                <span>Subtotal</span>
                <strong>{formatCurrency(subtotal)}</strong>
              </div>
              <div className={styles.summaryRow}>
                <span>Frete</span>
                <span className={styles.shippingValue}>
                  {selectedShipping
                    ? shippingCost === 0
                      ? 'Grátis'
                      : formatCurrency(shippingCost)
                    : 'Selecione a entrega'}
                </span>
              </div>
              <div className={`${styles.summaryRow} ${styles.grandTotal}`}>
                <span>{selectedShipping ? 'Total geral' : 'Total parcial'}</span>
                <strong>{formatCurrency(total)}</strong>
              </div>
              <p className={styles.shippingNote}>
                {selectedShipping
                  ? `Entrega ${selectedShipping.name} para o CEP ${selectedShipping.cep}.`
                  : 'Informe seu CEP e selecione uma opção de entrega.'}
              </p>
              <button
                className={styles.checkoutButton}
                type="button"
                onClick={handleCheckout}
              >
                Finalizar compra
                <FiArrowRight size={18} />
              </button>
              <button
                className={styles.continueLink}
                type="button"
                onClick={closeCart}
              >
                Continuar comprando
              </button>
            </footer>
          </>
        )}
      </aside>
    </div>
  );
}
