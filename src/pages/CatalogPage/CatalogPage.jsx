import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import Footer from '../../components/Footer/Footer.jsx';
import { Header } from '../../components/Header/Header.jsx';
import ProductGrid from '../../components/ProductGrid/ProductGrid.jsx';
import { matchesProductSearch } from '../../services/productSearch.js';
import { getProducts } from '../../services/productService.js';
import { subscribeToStoreDataChanged } from '../../services/storeRefresh.js';
import styles from './CatalogPage.module.css';

function formatSlug(slug) {
  if (!slug) return '';

  return slug
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export default function CatalogPage() {
  const { categoria, subcategoria, time } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedTime = time || searchParams.get('time') || '';
  const [produtos, setProdutos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState(null);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    const filtros = {};

    if (selectedTime) {
      filtros.time = selectedTime;
    } else {
      if (categoria) filtros.categoria = categoria;
      if (subcategoria) filtros.subcategoria = subcategoria;
    }

    let controller;
    async function carregarProdutos() {
      controller?.abort();
      const requestController = new AbortController();
      controller = requestController;
      setLoading(true);
      setErro(null);

      try {
        setProdutos(await getProducts(filtros, requestController.signal));
      } catch (error) {
        if (!requestController.signal.aborted) {
          console.error('Erro ao carregar produtos do catálogo:', error);
          setErro('Não foi possível carregar os produtos. Tente novamente.');
        }
      } finally {
        if (!requestController.signal.aborted) {
          setLoading(false);
        }
      }
    }

    carregarProdutos();
    const unsubscribe = subscribeToStoreDataChanged(carregarProdutos);

    return () => {
      unsubscribe();
      controller?.abort();
    };
  }, [categoria, subcategoria, selectedTime, tentativa]);

  const paginaAtual = selectedTime
    ? searchParams.get('timeNome') || formatSlug(selectedTime)
    : subcategoria
      ? formatSlug(subcategoria)
      : categoria
        ? formatSlug(categoria)
        : 'Catálogo Geral';
  const searchTerm = searchParams.get('busca') || '';
  const produtosFiltrados = produtos.filter((produto) =>
    matchesProductSearch(produto, searchTerm),
  );
  const handleSearchChange = (value) => {
    const nextSearchParams = new URLSearchParams(searchParams);
    if (value) {
      nextSearchParams.set('busca', value);
    } else {
      nextSearchParams.delete('busca');
    }
    setSearchParams(nextSearchParams, { replace: true });
  };

  return (
    <>
      <Header searchTerm={searchTerm} onSearchChange={handleSearchChange} />
      <main className={styles.container}>
        <nav className={styles.breadcrumb} aria-label="Navegação estrutural">
          <Link to="/">Início</Link>
          <span aria-hidden="true"> / </span>
          <Link to="/catalogo">Catálogo</Link>
          {categoria && (
            <>
              <span aria-hidden="true"> / </span>
              <span>{formatSlug(categoria)}</span>
            </>
          )}
          {subcategoria && (
            <>
              <span aria-hidden="true"> / </span>
              <span>{formatSlug(subcategoria)}</span>
            </>
          )}
          {time && (
            <>
              <span aria-hidden="true"> / </span>
              <span>{formatSlug(time)}</span>
            </>
          )}
        </nav>

        <section className={styles.catalogo} aria-labelledby="catalogo-titulo">
          <div className={styles.cabecalho}>
            <span className={styles.badge}>WM Imports</span>
            <h1 className={styles.title} id="catalogo-titulo">
              {paginaAtual}
            </h1>
          </div>

          {erro ? (
            <div className={styles.erro} role="alert">
              <p>{erro}</p>
              <button
                className={styles.botaoTentarNovamente}
                onClick={() => setTentativa((atual) => atual + 1)}
                type="button"
              >
                Tentar novamente
              </button>
            </div>
          ) : (
            <ProductGrid
              produtos={produtosFiltrados}
              loading={loading}
              emptyMessage={
                searchTerm
                  ? 'Nenhum produto encontrado para essa busca.'
                  : 'Nenhum produto encontrado nesta categoria.'
              }
            />
          )}
        </section>
      </main>
      <Footer />
    </>
  );
}
