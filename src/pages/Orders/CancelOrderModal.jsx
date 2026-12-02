import styles from './CancelOrderModal.module.css';

export default function CancelOrderModal({ onClose, onConfirm, loading }) {
  const handleSubmit = (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    onConfirm(String(formData.get('motivo_cancelamento') || '').trim());
  };

  return (
    <div className={styles.overlay}>
      <section
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cancel-order-title"
        aria-describedby="cancel-order-description"
      >
        <p className={styles.eyebrow}>AÇÃO IRREVERSÍVEL</p>
        <h2 id="cancel-order-title">Cancelar venda?</h2>
        <p id="cancel-order-description" className={styles.warning}>
          O pedido será cancelado, os itens voltarão ao estoque e um e-mail de
          notificação será enviado ao cliente e ao lojista.
        </p>
        <form onSubmit={handleSubmit}>
          <label htmlFor="cancel-order-reason">
            Motivo do cancelamento <span>(opcional)</span>
          </label>
          <textarea
            id="cancel-order-reason"
            name="motivo_cancelamento"
            maxLength={500}
            rows={4}
            placeholder="Ex.: Solicitação do cliente, indisponibilidade de tamanho..."
            disabled={loading}
          />
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.backButton}
              onClick={onClose}
              disabled={loading}
            >
              Voltar
            </button>
            <button
              type="submit"
              className={styles.confirmButton}
              disabled={loading}
            >
              {loading ? 'Cancelando...' : 'Confirmar Cancelamento'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
