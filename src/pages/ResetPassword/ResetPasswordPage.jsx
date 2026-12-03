import { useState } from 'react';
import { FiArrowLeft } from 'react-icons/fi';
import { Link, useSearchParams } from 'react-router-dom';
import TextField from '@mui/material/TextField';
import { authService } from '../../services/authService.js';
import styles from '../Login/Login.module.css';

function getErrorMessage(error) {
  const detail = error.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => (typeof item === 'string' ? item : item.msg))
      .filter(Boolean)
      .join(' ');
  }
  return 'Não foi possível redefinir sua senha. Solicite um novo link.';
}

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isComplete, setIsComplete] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');
    if (!token) {
      setErrorMessage('O link de redefinição está sem um token válido.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('A nova senha deve ter ao menos 6 caracteres.');
      return;
    }
    if (password !== confirmation) {
      setErrorMessage('A confirmação da nova senha não confere.');
      return;
    }

    setIsSubmitting(true);
    try {
      await authService.resetPassword(token, password);
      setIsComplete(true);
    } catch (error) {
      console.error('Erro ao redefinir a senha:', error);
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className={styles.container}>
      <section className={styles.card}>
        <Link to="/login" className={styles.backLink}>
          <FiArrowLeft aria-hidden="true" />
          Voltar para o login
        </Link>

        <header className={styles.brandHeader}>
          <h1 className={styles.brandLogo}>
            WM<span className={styles.brandGreen}>_IMPORTS</span>
          </h1>
          <p className={styles.subtitle}>Redefina sua senha</p>
        </header>

        {isComplete ? (
          <>
            <p className={styles.profileHint}>
              Sua senha foi alterada. Você já pode entrar com a nova senha.
            </p>
            <Link
              to="/login"
              className={`${styles.submitButton} ${styles.submitLink}`}
            >
              Ir para o login
            </Link>
          </>
        ) : (
          <>
            {errorMessage && (
              <div className={styles.alertError} role="alert">
                {errorMessage}
              </div>
            )}
            <form onSubmit={handleSubmit} className={styles.form} noValidate>
              <TextField
                fullWidth
                label="Nova senha"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className={styles.muiInput}
              />
              <TextField
                fullWidth
                label="Confirmar nova senha"
                type="password"
                autoComplete="new-password"
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                className={styles.muiInput}
              />
              <button
                type="submit"
                disabled={isSubmitting}
                className={styles.submitButton}
              >
                {isSubmitting ? 'SALVANDO...' : 'REDEFINIR SENHA'}
              </button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}
