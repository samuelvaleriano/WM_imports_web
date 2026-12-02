import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { TeamCategorySelector } from "../../components/TeamCategorySelector/TeamCategorySelector";
import HeroBanner from "../../components/HeroBanner/HeroBanner.jsx";
import { Header } from "../../components/Header/Header";
import Footer from "../../components/Footer/Footer.jsx";
import ProductGrid from "../../components/ProductGrid/ProductGrid.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { deleteProduct, updateProduct, uploadProductImage } from "../../services/adminService.js";
import { toast } from "react-toastify";
import styles from "./HomePage.module.css";
import { matchesProductSearch } from "../../services/productSearch.js";
import { getProducts } from "../../services/productService.js";
import { subscribeToStoreDataChanged } from "../../services/storeRefresh.js";

function getErrorMessage(error, fallback) {
  const { detail } = error.response?.data || {};
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => item?.msg || item?.message || JSON.stringify(item))
      .join("; ");
  }
  if (detail && typeof detail === "object") {
    return detail.message || detail.msg || JSON.stringify(detail);
  }
  return error.message || fallback;
}

export default function HomePage() {
  const location = useLocation();
  const [produtos, setProdutos] = useState([]);
  const [categoriaAtiva, setCategoriaAtiva] = useState("todas");
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState(null);
  const { user, isAuthenticated } = useAuth();
  const isAdmin = isAuthenticated && user?.role === "admin";

  useEffect(() => {
    let controller;
    async function carregarProdutos() {
      controller?.abort();
      const requestController = new AbortController();
      controller = requestController;
      setLoading(true);
      setErro(null);
      try {
        setProdutos(await getProducts({}, requestController.signal));
      } catch (err) {
        if (!requestController.signal.aborted) {
          console.error('Erro ao carregar produtos da vitrine:', err);
          setErro('Não foi possível carregar os produtos.');
        }
      } finally {
        if (!requestController.signal.aborted) setLoading(false);
      }
    }

    carregarProdutos();
    const unsubscribe = subscribeToStoreDataChanged(carregarProdutos);
    return () => {
      unsubscribe();
      controller?.abort();
    };
  }, [location.pathname]);

  const handleUpdateProduct = async (productId, data) => {
    try {
      const updated = await updateProduct(productId, data);
      setProdutos((current) =>
        current.map((product) =>
          product.id === productId ? { ...product, ...updated } : product,
        ),
      );
      toast.success("Produto atualizado com sucesso.");
    } catch (error) {
      console.error("Erro ao atualizar produto:", error);
      toast.error(getErrorMessage(error, "Não foi possível atualizar o produto."));
      throw error;
    }
  };

  const handleDeleteProduct = async (productId) => {
    try {
      await deleteProduct(productId);
      setProdutos((current) => current.filter((product) => product.id !== productId));
      toast.success("Produto excluído com sucesso.");
    } catch (error) {
      console.error("Erro ao excluir produto:", error);
      toast.error(getErrorMessage(error, "Não foi possível excluir o produto."));
    }
  };


  const produtosFiltrados = produtos.filter((produto) => {
    const matchesCategory =
      categoriaAtiva === "todas" ||
      categoriaAtiva === "nacionais" ||
      produto.categoria_slug === categoriaAtiva;
    return matchesCategory && matchesProductSearch(produto, searchTerm);
  });

  if (erro) {
    return <div className={styles.error}>{erro}</div>;
  }

  return (
    <main className={styles.container}>
      <Header searchTerm={searchTerm} onSearchChange={setSearchTerm} />
      <HeroBanner />

      <TeamCategorySelector 
        categoriaAtiva={categoriaAtiva} 
        onSelectCategoria={setCategoriaAtiva} 
      />

      <section className={styles.sectionProdutos}>
        <h1 className={styles.title}>Lançamentos e Destaques</h1>
        <ProductGrid
          loading={loading}
          produtos={produtosFiltrados.map((produto) => {
            const desconto = Number(
              produto.desconto_percentual ??
                produto.desconto ??
                produto.percentual_desconto ??
                0,
            );
            const precoOriginal = Number(produto.preco) || 0;
            const precoAtual =
              desconto > 0 && desconto < 100
                ? precoOriginal * (1 - desconto / 100)
                : precoOriginal;

            return {
              id: produto.id,
              nome: produto.nome,
              time: produto.time_nome || produto.categoria_slug?.toUpperCase(),
              imagemUrl:
                produto.imagem_capa || produto.imagem_url || produto.imagem,
              variacoes: produto.variacoes,
              precoOriginal,
              precoPromocional: precoAtual,
              desconto,
              desconto_percentual: desconto,
              preco: precoAtual,
              preco_original: precoOriginal,
              imagem_url: produto.imagem_url,
              imagem_capa: produto.imagem_capa,
              imagens_galeria: produto.imagens_galeria,
              imagens: produto.imagens,
            };
          })}
          isAdmin={isAdmin}
          onUpdateProduct={handleUpdateProduct}
          onDeleteProduct={handleDeleteProduct}
          onUploadProductImage={uploadProductImage}
          emptyMessage={
            searchTerm
              ? "Nenhum produto encontrado para essa busca."
              : "Nenhum produto encontrado para esta seleção."
          }
        />
      </section>
      <Footer />
    </main>
  );
}