import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import CartContext from './CartContext.jsx';
import {
  calculateShippingOptions,
  FREE_SHIPPING_THRESHOLD,
  normalizeCep,
} from '../services/shippingService.js';

const CART_STORAGE_KEY = 'wm_imports_cart';
const SHIPPING_STORAGE_KEY = 'wm_imports_shipping';
const SELECTED_SHIPPING_SESSION_KEY = 'wm_selected_shipping';

function loadCart() {
  const savedItems = localStorage.getItem(CART_STORAGE_KEY);
  if (!savedItems) return [];

  try {
    const items = JSON.parse(savedItems);
    if (!Array.isArray(items) || items.some((item) => !isValidCartItem(item))) {
      throw new TypeError('Os dados salvos do carrinho não são uma lista.');
    }
    return items;
  } catch (error) {
    console.error('Não foi possível restaurar o carrinho salvo:', error);
    return [];
  }
}

function isValidCartItem(item) {
  return (
    item &&
    (typeof item.produtoId === 'string' || typeof item.produtoId === 'number') &&
    typeof item.tamanho === 'string' &&
    typeof item.nome === 'string' &&
    Number.isFinite(Number(item.preco)) &&
    Number(item.preco) >= 0 &&
    Number.isInteger(item.quantidade) &&
    item.quantidade > 0
  );
}

function sameCartItem(item, produtoId, tamanho) {
  return (
    String(item.produtoId) === String(produtoId) &&
    item.tamanho === tamanho
  );
}

function loadShipping() {
  let shipping = { cep: '', option: null, address: null };
  try {
    const savedShipping = localStorage.getItem(SHIPPING_STORAGE_KEY);
    if (savedShipping) {
      const parsedShipping = JSON.parse(savedShipping);
      if (
        !parsedShipping ||
        typeof parsedShipping.cep !== 'string' ||
        (parsedShipping.address !== null &&
          parsedShipping.address !== undefined &&
          (typeof parsedShipping.address !== 'object' ||
            typeof parsedShipping.address.cep !== 'string')) ||
        (parsedShipping.option !== null &&
          (!parsedShipping.option ||
            typeof parsedShipping.option.id !== 'string' ||
            !Number.isFinite(Number(parsedShipping.option.price))))
      ) {
        throw new TypeError('Os dados salvos do frete são inválidos.');
      }
      shipping = parsedShipping;
    }
  } catch (error) {
    console.error('Não foi possível restaurar o frete salvo:', error);
  }

  if (shipping.option) {
    const optionCep = normalizeCep(shipping.option.cep);
    const addressCep = normalizeCep(shipping.address?.cep || shipping.cep);
    if (
      optionCep &&
      optionCep === normalizeCep(shipping.cep) &&
      optionCep === addressCep
    ) {
      shipping.option = { ...shipping.option, cep: optionCep, quoteVersion: 0 };
    } else {
      shipping.option = null;
    }
  }

  try {
    const savedOption = sessionStorage.getItem(SELECTED_SHIPPING_SESSION_KEY);
    if (savedOption) {
      const option = JSON.parse(savedOption);
      const optionCep = normalizeCep(option?.cep);
      const currentCep = normalizeCep(shipping.cep);
      const addressCep = normalizeCep(shipping.address?.cep || shipping.cep);
      if (
        option &&
        (typeof option.id === 'string' || typeof option.id === 'number') &&
        Number.isFinite(Number(option.price)) &&
        optionCep &&
        (!currentCep || optionCep === currentCep) &&
        (!addressCep || optionCep === addressCep)
      ) {
        shipping = {
          ...shipping,
          cep: optionCep,
          option: { ...option, cep: optionCep, quoteVersion: 0 },
        };
      }
    }
  } catch (error) {
    console.error('Não foi possível restaurar a opção de frete da sessão:', error);
  }

  return shipping;
}

function isCanceledRequest(error, signal) {
  return (
    signal.aborted ||
    error?.name === 'AbortError' ||
    error?.name === 'CanceledError' ||
    error?.code === 'ERR_CANCELED'
  );
}

function getShippingErrorMessage(error) {
  const detail = error.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) =>
        typeof item === 'string'
          ? item
          : item?.msg || item?.message || JSON.stringify(item),
      )
      .join('; ');
  }
  if (detail && typeof detail === 'object') {
    return detail.message || detail.msg || JSON.stringify(detail);
  }
  return error.message || 'Não foi possível calcular o frete. Tente novamente.';
}

