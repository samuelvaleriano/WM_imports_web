import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  FiAlertCircle,
  FiDollarSign,
  FiPackage,
  FiRefreshCw,
  FiShoppingBag,
  FiUserPlus,
  FiPlus,
} from "react-icons/fi";
import { toast } from "react-toastify";
import Header from "../../components/Header/Header.jsx";
import {
  createLojista,
  getDashboardStats,
} from "../../services/adminService.js";
import { subscribeToStoreDataChanged } from "../../services/storeRefresh.js";
import styles from "./AdminDashboard.module.css";

const EMPTY_STATS = {
  total_revenue: 0,
  total_sales: 0,
  average_ticket: 0,
  pending_orders: 0,
  delivered_orders: 0,
};

function formatCurrency(value) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number(value) || 0);
}

function normalizeStats(data) {
  const stats = data?.stats || data || {};
  return {
    total_revenue:
      stats.faturamento_mes_atual ??
      stats.total_revenue ??
      stats.faturamento_total ??
      0,
    total_sales:
      stats.quantidade_vendas ??
      stats.pedidos_enviados ??
      stats.total_sales ??
      0,
    average_ticket: stats.ticket_medio ?? stats.average_ticket ?? 0,
    pending_orders:
      stats.pedidos_pendentes_envio ??
      stats.pending_orders ??
      stats.pedidos_pendentes ??
      0,
    delivered_orders: stats.pedidos_entregues ?? 0,
  };
}

function StatCard({ icon: Icon, label, value, tone, to, description }) {
  const content = (
    <>
      <div className={styles.statIcon} aria-hidden="true"><Icon size={22} /></div>
      <div>
        <p>{label}</p>
        <strong>{value}</strong>
        {description && <small>{description}</small>}
      </div>
    </>
  );
  const className = `${styles.statCard} ${styles[tone]}`;

  return to ? (
    <Link to={to} className={className}>
      {content}
    </Link>
  ) : (
    <article className={className}>{content}</article>
  );
}

