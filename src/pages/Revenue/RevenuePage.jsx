import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowLeft, FiDollarSign } from 'react-icons/fi';
import Header from '../../components/Header/Header.jsx';
import { getMonthlyRevenue } from '../../services/adminService.js';
import { subscribeToStoreDataChanged } from '../../services/storeRefresh.js';
import styles from './RevenuePage.module.css';

const MONTHS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];
const SHORT_MONTHS = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

function formatCurrency(value) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number(value) || 0);
}

export default function RevenuePage() {
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [monthlyData, setMonthlyData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshVersion, setRefreshVersion] = useState(0);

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
    let active = true;
    getMonthlyRevenue(year, undefined, controller.signal)
      .then((data) => {
        if (active) setMonthlyData(Array.isArray(data) ? data : []);
      })
      .catch((requestError) => {
        if (!active || controller.signal.aborted) return;
        console.error('Erro ao carregar o faturamento mensal:', requestError);
        setError('Não foi possível carregar o histórico de faturamento.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [year, refreshVersion]);

  const monthlyTotals = useMemo(
    () => Array.from({ length: 12 }, (_, index) => {
      const monthNumber = index + 1;
      return monthlyData.find((item) => Number(item.mes) === monthNumber) || {
        mes: monthNumber,
        ano: year,
        label: `${SHORT_MONTHS[index]}/${year}`,
        total_faturado: 0,
        quantidade_pedidos: 0,
      };
    }),
    [monthlyData, year],
  );
  const selectedMonth = monthlyTotals.find(
    (item) => Number(item.mes) === month,
  );
  const annualTotal = monthlyTotals.reduce(
    (total, item) => total + Number(item.total_faturado || 0),
    0,
  );
  const maxMonthlyTotal = Math.max(
    ...monthlyTotals.map((item) => Number(item.total_faturado) || 0),
    1,
  );

  return (
    <>
      <Header />
      <main className={styles.page}>
        <div className={styles.content}>
          <Link to="/admin" className={styles.backLink}>
            <FiArrowLeft size={17} /> Voltar ao dashboard
          </Link>
          <header className={styles.heading}>
            <div>
              <p className={styles.eyebrow}>PAINEL DO LOJISTA</p>
              <h1>Faturamento</h1>
              <p>Resumo mensal das vendas com pagamento aprovado.</p>
            </div>
            <label className={styles.yearFilter}>
              Ano
              <select
                value={year}
                onChange={(event) => {
                  setLoading(true);
                  setError('');
                  setYear(Number(event.target.value));
                }}
              >
                {Array.from({ length: 6 }, (_, index) => currentYear - index).map(
                  (optionYear) => (
                    <option key={optionYear} value={optionYear}>{optionYear}</option>
                  ),
                )}
              </select>
            </label>
          </header>

          {error && <p className={styles.error} role="alert">{error}</p>}

          <section className={styles.summaryGrid} aria-label="Resumo do faturamento">
            <article className={styles.summaryCard}>
              <FiDollarSign size={22} aria-hidden="true" />
              <div>
                <span>Faturamento em {MONTHS[month - 1]}</span>
                <strong>{loading ? 'Carregando...' : formatCurrency(selectedMonth?.total_faturado)}</strong>
              </div>
            </article>
            <article className={styles.summaryCard}>
              <span>Pedidos pagos no mês</span>
              <strong>{loading ? '—' : Number(selectedMonth?.quantidade_pedidos) || 0}</strong>
            </article>
            <article className={styles.summaryCard}>
              <span>Total do ano</span>
              <strong>{loading ? 'Carregando...' : formatCurrency(annualTotal)}</strong>
            </article>
          </section>

          <section className={styles.chartCard} aria-labelledby="revenue-chart-title">
            <div className={styles.chartHeader}>
              <div>
                <h2 id="revenue-chart-title">Vendas por mês</h2>
                <p>Selecione um mês no gráfico ou no filtro para consultar o total.</p>
              </div>
              <label className={styles.monthFilter}>
                Mês
                <select
                  value={month}
                  onChange={(event) => setMonth(Number(event.target.value))}
                >
                  {MONTHS.map((name, index) => (
                    <option key={name} value={index + 1}>{name}</option>
                  ))}
                </select>
              </label>
            </div>

            {loading ? (
              <div className={styles.chartState} role="status">Carregando gráfico...</div>
            ) : error ? (
              <div className={styles.chartState}>O gráfico ficará disponível após carregar os dados.</div>
            ) : (
              <div className={styles.chart} role="group" aria-label={`Faturamento mensal de ${year}`}>
                {monthlyTotals.map((item, index) => {
                  const total = Number(item.total_faturado) || 0;
                  const height = total
                    ? Math.max((total / maxMonthlyTotal) * 100, 4)
                    : 2;
                  return (
                    <button
                      type="button"
                      key={item.mes}
                      className={month === Number(item.mes) ? styles.selectedMonth : ''}
                      onClick={() => setMonth(Number(item.mes))}
                      aria-pressed={month === Number(item.mes)}
                      aria-label={`${MONTHS[index]}: ${formatCurrency(total)}, ${Number(item.quantidade_pedidos) || 0} pedidos`}
                      title={`${MONTHS[index]}: ${formatCurrency(total)}`}
                    >
                      <span className={styles.barValue}>
                        {total > 0 ? formatCurrency(total) : '—'}
                      </span>
                      <span className={styles.barTrack}>
                        <span className={styles.bar} style={{ height: `${height}%` }} />
                      </span>
                      <span className={styles.monthLabel}>{SHORT_MONTHS[index]}</span>
                    </button>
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