export function CartProvider({ children }) {
  const [cart, setCart] = useState(loadCart);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [shipping, setShipping] = useState(loadShipping);
  const [shippingRefreshVersion, setShippingRefreshVersion] = useState(0);
  const [shippingOptions, setShippingOptions] = useState([]);
  const [isShippingLoading, setIsShippingLoading] = useState(false);
  const [usingFallbackShipping, setUsingFallbackShipping] = useState(false);
  const [shippingError, setShippingError] = useState('');
  const quoteRequestKeyRef = useRef('');
  const shippingCepRef = useRef(shipping.cep);

  useEffect(() => {
    shippingCepRef.current = shipping.cep;
  }, [shipping.cep]);

  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem(SHIPPING_STORAGE_KEY, JSON.stringify(shipping));
    try {
      if (shipping.option) {
        sessionStorage.setItem(
          SELECTED_SHIPPING_SESSION_KEY,
          JSON.stringify(shipping.option),
        );
      } else {
        sessionStorage.removeItem(SELECTED_SHIPPING_SESSION_KEY);
      }
    } catch (error) {
      console.error('Não foi possível salvar a opção de frete da sessão:', error);
    }
  }, [shipping]);

  const addToCart = useCallback((produto, tamanho = 'Único') => {
    if (!produto?.id) {
      throw new Error('O produto precisa ter um identificador para ser adicionado ao carrinho.');
    }

    const tamanhoSelecionado = String(tamanho || 'Único');
    const preco = Number(produto.preco ?? produto.precoPromocional);
    if (!Number.isFinite(preco) || preco < 0) {
      throw new Error('O produto precisa ter um preço válido para ser adicionado ao carrinho.');
    }

    const itemId = `${produto.id}:${tamanhoSelecionado}`;
    const imagemUrl =
      produto.imagemUrl ||
      produto.imagem_url ||
      produto.imagem_capa ||
      produto.imagem;
    const variacao = Array.isArray(produto.variacoes)
      ? produto.variacoes.find(
          (item) => String(item.tamanho) === tamanhoSelecionado,
        )
      : null;
    const variacaoId = variacao?.id ?? variacao?.variacao_id;
    const estoque = Number(variacao?.estoque);

    if (variacao && estoque <= 0) {
      throw new Error('Este tamanho está sem estoque no momento.');
    }

    setCart((currentCart) => {
      const existingItem = currentCart.find((item) =>
        sameCartItem(item, produto.id, tamanhoSelecionado),
      );
      if (existingItem) {
        return currentCart.map((item) =>
          sameCartItem(item, produto.id, tamanhoSelecionado)
            ? {
                ...item,
                variacaoId: variacaoId ?? item.variacaoId,
                estoque: Number.isFinite(estoque) ? estoque : item.estoque,
                quantidade: Number.isFinite(estoque)
                  ? Math.min(item.quantidade + 1, estoque)
                  : item.quantidade + 1,
              }
            : item,
        );
      }

      return [
        ...currentCart,
        {
          itemId,
          produtoId: produto.id,
          nome: produto.nome || 'Camisa de futebol',
          imagemUrl,
          tamanho: tamanhoSelecionado,
          variacaoId,
          estoque: Number.isFinite(estoque) ? estoque : undefined,
          preco,
          quantidade: 1,
        },
      ];
    });
  }, []);

  const removeFromCart = useCallback((produtoId, tamanho) => {
    const tamanhoSelecionado = String(tamanho || 'Único');
    setCart((currentCart) =>
      currentCart.filter(
        (item) => !sameCartItem(item, produtoId, tamanhoSelecionado),
      ),
    );
  }, []);

  const updateQuantity = useCallback((produtoId, tamanho, quantidade) => {
    const tamanhoSelecionado = String(tamanho || 'Único');
    const novaQuantidade = Math.max(1, Math.floor(Number(quantidade) || 1));
    setCart((currentCart) =>
      currentCart.map((item) =>
        sameCartItem(item, produtoId, tamanhoSelecionado)
          ? {
              ...item,
              quantidade:
                Number.isFinite(Number(item.estoque)) && Number(item.estoque) > 0
                  ? Math.min(novaQuantidade, Number(item.estoque))
                  : novaQuantidade,
            }
          : item,
      ),
    );
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const updateShippingCep = useCallback((cep) => {
    const normalizedCep = normalizeCep(cep);
    if (shippingCepRef.current === normalizedCep) return;
    shippingCepRef.current = normalizedCep;
    setShippingOptions([]);
    setIsShippingLoading(false);
    setUsingFallbackShipping(false);
    setShippingError('');
    setShipping((currentShipping) =>
      currentShipping.cep === normalizedCep
        ? currentShipping
        : {
            cep: normalizedCep,
            address: null,
            option: null,
          },
    );
  }, []);

  const updateShippingAddress = useCallback((address) => {
    setShipping((currentShipping) => {
      const cep = address.cep.replace(/\D/g, '');
      const sameAddress = currentShipping.cep === cep;
      return {
        ...currentShipping,
        cep,
        address: {
          ...address,
          numero: sameAddress ? currentShipping.address?.numero || '' : '',
          complemento: sameAddress
            ? currentShipping.address?.complemento || ''
            : '',
        },
      };
    });
  }, []);

  const updateShippingDetails = useCallback((details) => {
    setShipping((currentShipping) => {
      if (!currentShipping.address) return currentShipping;
      return {
        ...currentShipping,
        address: { ...currentShipping.address, ...details },
      };
    });
  }, []);

  const selectShipping = useCallback((option) => {
    setShipping((currentShipping) => {
      if (normalizeCep(option.cep) !== normalizeCep(currentShipping.cep)) {
        return currentShipping;
      }
      return {
        ...currentShipping,
        option: { ...option },
      };
    });
  }, []);
  const refreshShippingOptions = useCallback(() => {
    setShippingRefreshVersion((currentVersion) => currentVersion + 1);
  }, []);
  const openCart = useCallback(() => setIsCartOpen(true), []);
  const closeCart = useCallback(() => setIsCartOpen(false), []);

  const totalItems = cart.reduce((total, item) => total + item.quantidade, 0);
  const subtotal = cart.reduce(
    (total, item) => total + item.preco * item.quantidade,
    0,
  );
  const isFreeShipping = subtotal >= FREE_SHIPPING_THRESHOLD;

  useEffect(() => {
    const cep = normalizeCep(shipping.cep);
    const currentSubtotal = Number(subtotal.toFixed(2));
    if (cep.length !== 8 || totalItems === 0) {
      return undefined;
    }

    const quoteKey = `${cep}:${currentSubtotal}:${totalItems}:${shippingRefreshVersion}`;
    if (quoteRequestKeyRef.current === quoteKey) return undefined;
    quoteRequestKeyRef.current = quoteKey;

    const controller = new AbortController();
    let active = true;
    setIsShippingLoading(true);
    setShippingOptions([]);
    setUsingFallbackShipping(false);
    setShippingError('');

    const timeoutId = window.setTimeout(() => {
      calculateShippingOptions({
        cep,
        subtotal: currentSubtotal,
        quantity: totalItems,
        signal: controller.signal,
      })
        .then(({ options, usedFallback }) => {
          if (!active) return;
          const currentOptions = options.map((option) => ({
            ...option,
            quotedSubtotal: currentSubtotal,
            quotedQuantity: totalItems,
            quoteVersion: shippingRefreshVersion,
          }));
          setShippingOptions(currentOptions);
          setUsingFallbackShipping(usedFallback);
          if (!currentOptions.length) {
            setShippingError('Nenhuma opção de frete disponível para este CEP.');
            setShipping((currentShipping) => ({
              ...currentShipping,
              option: null,
            }));
            return;
          }

          setShipping((currentShipping) => {
            const matchingOption = currentOptions.find(
              (option) => option.id === currentShipping.option?.id,
            );
            return {
              ...currentShipping,
              option: matchingOption || currentOptions[0],
            };
          });
        })
        .catch((error) => {
          if (!active || isCanceledRequest(error, controller.signal)) return;
          console.error('Não foi possível calcular o frete:', error);
          setShippingError(getShippingErrorMessage(error));
        })
        .finally(() => {
          if (active) setIsShippingLoading(false);
        });
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timeoutId);
      controller.abort();
      if (quoteRequestKeyRef.current === quoteKey) {
        quoteRequestKeyRef.current = '';
      }
    };
  }, [shipping.cep, subtotal, totalItems, shippingRefreshVersion]);

  const shippingCost = shipping.option ? Number(shipping.option.price) : 0;
  const isShippingQuoteCurrent = Boolean(shipping.option) &&
    normalizeCep(shipping.option.cep) === normalizeCep(shipping.cep) &&
    Number(shipping.option.quotedSubtotal) === Number(subtotal.toFixed(2)) &&
    Number(shipping.option.quotedQuantity) === totalItems &&
    Number(shipping.option.quoteVersion) === shippingRefreshVersion &&
    !isShippingLoading;
  const total = Number((subtotal + shippingCost).toFixed(2));

  const value = useMemo(
    () => ({
      cart,
      totalItems,
      subtotal,
      shippingCep: shipping.cep,
      shippingAddress: shipping.address,
      selectedShipping: shipping.option,
      shippingOptions,
      isShippingLoading,
      usingFallbackShipping,
      shippingError,
      shippingCost,
      isFreeShipping,
      isShippingQuoteCurrent,
      shippingRefreshVersion,
      total,
      isCartOpen,
      addToCart,
      removeFromCart,
      updateQuantity,
      clearCart,
      updateShippingCep,
      updateShippingAddress,
      updateShippingDetails,
      selectShipping,
      refreshShippingOptions,
      openCart,
      closeCart,
    }),
    [
      cart,
      totalItems,
      subtotal,
      shipping,
      shippingOptions,
      isShippingLoading,
      usingFallbackShipping,
      shippingError,
      shippingCost,
      isFreeShipping,
      isShippingQuoteCurrent,
      shippingRefreshVersion,
      total,
      isCartOpen,
      addToCart,
      removeFromCart,
      updateQuantity,
      clearCart,
      updateShippingCep,
      updateShippingAddress,
      updateShippingDetails,
      selectShipping,
      refreshShippingOptions,
      openCart,
      closeCart,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