export default function AdminDashboard() {
  const [stats, setStats] = useState(EMPTY_STATS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lojistaForm, setLojistaForm] = useState({
    nome: "",
    email: "",
    senha: "",
  });
  const [creatingLojista, setCreatingLojista] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setStats(normalizeStats(await getDashboardStats()));
    } catch (requestError) {
      console.error("Erro ao carregar o dashboard administrativo:", requestError);
      setError("Não foi possível carregar os dados do painel.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let timer = setTimeout(loadDashboard, 0);
    const unsubscribe = subscribeToStoreDataChanged(() => {
      clearTimeout(timer);
      timer = null;
      loadDashboard();
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [loadDashboard]);


  const handleLojistaChange = (event) => {
    const { name, value } = event.target;
    setLojistaForm((current) => ({ ...current, [name]: value }));
  };

  const handleCreateLojista = async (event) => {
    event.preventDefault();
    const nome = lojistaForm.nome.trim();
    const email = lojistaForm.email.trim();

    if (!nome || !email || !lojistaForm.senha) {
      toast.error("Preencha nome, e-mail e senha do lojista.");
      return;
    }

    if (lojistaForm.senha.length < 6) {
      toast.error("A senha deve ter no mínimo 6 caracteres.");
      return;
    }

    setCreatingLojista(true);
    try {
      await createLojista({ nome, email, senha: lojistaForm.senha });
      setLojistaForm({ nome: "", email: "", senha: "" });
      toast.success("Lojista cadastrado com sucesso.");
    } catch (requestError) {
      console.error("Erro ao cadastrar lojista:", requestError);
      const message =
        requestError.response?.data?.detail ||
        "Não foi possível cadastrar o lojista.";
      toast.error(message);
    } finally {
      setCreatingLojista(false);
    }
  };


  return (
    <main className={styles.page}>
      <Header />
      <div className={styles.content}>
        <div className={styles.heading}>
          <div>
            <p className={styles.eyebrow}>PAINEL DO LOJISTA</p>
            <h1>Dashboard Administrativo</h1>
            <p className={styles.subtitle}>Acompanhe o desempenho da loja e gerencie seus pedidos.</p>
          </div>
          <button type="button" className={styles.refreshButton} onClick={loadDashboard} disabled={loading}>
            <FiRefreshCw size={17} className={loading ? styles.spin : ""} /> Atualizar dados
          </button>
        </div>

        {error && (
          <div className={styles.errorBanner} role="alert">
            <FiAlertCircle size={18} /><span>{error}</span>
            <button type="button" onClick={loadDashboard}>Tentar novamente</button>
          </div>
        )}

        <section className={styles.statsGrid} aria-label="Indicadores de desempenho">
          <StatCard
            icon={FiDollarSign}
            label="Faturamento deste mês"
            value={formatCurrency(stats.total_revenue)}
            tone="green"
            to="/admin/faturamento"
            description="Ver histórico mensal"
          />
          <StatCard
            icon={FiShoppingBag}
            label="Quantidade de vendas"
            value={stats.total_sales}
            tone="blue"
            to="/admin/pedidos?status=expedidos"
            description="Pedidos enviados e entregues"
          />
          <StatCard icon={FiPackage} label="Ticket Médio" value={formatCurrency(stats.average_ticket)} tone="purple" />
          <StatCard
            icon={FiAlertCircle}
            label="Pedidos Pendentes"
            value={stats.pending_orders}
            tone="orange"
            to="/admin/pedidos?status=aguardando_envio"
            description="Aguardando envio"
          />
        </section>

        <section className={styles.userSection}>
          <div className={styles.sectionHeader}>
            <div>
              <h2>Cadastrar lojista</h2>
              <p>Crie um novo acesso administrativo para a equipe da loja.</p>
            </div>
            <FiUserPlus className={styles.userSectionIcon} size={24} aria-hidden="true" />
          </div>
          <form className={styles.userForm} onSubmit={handleCreateLojista}>
            <label>
              Nome
              <input
                name="nome"
                value={lojistaForm.nome}
                onChange={handleLojistaChange}
                placeholder="Nome do lojista"
                autoComplete="name"
              />
            </label>
            <label>
              E-mail
              <input
                name="email"
                type="email"
                value={lojistaForm.email}
                onChange={handleLojistaChange}
                placeholder="lojista@exemplo.com"
                autoComplete="email"
              />
            </label>
            <label>
              Senha
              <input
                name="senha"
                type="password"
                value={lojistaForm.senha}
                onChange={handleLojistaChange}
                placeholder="Mínimo de 6 caracteres"
                autoComplete="new-password"
              />
            </label>
            <button type="submit" className={styles.createUserButton} disabled={creatingLojista}>
              {creatingLojista ? "Cadastrando..." : "Cadastrar lojista"}
            </button>
          </form>
        </section>

        <div className={styles.productAction}>
          <div>
            <h2>Produtos</h2>
            <p>Cadastre camisas, imagens e estoque pelo formulário dedicado.</p>
          </div>
          <Link to="/admin/produtos/novo" className={styles.productActionButton}>
            <FiPlus size={18} /> Novo produto
          </Link>
        </div>

        <div className={styles.productAction}>
          <div>
            <h2>Campanha principal</h2>
            <p>Visualize e altere a imagem e a frase do Hero Banner.</p>
          </div>
          <Link to="/admin/banner" className={styles.productActionButton}>
            Editar banner
          </Link>
        </div>

        <section className={styles.ordersSection}>
          <div className={styles.sectionHeader}>
            <div>
              <h2>Gestão de Pedidos</h2>
              <p>Consulte os pedidos, acompanhe os prazos e atualize cada entrega.</p>
            </div>
            <Link to="/admin/pedidos" className={styles.productActionButton}>
              Abrir gestão de pedidos
            </Link>
          </div>
          <div className={styles.orderShortcuts}>
            <Link to="/admin/pedidos?status=aguardando_envio">
              <span>Pendentes de envio</span>
              <strong>{loading ? "—" : stats.pending_orders}</strong>
            </Link>
            <Link to="/admin/pedidos?status=enviado">
              <span>Enviados</span>
              <strong>
                {loading
                  ? "—"
                  : Math.max(stats.total_sales - stats.delivered_orders, 0)}
              </strong>
            </Link>
            <Link to="/admin/pedidos?status=entregue">
              <span>Entregues</span>
              <strong>{loading ? "—" : stats.delivered_orders}</strong>
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
