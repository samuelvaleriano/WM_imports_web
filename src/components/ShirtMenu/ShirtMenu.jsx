import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FiGrid } from "react-icons/fi";
import { gsap } from "gsap";
import { useAuth } from "../../context/AuthContext";
import UserAvatar from "../UserAvatar/UserAvatar.jsx";
import { getUserDisplayName } from "../../utils/userProfile.js";
import styles from "./ShirtMenu.module.css";

const MENU_ESTRUTURA = [
  {
    titulo: "Início",
    slug: "inicio",
    icon: "home",
    path: "/",
  },
  {
    titulo: "Brasileiros",
    slug: "brasileiros",
    icon: "br",
    subcategorias: [
      {
        nome: "Rio de Janeiro",
        slug: "rio-de-janeiro",
        escudo: "/escudos/campeonato_carioca.png.png",
        times: [
          { nome: "Flamengo", slug: "flamengo", escudo: "/escudos/flamengo.png.png" },
          { nome: "Fluminense", slug: "fluminense", escudo: "/escudos/fluminense.png.png" },
          { nome: "Botafogo", slug: "botafogo", escudo: "/escudos/botafogo.png.png" },
          { nome: "Vasco", slug: "vasco", escudo: "/escudos/vasco.png.png" },
        ],
      },
      {
        nome: "Minas Gerais",
        slug: "minas-gerais",
        escudo: "/escudos/campeonato_mineiro.png.png",
        times: [
          { nome: "Atlético MG", slug: "atletico-mg", escudo: "/escudos/atletico_mineiro.png.png" },
          { nome: "Cruzeiro", slug: "cruzeiro", escudo: "/escudos/cruzeiro.png.png" },
        ],
      },
      {
        nome: "Nordeste",
        slug: "nordeste",
        times: [
          { nome: "Bahia", slug: "bahia", escudo: "/escudos/bahia.png.png" },
          { nome: "Fortaleza", slug: "fortaleza", escudo: "/escudos/fortaleza.png.png" },
        ],
      },
      {
        nome: "São Paulo",
        slug: "sao-paulo",
        escudo: "/escudos/campeonato_paulista.png.png",
        times: [
          { nome: "Corinthians", slug: "corinthians", escudo: "/escudos/corinthians.png.png" },
          { nome: "Palmeiras", slug: "palmeiras", escudo: "/escudos/palmeiras.png.png" },
          { nome: "São Paulo", slug: "sao-paulo-fc" },
        ],
      },
      {
        nome: "Rio Grande do Sul",
        slug: "rio-grande-do-sul",
        escudo: "/escudos/campeonato_gaucho.png.png",
        times: [
          { nome: "Internacional", slug: "internacional", escudo: "/escudos/internacional.png.png" },
          { nome: "Grêmio", slug: "gremio", escudo: "/escudos/gremio.png.png" },
        ],
      },
    ],
  },
  {
    titulo: "Internacionais",
    slug: "internacionais",
    icon: "globe",
    subcategorias: [
      {
        nome: "Bundesliga",
        slug: "bundesliga",
        escudo: "/escudos/bundesliga.png.png",
        times: [
          { nome: "Bayer Leverkusen", slug: "bayer-leverkusen", escudo: "/escudos/bayer_leverkusen.png.png" },
          { nome: "Bayern de Munique", slug: "bayern-de-munique", escudo: "/escudos/bayern_munich.png.png" },
          { nome: "Borussia Dortmund", slug: "borussia-dortmund", escudo: "/escudos/borussia_dortmund.png.png" },
          { nome: "RB Leipzig", slug: "rb-leipzig", escudo: "/escudos/rb_leipzig.png.png" },
        ],
      },
      {
        nome: "La Liga",
        slug: "la-liga",
        escudo: "/escudos/laliga.png.png",
        times: [
          { nome: "Real Madrid", slug: "real-madrid", escudo: "/escudos/real_madrid.png.png" },
          { nome: "Barcelona", slug: "barcelona", escudo: "/escudos/barcelona.png.png" },
          { nome: "Atlético de Madrid", slug: "atletico-de-madrid", escudo: "/escudos/atletico_madrid.png.png" },
          { nome: "Real Sociedad", slug: "real-sociedad", escudo: "/escudos/real_sociedad.png.png" },
          { nome: "Athletic Bilbao", slug: "athletic-bilbao", escudo: "/escudos/athletic_bilbao.png.png" },
          { nome: "Sevilla", slug: "sevilla", escudo: "/escudos/sevilla.png.png" },
          { nome: "Valencia", slug: "valencia", escudo: "/escudos/valencia.pngvalencia.png.png" },
          { nome: "Villarreal", slug: "villarreal", escudo: "/escudos/villarreal.png.png" },
        ],
      },
      {
        nome: "Ligue 1",
        slug: "ligue-1",
        escudo: "/escudos/ligue_1.png.png",
        times: [
          { nome: "Lyon", slug: "lyon", escudo: "/escudos/lyon.pnglyon.png.png" },
          { nome: "Mônaco", slug: "monaco", escudo: "/escudos/monaco.png.png" },
          { nome: "PSG", slug: "psg", escudo: "/escudos/psg.png.png" },
          { nome: "Marseille", slug: "marseille", escudo: "/escudos/marseille.png.png" },
        ],
      },
      {
        nome: "Premier League",
        slug: "premier-league",
        escudo: "/escudos/Premier-League.png_v=1755197528&width=80.png",
        times: [
          { nome: "Arsenal", slug: "arsenal", escudo: "/escudos/arsenal.png.png" },
          { nome: "Chelsea", slug: "chelsea", escudo: "/escudos/chelsea.png.png" },
          { nome: "Everton", slug: "everton" },
          { nome: "Liverpool", slug: "liverpool", escudo: "/escudos/liverpool.png.png" },
          { nome: "Manchester City", slug: "manchester-city", escudo: "/escudos/manchester_city.png.png" },
          { nome: "Manchester United", slug: "manchester-united", escudo: "/escudos/manchester_united.png.png" },
          { nome: "Newcastle United", slug: "newcastle-united", escudo: "/escudos/newcastle.png.png" },
          { nome: "Tottenham", slug: "tottenham", escudo: "/escudos/tottenham.png.png" },
          { nome: "West Ham", slug: "west-ham", escudo: "/escudos/west_ham.png.png" },
          { nome: "Wolverhampton", slug: "wolverhampton", escudo: "/escudos/wolverhampton.png.png" },
          { nome: "Aston Villa", slug: "aston-villa", escudo: "/escudos/aston_villa.png.png" },
        ],
      },
      {
        nome: "Serie A",
        slug: "serie-a",
        times: [
          { nome: "Inter de Milão", slug: "inter-de-milao", escudo: "/escudos/inter_milan.png.png" },
          { nome: "AC Milan", slug: "ac-milan", escudo: "/escudos/milan.png.png" },
          { nome: "Juventus", slug: "juventus", escudo: "/escudos/juventus.png.png" },
          { nome: "Roma", slug: "roma", escudo: "/escudos/roma.png.png" },
          { nome: "Napoli", slug: "napoli", escudo: "/escudos/napoli.png.png" },
        ],
      },
      { nome: "Libertadores", slug: "libertadores" },
      { nome: "UEFA Champions League", slug: "uefa-champions-league" },
      { nome: "Resto do Mundo", slug: "resto-do-mundo" },
    ],
  },
  {
    titulo: "Seleções",
    slug: "selecoes",
    icon: "trophy",
    subcategorias: [
      { nome: "África", slug: "africa" },
      { nome: "América Sul/Norte", slug: "america-sul-norte" },
      { nome: "Ásia", slug: "asia", escudo: "/escudos/asia.png.png" },
      { nome: "Europa", slug: "europa" },
    ],
  },
  {
    titulo: "Retrô",
    slug: "retro",
    icon: "retro",
  },
  {
    titulo: "Femininas",
    slug: "femininas",
    icon: "female",
  },
];

