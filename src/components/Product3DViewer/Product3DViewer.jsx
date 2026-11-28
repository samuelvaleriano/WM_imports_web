import styles from './Product3DViewer.module.css';

export default function Product3DViewer({ modelUrl }) {
  if (!modelUrl) {
    return (
      <div className={styles.placeholder} role="status">
        <span className={styles.icon} aria-hidden="true">3D</span>
        <h3>Visualização 3D em breve para este modelo</h3>
        <p>Estamos preparando uma experiência interativa para esta camisa.</p>
      </div>
    );
  }

  return (
    <div className={styles.placeholder} role="status" data-model-url={modelUrl}>
      <span className={styles.icon} aria-hidden="true">3D</span>
      <h3>Modelo 3D disponível</h3>
      <p>O visualizador interativo será conectado nesta área.</p>
    </div>
  );
}
