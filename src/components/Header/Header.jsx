import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FiSearch, FiShoppingBag, FiUser } from "react-icons/fi";
import ShirtMenu from "../ShirtMenu/ShirtMenu";
import { useAuth } from "../../context/AuthContext";
import { useCart } from "../../context/useCart.js";
import UserAvatar from "../UserAvatar/UserAvatar.jsx";
import { getUserDisplayName } from "../../utils/userProfile.js";
import CartDrawer from "../CartDrawer/CartDrawer.jsx";
import styles from "./Header.module.css";

export function Header({ searchTerm: controlledSearchTerm, onSearchChange }) {
  const [localSearchTerm, setLocalSearchTerm] = useState("");
  const searchTerm = controlledSearchTerm ?? localSearchTerm;
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuth();
  const { totalItems, openCart } = useCart();

  const handleLogout = () => {
    logout();
    navigate("/", { replace: true });
  };

  const handleSearch = (e) => {
    e.preventDefault();
    const query = searchTerm.trim();
    if (onSearchChange) {
      onSearchChange(searchTerm);
    } else {
      navigate(query ? `/catalogo?busca=${encodeURIComponent(query)}` : "/catalogo");
    }
  };

  const handleSearchChange = (e) => {
    const value = e.target.value;
    if (onSearchChange) {
      onSearchChange(value);
    } else {
      setLocalSearchTerm(value);
    }
  };

  return (
    <>
      <header className={styles.header}>
        <div className={styles.container}>
          <div className={styles.leftGroup}>
            <ShirtMenu />
            <Link
              to="/"
              className={styles.logo}
              aria-label="WM Imports - Página inicial"
            >
              <img
                src="/images/logo.jpg"
                alt=""
                aria-hidden="true"
                className={styles.logoImage}
              />
              <span className={styles.logoText}>
                WM<span className={styles.logoHighlight}>_IMPORTS</span>
              </span>
            </Link>
          </div>

          <form onSubmit={handleSearch} className={styles.searchBar}>
            <input
              type="text"
              placeholder="Buscar camisa, time..."
              value={searchTerm}
              onChange={handleSearchChange}
              className={styles.searchInput}
            />
            <button
              type="submit"
              className={styles.searchButton}
              aria-label="Buscar"
            >
              <FiSearch size={16} />
            </button>
          </form>

          <div className={styles.rightGroup}>
            {isAuthenticated ? (
              <div className={styles.userArea}>
                <Link
                  to="/perfil"
                  className={styles.profileLink}
                  aria-label={`Abrir perfil de ${getUserDisplayName(user)}`}
                >
                  <UserAvatar user={user} size="small" />
                  <span className={styles.userName}>
                    Olá, <strong>{getUserDisplayName(user).split(" ")[0]}</strong>
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className={styles.logoutBtn}
                  title="Sair da conta"
                >
                  Sair
                </button>
              </div>
            ) : (
              <Link to="/login" className={styles.userBtn} aria-label="Entrar">
                <FiUser size={22} />
              </Link>
            )}

            <button
              type="button"
              className={styles.cartBtn}
              onClick={openCart}
              aria-label={`Abrir carrinho (${totalItems} itens)`}
              aria-haspopup="dialog"
            >
              <FiShoppingBag size={22} />
              {totalItems > 0 && (
                <span className={styles.cartBadge}>{totalItems}</span>
              )}
            </button>
          </div>
        </div>
      </header>
      <CartDrawer />
    </>
  );
}

export default Header;