const SHIRT_PATH_D =
  "M 0 0.082 C 0.05 0.068 0.105 0.052 0.15 0.044 Q 0.335 0.088 0.515 0.044 C 0.605 0.058 0.705 0.088 0.785 0.138 C 0.855 0.205 0.892 0.315 0.912 0.425 L 0.735 0.448 L 0.735 0.985 Q 0.735 0.998 0.71 0.998 L 0.02 0.998 Q 0 0.998 0 0.985 Z";

function CategoryIcon({ type }) {
  switch (type) {
    case "home":
      return (
        <svg viewBox="0 0 24 24" className={styles.pillIcon} fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5z" />
        </svg>
      );
    case "br":
      return (
        <svg viewBox="0 0 24 24" className={styles.pillIcon}>
          <circle cx="12" cy="12" r="9.5" fill="#059669" stroke="#10B981" strokeWidth="1.5" />
          <polygon points="12,5.5 18.5,12 12,18.5 5.5,12" fill="#FACC15" />
          <circle cx="12" cy="12" r="3.2" fill="#1D4ED8" />
        </svg>
      );
    case "globe":
      return (
        <svg viewBox="0 0 24 24" className={styles.pillIcon} fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="12" cy="12" r="9" />
          <ellipse cx="12" cy="12" rx="4" ry="9" />
          <path d="M3.5 9h17M3.5 15h17" />
        </svg>
      );
    case "trophy":
      return (
        <svg viewBox="0 0 24 24" className={styles.pillIcon} fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M8 4h8v6a4 4 0 0 1-8 0V4z" />
          <path d="M8 6H5a2 2 0 0 0 0 4h3M16 6h3a2 2 0 0 1 0 4h-3M12 14v4M8 21h8" />
        </svg>
      );
    case "retro":
      return (
        <svg viewBox="0 0 24 24" className={styles.pillIcon} fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
          <path d="M3 3v5h5M12 7v5l3 2" />
        </svg>
      );
    case "female":
      return (
        <svg viewBox="0 0 24 24" className={styles.pillIcon} fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="12" cy="9" r="5" />
          <path d="M12 14v7M9 18h6" />
        </svg>
      );
    default:
      return null;
  }
}

