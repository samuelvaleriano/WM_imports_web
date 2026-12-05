import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiEdit2, FiTrash2 } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useCart } from '../../context/useCart.js';
import styles from './ProductCard.module.css';

export default function ProductCard({
  produto,
  isAdmin = false,
  onDeleteProduct,
}) {
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const [isFavorito, setIsFavorito] = useState(false);

  if (!produto) return null;

  const id = produto.id;
  const nome = produto.nome || 'Camisa de futebol';
  const time = produto.time || produto.time_nome;
  const imagemUrl =
    produto.imagemUrl ||
    produto.image_url ||
    produto.image ||
    produto.imagem_url ||
    produto.imagem_capa ||
    produto.imagem;
  const imageCandidates = [
    ...(Array.isArray(produto.imagens_galeria) ? produto.imagens_galeria : []),
    ...(Array.isArray(produto.imagens) ? produto.imagens : []),
  ]
    .map((image) =>
      typeof image === 'string'
        ? image
        : image?.url || image?.imagem_url || image?.image_url,
    )
    .filter((image) => typeof image === 'string' && image.trim());
  const imagemHoverUrl = [...new Set(imageCandidates)].find(
    (image) => image !== imagemUrl,
  );
  const precoOriginal = Number(
    produto.precoOriginal ??
      produto.preco_original ??
      produto.preco ??
      0,
  );
  const descontoInformado = Number(
    produto.desconto_percentual ??
      produto.desconto ??
      produto.percentual_desconto ??
      0,
  ) || 0;
  const precoAtual =
    Number(produto.precoPromocional ?? produto.preco_promocional) ||
    (descontoInformado > 0 && descontoInformado < 100
      ? precoOriginal * (1 - descontoInformado / 100)
      : precoOriginal);
  const parcelas = Number(produto.parcelas) || 3;
  const variations = Array.isArray(produto.variacoes) ? produto.variacoes : [];
  const availableVariations = variations.filter(
    (variation) => Number(variation.estoque) > 0,
  );

  const formatarPreco = (valor) => {
    if (!Number.isFinite(valor)) return 'R$ 0,00';
    return valor.toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    });
  };

  const temDesconto =
    Number.isFinite(precoOriginal) &&
    precoOriginal > 0 &&
    precoOriginal > precoAtual;

  const porcentagemCalculada = temDesconto
    ? Math.round(((precoOriginal - precoAtual) / precoOriginal) * 100)
    : 0;
  const porcentagemDesconto =
    temDesconto && descontoInformado > 0
      ? descontoInformado
      : porcentagemCalculada;

  const valorParcela = precoAtual > 0 ? precoAtual / parcelas : 0;

  const handleCardClick = () => {
    navigate(`/produto/${id}`);
  };

  const handleAddToCart = (event) => {
    event.stopPropagation();
    if (availableVariations.length !== 1) {
      handleCardClick();
      return;
    }

    const variation = availableVariations[0];
    try {
      addToCart(
        {
          ...produto,
          imagemUrl,
          preco: precoAtual,
          variacoes: variations,
        },
        variation.tamanho,
      );
      toast.success(`${nome} (${variation.tamanho}) adicionado ao carrinho.`);
    } catch (error) {
      console.error('Não foi possível adicionar o produto ao carrinho:', error);
      toast.error(error.message || 'Não foi possível adicionar ao carrinho.');
    }
  };

  const handleFavoritoClick = (e) => {
    e.stopPropagation();
    setIsFavorito((prev) => !prev);
  };

  const handleCardKeyDown = (event) => {
    if (
      event.target === event.currentTarget &&
      (event.key === 'Enter' || event.key === ' ')
    ) {
      event.preventDefault();
      handleCardClick();
    }
  };

  const handleDelete = async (event) => {
    event.stopPropagation();
    if (!window.confirm(`Excluir "${nome}"? Esta ação não pode ser desfeita.`)) return;
    await onDeleteProduct(id);
  };

  return (
    <article
      className={styles.card}
      onClick={handleCardClick}
      onKeyDown={handleCardKeyDown}
      role="link"
      tabIndex={0}
      aria-label={`Ver detalhes de ${nome}`}
    >
      {temDesconto && porcentagemDesconto > 0 && (
        <span className={styles.badgeDesconto}>
          -{porcentagemDesconto}% OFF
        </span>
      )}

      <button
        type="button"
        className={`${styles.btnFavorito} ${isFavorito ? styles.favoritado : ''}`}
        onClick={handleFavoritoClick}
        aria-label={isFavorito ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
        aria-pressed={isFavorito}
      >
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill={isFavorito ? 'currentColor' : 'none'}
          stroke="currentColor"
          strokeWidth="2"
        >
          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
        </svg>
      </button>

      {isAdmin && (
        <div className={styles.adminActions}>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              navigate(`/admin/produtos/editar/${id}`);
            }}
            aria-label={`Editar ${nome}`}
            title="Editar produto"
          >
            <FiEdit2 size={15} />
          </button>
          <button type="button" onClick={handleDelete} aria-label={`Excluir ${nome}`} title="Excluir produto">
            <FiTrash2 size={15} />
          </button>
        </div>
      )}

      <div
        className={`${styles.imagemContainer} ${
          imagemHoverUrl ? styles.hasHoverImage : ''
        }`}
      >
        {imagemUrl ? (
          <>
            <img
              src={imagemUrl}
              alt={nome}
              className={`${styles.imagem} ${styles.imagemPrincipal}`}
              loading="lazy"
            />
            {imagemHoverUrl && (
              <img
                src={imagemHoverUrl}
                alt=""
                aria-hidden="true"
                className={`${styles.imagem} ${styles.imagemSecundaria}`}
                loading="lazy"
              />
            )}
          </>
        ) : (
          <span className={styles.imagemAusente}>Imagem indisponível</span>
        )}
      </div>

      <div className={styles.infoContainer}>
        {time && <span className={styles.nomeTime}>{time}</span>}

        <h3 className={styles.tituloProduto} title={nome}>
          {nome}
        </h3>

        <div className={styles.precoContainer}>
          {temDesconto && (
            <span className={styles.precoOriginal}>
              {formatarPreco(precoOriginal)}
            </span>
          )}
          <span className={styles.precoPromocional}>
            {formatarPreco(precoAtual)}
          </span>
        </div>

        {valorParcela > 0 && (
          <span className={styles.parcelamento}>
            ou {parcelas}x de <strong>{formatarPreco(valorParcela)}</strong> sem juros
          </span>
        )}

        <button
          type="button"
          className={styles.btnAddCart}
          onClick={handleAddToCart}
          disabled={variations.length > 0 && availableVariations.length === 0}
        >
          {variations.length > 0 && availableVariations.length === 0
            ? 'Indisponível'
            : availableVariations.length === 1
              ? 'Adicionar ao carrinho'
              : 'Escolher tamanho'}
        </button>

        <button
          type="button"
          className={styles.btnDetalhes}
          onClick={(event) => {
            event.stopPropagation();
            handleCardClick();
          }}
        >
          VER DETALHES
        </button>
      </div>

    </article>
  );
}