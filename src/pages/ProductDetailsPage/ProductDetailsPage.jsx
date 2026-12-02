import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  FiArrowLeft,
  FiCheck,
  FiShoppingBag,
  FiX,
  FiZap,
  FiZoomIn,
  FiZoomOut,
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import Footer from '../../components/Footer/Footer.jsx';
import { Header } from '../../components/Header/Header.jsx';
import Product3DViewer from '../../components/Product3DViewer/Product3DViewer.jsx';
import { useCart } from '../../context/useCart.js';
import { getProduct } from '../../services/productService.js';
import { subscribeToStoreDataChanged } from '../../services/storeRefresh.js';
import styles from './ProductDetailsPage.module.css';

const SIZE_ORDER = ['PP', 'P', 'M', 'G', 'GG', 'XG', 'XGG', 'XXGG', 'XXXGG'];

function formatCurrency(value) {
  return Number(value).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function getProductImages(product) {
  const gallery = Array.isArray(product.imagens_galeria)
    ? product.imagens_galeria
    : [];
  const images = Array.isArray(product.imagens) ? product.imagens : [];
  const candidates = [
    product.imagem_capa,
    product.imagem_url,
    product.image_url,
    product.image,
    product.imagem,
    ...gallery,
    ...images,
  ];
  return [...new Set(
    candidates
      .map((image) =>
        typeof image === 'string'
          ? image
          : image?.url || image?.imagem_url || image?.image_url,
      )
      .filter((image) => typeof image === 'string' && image.trim()),
  )];
}

function getErrorMessage(error) {
  const detail = error.response?.data?.detail;
  return typeof detail === 'string'
    ? detail
    : 'Não foi possível carregar este produto. Tente novamente.';
}

function ProductDetailsLoading() {
  return (
    <div className={styles.state} role="status" aria-live="polite">
      <span className={styles.loader} aria-hidden="true" />
      Carregando detalhes do produto...
    </div>
  );
}

export default function ProductDetailsPage() {
  const { id } = useParams();
  return <ProductDetailsContent key={id} id={id} />;
}

function ProductDetailsContent({ id }) {
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const [product, setProduct] = useState(null);
  const [selectedVariationId, setSelectedVariationId] = useState(null);
  const [activeImage, setActiveImage] = useState('');
  const [mediaMode, setMediaMode] = useState('photos');
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const zoomTriggerRef = useRef(null);
  const zoomCloseButtonRef = useRef(null);

  useEffect(
    () => subscribeToStoreDataChanged(() => {
      setLoading(true);
      setError('');
      setRefreshVersion((current) => current + 1);
    }),
    [],
  );

  useEffect(() => {
    const controller = new AbortController();
    getProduct(id, controller.signal)
      .then((data) => {
        setProduct(data);
        const variations = Array.isArray(data.variacoes) ? data.variacoes : [];
        const firstAvailable = variations.find(
          (variation) => Number(variation.estoque) > 0,
        );
        setSelectedVariationId(firstAvailable?.id ?? null);
        setActiveImage(getProductImages(data)[0] || '');
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          console.error('Erro ao carregar detalhes do produto:', requestError);
          setError(getErrorMessage(requestError));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [id, retry, refreshVersion]);

  useEffect(() => {
    if (!zoomOpen) return undefined;

    const zoomTrigger = zoomTriggerRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    zoomCloseButtonRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setZoomOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      zoomTrigger?.focus();
    };
  }, [zoomOpen]);

  const images = useMemo(
    () => (product ? getProductImages(product) : []),
    [product],
  );
  const variations = useMemo(() => {
    const productVariations = Array.isArray(product?.variacoes)
      ? [...product.variacoes]
      : [];
    return productVariations.sort((first, second) => {
      const firstIndex = SIZE_ORDER.indexOf(String(first.tamanho).toUpperCase());
      const secondIndex = SIZE_ORDER.indexOf(String(second.tamanho).toUpperCase());
      if (firstIndex === -1 && secondIndex === -1) return 0;
      if (firstIndex === -1) return 1;
      if (secondIndex === -1) return -1;
      return firstIndex - secondIndex;
    });
  }, [product]);
  const selectedVariation = variations.find(
    (variation) => variation.id === selectedVariationId,
  );
  const selectedInStock = Number(selectedVariation?.estoque) > 0;
  const originalPrice = Number(product?.preco) || 0;
  const discount = Number(product?.desconto_percentual) || 0;
  const currentPrice = originalPrice * (1 - discount / 100);
  const timeName =
    product?.time?.nome ||
    product?.time_nome ||
    product?.categoria_slug?.toUpperCase();

  const addSelectedVariation = () => {
    if (!selectedVariation || !selectedInStock) {
      toast.error('Selecione um tamanho disponível antes de continuar.');
      return false;
    }

    try {
      addToCart(
        {
          ...product,
          imagemUrl: product.imagem_capa || product.imagem_url || activeImage,
          preco: currentPrice,
          variacoes: variations,
        },
        selectedVariation.tamanho,
      );
      return true;
    } catch (addError) {
      console.error('Não foi possível adicionar a camisa ao carrinho:', addError);
      toast.error(addError.message || 'Não foi possível adicionar ao carrinho.');
      return false;
    }
  };

  const handleAddToCart = () => {
    if (!addSelectedVariation()) return;
    toast.success(`${product.nome} (${selectedVariation.tamanho}) adicionado ao carrinho.`);
  };

  const handleBuyNow = () => {
    if (!addSelectedVariation()) return;
    try {
      sessionStorage.removeItem('wm_imports_pending_payment');
    } catch (error) {
      console.error('Não foi possível limpar o pagamento anterior:', error);
    }
    navigate('/checkout', { state: { resetPendingPayment: true } });
  };

  const openImageZoom = () => {
    setZoomScale(1);
    setZoomOpen(true);
  };
  const closeImageZoom = () => setZoomOpen(false);

  return (
    <>
      <Header />
      <main className={styles.page}>
        <div className={styles.content}>
          <nav className={styles.breadcrumb} aria-label="Navegação estrutural">
            <Link to="/">Início</Link>
            <span aria-hidden="true">/</span>
            <span>Detalhes do produto</span>
          </nav>

          {loading ? (
            <ProductDetailsLoading />
          ) : error ? (
            <section className={styles.stateError} role="alert">
              <h1>Produto indisponível</h1>
              <p>{error}</p>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setLoading(true);
                  setRetry((count) => count + 1);
                }}
              >
                Tentar novamente
              </button>
            </section>
          ) : product ? (
            <>
              <button
                type="button"
                className={styles.backLink}
                onClick={() => navigate(-1)}
              >
                <FiArrowLeft size={16} />
                Voltar
              </button>

              <div className={styles.productLayout}>
                <section className={styles.mediaColumn} aria-label="Imagens do produto">
                  {mediaMode === 'photos' ? (
                    <div className={styles.mainImage}>
                      {activeImage ? (
                        <button
                          ref={zoomTriggerRef}
                          type="button"
                          className={styles.zoomTrigger}
                          onClick={openImageZoom}
                          aria-label={`Ampliar imagem de ${product.nome}`}
                        >
                          <img src={activeImage} alt={product.nome} />
                          <span className={styles.zoomHint}>
                            <FiZoomIn size={16} />
                            Ampliar imagem
                          </span>
                        </button>
                      ) : (
                        <span className={styles.noImage}>Imagem indisponível</span>
                      )}
                    </div>
                  ) : (
                    <div className={`${styles.mainImage} ${styles.mainImage3D}`}>
                      <Product3DViewer
                        modelUrl={product.model_3d_url || product.modelo_3d_url}
                        productImage={activeImage || images[0]}
                      />
                    </div>
                  )}
                  <div className={styles.thumbnails} aria-label="Selecionar mídia do produto">
                    {images.map((image, index) => (
                      <button
                        type="button"
                        key={image}
                        className={`${styles.thumbnail} ${
                          mediaMode === 'photos' && activeImage === image
                            ? styles.activeThumbnail
                            : ''
                        }`}
                        onClick={() => {
                          setActiveImage(image);
                          setMediaMode('photos');
                        }}
                        aria-label={`Ver imagem ${index + 1}`}
                        aria-pressed={mediaMode === 'photos' && activeImage === image}
                      >
                        <img src={image} alt="" loading="lazy" />
                      </button>
                    ))}
                    <button
                      type="button"
                      className={`${styles.threeDThumbnail} ${
                        mediaMode === '3d' ? styles.activeThumbnail : ''
                      }`}
                      onClick={() => setMediaMode('3d')}
                      aria-pressed={mediaMode === '3d'}
                    >
                      360° 3D
                    </button>
                  </div>
                </section>

                <section className={styles.details} aria-labelledby="product-name">
                  <div className={styles.productEyebrow}>
                    {timeName || 'WM IMPORTS'}
                  </div>
                  <h1 id="product-name">{product.nome}</h1>
                  {discount > 0 && (
                    <div className={styles.discountBadge}>{discount}% OFF</div>
                  )}
                  <div className={styles.priceBlock}>
                    {discount > 0 && (
                      <del className={styles.originalPrice}>
                        {formatCurrency(originalPrice)}
                      </del>
                    )}
                    <strong className={styles.price}>
                      {formatCurrency(currentPrice)}
                    </strong>
                    <span className={styles.installments}>
                      ou em até 3x de {formatCurrency(currentPrice / 3)}
                    </span>
                  </div>

                  <div className={styles.sizeSection}>
                    <div className={styles.sizeHeading}>
                      <h2>Escolha o tamanho</h2>
                      {selectedVariation && (
                        <span
                          className={selectedInStock ? styles.available : styles.soldOut}
                          role="status"
                        >
                          {selectedInStock
                            ? `${selectedVariation.estoque} disponível(is) em estoque`
                            : 'Esgotado'}
                        </span>
                      )}
                    </div>
                    {variations.length > 0 ? (
                      <div className={styles.sizes} role="group" aria-label="Tamanhos disponíveis">
                        {variations.map((variation) => {
                          const available = Number(variation.estoque) > 0;
                          const selected = variation.id === selectedVariationId;
                          return (
                            <button
                              type="button"
                              key={variation.id}
                              className={`${styles.sizeButton} ${
                                selected ? styles.selectedSize : ''
                              } ${!available ? styles.unavailableSize : ''}`}
                              disabled={!available}
                              aria-pressed={selected}
                              onClick={() => setSelectedVariationId(variation.id)}
                            >
                              {variation.tamanho}
                              {selected && available && <FiCheck size={14} />}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <p className={styles.noSizes}>Nenhum tamanho cadastrado para este produto.</p>
                    )}
                    {!selectedVariation && variations.some(
                      (variation) => Number(variation.estoque) > 0,
                    ) && (
                      <p className={styles.chooseSizeHint}>
                        Selecione um tamanho para continuar.
                      </p>
                    )}
                    {variations.length > 0 && !variations.some(
                      (variation) => Number(variation.estoque) > 0,
                    ) && (
                      <p className={styles.noSizes}>Todos os tamanhos estão esgotados.</p>
                    )}
                  </div>

                  <div className={styles.actions}>
                    <button
                      type="button"
                      className={styles.buyNow}
                      disabled={!selectedInStock}
                      onClick={handleBuyNow}
                    >
                      <FiZap size={17} />
                      Comprar agora
                    </button>
                    <button
                      type="button"
                      className={styles.addToCart}
                      disabled={!selectedInStock}
                      onClick={handleAddToCart}
                    >
                      <FiShoppingBag size={17} />
                      Adicionar ao carrinho
                    </button>
                  </div>

                  <div className={styles.description}>
                    <h2>Sobre o produto</h2>
                    <p>{product.descricao || 'Confira os detalhes desta camisa exclusiva WM Imports.'}</p>
                  </div>
                </section>
              </div>
              {zoomOpen && activeImage && (
                <div
                  className={styles.zoomBackdrop}
                  onClick={closeImageZoom}
                >
                  <section
                    className={styles.zoomDialog}
                    role="dialog"
                    aria-modal="true"
                    aria-label={`Imagem ampliada de ${product.nome}`}
                    onClick={(event) => event.stopPropagation()}
                  >
                    <div className={styles.zoomToolbar}>
                      <span>{product.nome}</span>
                      <button
                        ref={zoomCloseButtonRef}
                        type="button"
                        className={styles.zoomClose}
                        onClick={closeImageZoom}
                        aria-label="Fechar imagem ampliada"
                      >
                        <FiX size={21} />
                      </button>
                    </div>
                    <div className={styles.zoomViewport}>
                      <img
                        src={activeImage}
                        alt={`Imagem ampliada: ${product.nome}`}
                        style={{ transform: `scale(${zoomScale})` }}
                        onDoubleClick={() =>
                          setZoomScale((current) => (current > 1 ? 1 : 2))
                        }
                      />
                    </div>
                    <div className={styles.zoomControls} aria-label="Controles de zoom">
                      <button
                        type="button"
                        onClick={() =>
                          setZoomScale((current) => Math.max(1, current - 0.25))
                        }
                        disabled={zoomScale <= 1}
                        aria-label="Reduzir zoom"
                      >
                        <FiZoomOut size={18} />
                      </button>
                      <span aria-live="polite">{Math.round(zoomScale * 100)}%</span>
                      <button
                        type="button"
                        onClick={() =>
                          setZoomScale((current) => Math.min(3, current + 0.25))
                        }
                        disabled={zoomScale >= 3}
                        aria-label="Aumentar zoom"
                      >
                        <FiZoomIn size={18} />
                      </button>
                      <button
                        type="button"
                        className={styles.zoomReset}
                        onClick={() => setZoomScale(1)}
                        disabled={zoomScale === 1}
                      >
                        Redefinir
                      </button>
                    </div>
                  </section>
                </div>
              )}
            </>
          ) : null}
        </div>
      </main>
      <Footer />
    </>
  );
}