export default function ShirtMenu() {
  // Estados Mobile
  const [isOpen, setIsOpen] = useState(false);
  const [categoriaAtiva, setCategoriaAtiva] = useState(null);
  const [subcategoriaAtiva, setSubcategoriaAtiva] = useState(null);

  // Estado Desktop Mega Menu
  const [desktopMenuIndex, setDesktopMenuIndex] = useState(null);

  const menuRef = useRef(null);
  const menuButtonRef = useRef(null);
  const backdropRef = useRef(null);
  const wrapperRef = useRef(null);
  const sheenRef = useRef(null);
  const megaMenuRef = useRef(null);
  const hoverTimeoutRef = useRef(null);
  const hasMountedRef = useRef(false);
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const isLojista =
    isAuthenticated && (user?.role === "admin" || user?.role === "lojista");

  const toggleMenu = () => {
    setIsOpen((prev) => !prev);
    setCategoriaAtiva(null);
    setSubcategoriaAtiva(null);
  };

  const fecharMenu = () => {
    setIsOpen(false);
    setCategoriaAtiva(null);
    setSubcategoriaAtiva(null);
    setDesktopMenuIndex(null);
  };

  const handleToggleSubmenu = (index, e) => {
    e.stopPropagation();
    setCategoriaAtiva((prev) => (prev === index ? null : index));
  };

  const handleNavegar = (path) => {
    fecharMenu();
    navigate(path);
  };

  // Handlers Desktop (Hover com delay suave + Clique)
  const handleDesktopEnter = (index, temSub) => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
    setDesktopMenuIndex(temSub ? index : null);
  };

  const handleDesktopLeave = () => {
    hoverTimeoutRef.current = setTimeout(() => {
      setDesktopMenuIndex(null);
    }, 180);
  };

  const handleDesktopClick = (item, index, temSub) => {
    if (!temSub) {
      handleNavegar(item.path || `/catalogo/${item.slug}`);
      return;
    }
    setDesktopMenuIndex((prev) => (prev === index ? null : index));
  };

  // Destrava o scroll e fecha o menu mobile automaticamente ao mudar para Desktop (>= 1024px)
  useEffect(() => {
    const mediaQuery = window.matchMedia("(min-width: 1024px)");
    const handleBreakpointChange = (e) => {
      if (e.matches) {
        setIsOpen(false);
        setCategoriaAtiva(null);
        setSubcategoriaAtiva(null);
      } else {
        setDesktopMenuIndex(null);
      }
    };

    mediaQuery.addEventListener("change", handleBreakpointChange);
    return () => {
      mediaQuery.removeEventListener("change", handleBreakpointChange);
      if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    };
  }, []);

  // Clique fora, tecla Esc e bloqueio de scroll no Mobile
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;

    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        fecharMenu();
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        if (isOpen) {
          fecharMenu();
          menuButtonRef.current?.focus();
        }
        if (desktopMenuIndex !== null) {
          setDesktopMenuIndex(null);
        }
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);

    if (isOpen) {
      document.body.style.overflow = "hidden";
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, desktopMenuIndex]);

  // Animação GSAP do Mega Menu Desktop
  useEffect(() => {
    if (desktopMenuIndex === null || !megaMenuRef.current) return;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        megaMenuRef.current,
        { opacity: 0, y: -10 },
        { opacity: 1, y: 0, duration: 0.24, ease: "power2.out" }
      );
      gsap.fromTo(
        `.${styles.megaColumn}`,
        { opacity: 0, y: 8 },
        { opacity: 1, y: 0, duration: 0.25, stagger: 0.035, ease: "power2.out" }
      );
    }, megaMenuRef);

    return () => ctx.revert();
  }, [desktopMenuIndex]);

  // Animação GSAP do Menu Camisa Mobile
  useEffect(() => {
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const ctx = gsap.context(() => {
      const bars = menuButtonRef.current?.querySelectorAll(`.${styles.bar}`);
      const dur = prefersReducedMotion ? 0 : 0.28;

      if (bars && bars.length === 3) {
        gsap.to(bars[0], {
          y: isOpen ? 7.5 : 0,
          rotation: isOpen ? 45 : 0,
          backgroundColor: isOpen ? "#10b981" : "#f9fafb",
          duration: dur,
          ease: "power2.inOut",
        });
        gsap.to(bars[1], {
          opacity: isOpen ? 0 : 1,
          scaleX: isOpen ? 0.2 : 1,
          duration: dur * 0.7,
          ease: "power2.inOut",
        });
        gsap.to(bars[2], {
          y: isOpen ? -7.5 : 0,
          rotation: isOpen ? -45 : 0,
          backgroundColor: isOpen ? "#10b981" : "#f9fafb",
          duration: dur,
          ease: "power2.inOut",
        });
      }

      if (isOpen) {
        hasMountedRef.current = true;
        const tl = gsap.timeline();

        tl.to(
          backdropRef.current,
          {
            autoAlpha: 1,
            duration: prefersReducedMotion ? 0 : 0.25,
            ease: "power2.out",
          },
          0
        );

        tl.fromTo(
          wrapperRef.current,
          {
            xPercent: -100,
            autoAlpha: 1,
            rotation: prefersReducedMotion ? 0 : -1.8,
            skewX: prefersReducedMotion ? 0 : 1.4,
            transformOrigin: "15% 0%",
          },
          {
            xPercent: 0,
            autoAlpha: 1,
            rotation: 0,
            skewX: 0,
            duration: prefersReducedMotion ? 0 : 0.72,
            ease: prefersReducedMotion ? "none" : "elastic.out(1, 0.62)",
          },
          0
        );

        if (!prefersReducedMotion) {
          tl.fromTo(
            `.${styles.navPill}`,
            { x: -18, opacity: 0 },
            {
              x: 0,
              opacity: 1,
              duration: 0.3,
              stagger: 0.04,
              ease: "power2.out",
              clearProps: "transform,opacity",
            },
            0.12
          );

          tl.to(
            wrapperRef.current,
            {
              x: 2.5,
              rotation: -0.25,
              skewX: 0.22,
              duration: 2.4,
              ease: "sine.inOut",
              repeat: -1,
              yoyo: true,
            },
            0.75
          );

          gsap.fromTo(
            sheenRef.current,
            { xPercent: -120, opacity: 0.14 },
            {
              xPercent: 140,
              opacity: 0.34,
              duration: 3.2,
              ease: "sine.inOut",
              repeat: -1,
              yoyo: true,
            }
          );
        }
      } else {
        const closeDur = !hasMountedRef.current || prefersReducedMotion ? 0 : 0.3;

        gsap.to(wrapperRef.current, {
          xPercent: -102,
          rotation: 0,
          skewX: 0,
          autoAlpha: 0,
          duration: closeDur,
          ease: "power2.in",
        });

        gsap.to(backdropRef.current, {
          autoAlpha: 0,
          duration: closeDur,
          ease: "power2.in",
        });
      }
    }, menuRef);

    return () => ctx.revert();
  }, [isOpen]);

  const activeDesktopCategory =
    desktopMenuIndex !== null ? MENU_ESTRUTURA[desktopMenuIndex] : null;

  return (
    <div className={styles.menuContainer} ref={menuRef}>
      {/* ==================== BOTÃO MOBILE (< 1024px) ==================== */}
      <button
        ref={menuButtonRef}
        type="button"
        className={styles.hamburgerBtn}
        onClick={toggleMenu}
        aria-label={isOpen ? "Fechar menu" : "Abrir menu"}
        aria-expanded={isOpen}
        aria-controls="shirt-menu-panel"
      >
        <span className={styles.bar}></span>
        <span className={styles.bar}></span>
        <span className={styles.bar}></span>
      </button>

      {/* ==================== BARRA HORIZONTAL DESKTOP (>= 1024px) ==================== */}
      <nav
        className={styles.desktopNavWrapper}
        aria-label="Menu principal desktop"
        onMouseLeave={handleDesktopLeave}
      >
        <ul className={styles.desktopNavList}>
          {MENU_ESTRUTURA.map((item, index) => {
            const temSub = item.subcategorias && item.subcategorias.length > 0;
            const isActive = desktopMenuIndex === index;

            if (item.path) {
              return (
                <li key={item.slug}>
                  <Link
                    to={item.path}
                    className={styles.desktopNavItem}
                    onMouseEnter={() => setDesktopMenuIndex(null)}
                    onClick={fecharMenu}
                  >
                    {item.titulo}
                  </Link>
                </li>
              );
            }

            return (
              <li
                key={item.slug}
                onMouseEnter={() => handleDesktopEnter(index, temSub)}
              >
                <button
                  type="button"
                  className={`${styles.desktopNavItem} ${isActive ? styles.desktopNavItemActive : ""}`}
                  onClick={() => handleDesktopClick(item, index, temSub)}
                  aria-expanded={temSub ? isActive : undefined}
                >
                  <span>{item.titulo}</span>
                  {temSub && (
                    <svg
                      viewBox="0 0 20 20"
                      className={`${styles.desktopChevron} ${isActive ? styles.desktopChevronOpen : ""}`}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M5 7.5l5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </button>
              </li>
            );
          })}
          {isLojista && (
            <li>
              <Link
                to="/admin"
                className={styles.desktopNavItem}
                onClick={fecharMenu}
              >
                <FiGrid className={styles.dashboardIcon} aria-hidden="true" />
                <span>Dashboard</span>
              </Link>
            </li>
          )}
        </ul>

        {/* Painel Mega Menu Suspenso (igual referência, adaptado ao Dark Emerald) */}
        {activeDesktopCategory && activeDesktopCategory.subcategorias && (
          <div
            ref={megaMenuRef}
            className={styles.megaMenuPanel}
            onMouseEnter={() => {
              if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
            }}
            onMouseLeave={handleDesktopLeave}
          >
            <div className={styles.megaMenuInner}>
              <div className={styles.megaMenuTopBar}>
                <span className={styles.megaCategoryLabel}>
                  CATÁLOGO / <strong>{activeDesktopCategory.titulo}</strong>
                </span>
                <button
                  type="button"
                  className={styles.megaViewAllBtn}
                  onClick={() => handleNavegar(`/catalogo/${activeDesktopCategory.slug}`)}
                >
                  Ver todas em {activeDesktopCategory.titulo} →
                </button>
              </div>

              <div className={styles.megaColumnsGrid}>
                {activeDesktopCategory.subcategorias.map((sub) => (
                  <div key={sub.slug} className={styles.megaColumn}>
                    <button
                      type="button"
                      className={styles.megaSubHeader}
                      onClick={() =>
                        handleNavegar(`/catalogo/${activeDesktopCategory.slug}/${sub.slug}`)
                      }
                    >
                      {sub.escudo ? (
                        <img src={sub.escudo} alt="" className={styles.megaLeagueIcon} />
                      ) : (
                        <span className={styles.megaLeagueDot} aria-hidden="true">
                          {sub.nome.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                      <span>{sub.nome}</span>
                    </button>

                    {sub.times && sub.times.length > 0 && (
                      <ul className={styles.megaTeamList}>
                        {sub.times.map((time) => (
                          <li key={time.slug}>
                            <button
                              type="button"
                              className={styles.megaTeamBtn}
                              onClick={() =>
                                handleNavegar(
                                  `/catalogo/${activeDesktopCategory.slug}/${sub.slug}/${time.slug}`
                                )
                              }
                            >
                              {time.escudo ? (
                                <img
                                  src={time.escudo}
                                  alt={time.nome}
                                  className={styles.megaTeamIcon}
                                />
                              ) : (
                                <span className={styles.megaTeamFallback}>
                                  {time.nome.slice(0, 2).toUpperCase()}
                                </span>
                              )}
                              <span>{time.nome}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </nav>

      {/* ==================== GAVETA CAMISA MOBILE (< 1024px) ==================== */}
      <div
        ref={backdropRef}
        className={styles.backdrop}
        onClick={fecharMenu}
        aria-hidden="true"
      />

      <aside
        ref={wrapperRef}
        className={styles.menuWrapper}
        id="shirt-menu-panel"
        aria-hidden={!isOpen}
        inert={!isOpen}
      >
        <header className={styles.drawerHeader}>
          <div className={styles.brandGroup}>
            <span className={styles.brandTag}>CATÁLOGO</span>
            <span className={styles.brandTitle}>
              WM<span>_IMPORTS</span>
            </span>
          </div>

          <button
            type="button"
            className={styles.closeCircleBtn}
            onClick={fecharMenu}
            aria-label="Fechar menu"
          >
            ✕
          </button>
        </header>

        <div className={styles.shirtStage}>
          <svg className={styles.clipDefinition} aria-hidden="true" focusable="false">
            <defs>
              <clipPath id="shirt-menu-silhouette" clipPathUnits="objectBoundingBox">
                <path d={SHIRT_PATH_D} />
              </clipPath>
            </defs>
          </svg>

          <svg
            className={styles.neonOutlineSvg}
            viewBox="0 0 1 1"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d={SHIRT_PATH_D}
              fill="none"
              stroke="rgba(16, 185, 129, 0.7)"
              strokeWidth="1.6"
              vectorEffect="non-scaling-stroke"
            />
          </svg>

          <nav className={styles.menuDropdown}>
            <div className={styles.jerseyTextureLayer} aria-hidden="true" />
            <div ref={sheenRef} className={styles.fabricSheen} aria-hidden="true" />
            <div className={styles.jerseyVignette} aria-hidden="true" />

            <div className={styles.navContent}>
              {isLojista && (
                <Link
                  to="/admin"
                  onClick={fecharMenu}
                  className={`${styles.navPill} ${styles.dashboardPill}`}
                >
                  <span className={styles.pillLeft}>
                    <FiGrid className={styles.pillIcon} aria-hidden="true" />
                    <span>Dashboard do lojista</span>
                  </span>
                </Link>
              )}

              {subcategoriaAtiva ? (
                <div className={styles.teamViewContainer}>
                  <button
                    type="button"
                    className={styles.backBtn}
                    onClick={() => setSubcategoriaAtiva(null)}
                  >
                    <span>‹</span> Voltar para categorias
                  </button>

                  <div className={styles.teamHeaderRow}>
                    {subcategoriaAtiva.sub.escudo && (
                      <img
                        src={subcategoriaAtiva.sub.escudo}
                        alt=""
                        className={styles.headerIcon}
                      />
                    )}
                    <span>{subcategoriaAtiva.sub.nome}</span>
                  </div>

                  <div className={styles.teamList}>
                    {subcategoriaAtiva.sub.times.map((time) => (
                      <button
                        key={time.slug}
                        type="button"
                        className={styles.teamItemBtn}
                        onClick={() =>
                          handleNavegar(
                            `/catalogo/${subcategoriaAtiva.catSlug}/${subcategoriaAtiva.sub.slug}/${time.slug}`
                          )
                        }
                      >
                        {time.escudo ? (
                          <img
                            src={time.escudo}
                            alt={time.nome}
                            className={styles.teamIcon}
                          />
                        ) : (
                          <span className={styles.teamIconFallback}>
                            {time.nome.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                        <span>{time.nome}</span>
                        <span className={styles.subArrow}>›</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  {MENU_ESTRUTURA.map((item, index) => {
                    const temSub = item.subcategorias && item.subcategorias.length > 0;
                    const estaAberto = categoriaAtiva === index;

                    if (item.path) {
                      return (
                        <Link
                          key={item.slug}
                          to={item.path}
                          onClick={fecharMenu}
                          className={`${styles.navPill} ${styles.navPillActive}`}
                        >
                          <span className={styles.pillLeft}>
                            <CategoryIcon type={item.icon} />
                            <span>{item.titulo}</span>
                          </span>
                        </Link>
                      );
                    }

                    return (
                      <div key={item.slug} className={styles.menuGroup}>
                        <button
                          type="button"
                          className={`${styles.navPill} ${estaAberto ? styles.navPillExpanded : ""}`}
                          onClick={(e) => {
                            if (temSub) {
                              handleToggleSubmenu(index, e);
                            } else {
                              handleNavegar(`/catalogo/${item.slug}`);
                            }
                          }}
                          aria-expanded={temSub ? estaAberto : undefined}
                        >
                          <span className={styles.pillLeft}>
                            <CategoryIcon type={item.icon} />
                            <span>{item.titulo}</span>
                          </span>

                          {temSub && (
                            <span
                              className={`${styles.arrowIcon} ${estaAberto ? styles.arrowOpen : ""}`}
                            >
                              ›
                            </span>
                          )}
                        </button>

                        {temSub && (
                          <div
                            className={`${styles.submenu} ${estaAberto ? styles.submenuVisible : ""}`}
                          >
                            {item.subcategorias.map((sub) => (
                              <button
                                key={sub.slug}
                                type="button"
                                className={styles.subItemBtn}
                                onClick={() => {
                                  if (sub.times && sub.times.length > 0) {
                                    setSubcategoriaAtiva({
                                      catSlug: item.slug,
                                      sub,
                                    });
                                  } else {
                                    handleNavegar(`/catalogo/${item.slug}/${sub.slug}`);
                                  }
                                }}
                              >
                                <span>{sub.nome}</span>
                                {sub.times && sub.times.length > 0 && (
                                  <span className={styles.subArrow}>›</span>
                                )}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </>
              )}
            </div>

            <footer className={styles.drawerFooter}>
              {isAuthenticated && (
                <Link
                  to="/perfil"
                  onClick={fecharMenu}
                  className={styles.profileQuickLink}
                  aria-label={`Abrir perfil de ${getUserDisplayName(user)}`}
                >
                  <UserAvatar
                    user={user}
                    size="small"
                    className={styles.profileAvatar}
                  />
                  <span className={styles.profileQuickLinkText}>
                    <strong>Meu Perfil</strong>
                    <small>{getUserDisplayName(user)}</small>
                  </span>
                  <span className={styles.profileArrow} aria-hidden="true">›</span>
                </Link>
              )}
              <div className={styles.quickLinksRow}>
                <button type="button" onClick={() => handleNavegar("/carrinho")}>
                  CARRINHO
                </button>
                <span>•</span>
                <button type="button" onClick={() => handleNavegar("/perfil")}>
                  HISTÓRICO
                </button>
              </div>
              <div className={styles.trustBadge}>
                <span>✓ ENTREGA BRASIL</span>
                <span>•</span>
                <span>COMPRA SEGURA</span>
              </div>
            </footer>
          </nav>
        </div>
      </aside>
    </div>
  );
}