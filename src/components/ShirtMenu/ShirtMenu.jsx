import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { gsap } from "gsap";
import styles from "./ShirtMenu.module.css";

const MENU_ESTRUTURA = [
  {
    titulo: "Brasileiros",
    slug: "brasileiros",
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
      {
        nome: "Libertadores",
        slug: "libertadores",
      },
      {
        nome: "UEFA Champions League",
        slug: "uefa-champions-league",
      },
      {
        nome: "Resto do Mundo",
        slug: "resto-do-mundo",
      },
    ],
  },
  {
    titulo: "Seleções",
    slug: "selecoes",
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
  },
  {
    titulo: "Femininas",
    slug: "femininas",
  },
];

export default function ShirtMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const [categoriaAtiva, setCategoriaAtiva] = useState(null);
  const [subcategoriaAtiva, setSubcategoriaAtiva] = useState(null);
  const menuRef = useRef(null);
  const menuButtonRef = useRef(null);
  const menuPanelRef = useRef(null);
  const windTimelineRef = useRef(null);
  const navigate = useNavigate();

  const toggleMenu = () => {
    setIsOpen((prev) => !prev);
    setCategoriaAtiva(null);
    setSubcategoriaAtiva(null);
  };

  const fecharMenu = () => {
    setIsOpen(false);
    setCategoriaAtiva(null);
    setSubcategoriaAtiva(null);
  };

  const handleToggleSubmenu = (index, e) => {
    e.stopPropagation();
    setCategoriaAtiva((prev) => (prev === index ? null : index));
  };

  const handleNavegar = (path) => {
    fecharMenu();
    navigate(path);
  };

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;

    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        fecharMenu();
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape" && isOpen) {
        fecharMenu();
        menuButtonRef.current?.focus();
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    const button = menuButtonRef.current;
    const panel = menuPanelRef.current;
    if (!button || !panel) return undefined;

    const bars = button.querySelectorAll(`.${styles.bar}`);
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const duration = prefersReducedMotion ? 0 : 0.28;

    windTimelineRef.current?.kill();
    windTimelineRef.current = null;

    gsap.to(bars[0], {
      y: isOpen ? 8 : 0,
      rotation: isOpen ? 45 : 0,
      duration,
      ease: "power2.inOut",
    });
    gsap.to(bars[1], {
      opacity: isOpen ? 0 : 1,
      scaleX: isOpen ? 0.5 : 1,
      duration,
      ease: "power2.inOut",
    });
    gsap.to(bars[2], {
      y: isOpen ? -8 : 0,
      rotation: isOpen ? -45 : 0,
      duration,
      ease: "power2.inOut",
    });

    if (isOpen && !prefersReducedMotion) {
      windTimelineRef.current = gsap
        .timeline({
          repeat: -1,
          repeatDelay: 0,
        })
        .to(panel, {
          "--panel-x": "-0.6px",
          "--panel-y": "-0.3px",
          "--panel-rotation": "0.08deg",
          "--panel-skew": "-0.1deg",
          "--fold-position": "-25%",
          "--fold-opacity": "0.2",
          duration: 0.18,
          ease: "power2.in",
        })
        .to(panel, {
          "--panel-x": "2.2px",
          "--panel-y": "0.4px",
          "--panel-rotation": "-0.22deg",
          "--panel-skew": "0.28deg",
          "--fold-position": "55%",
          "--fold-opacity": "0.72",
          duration: 0.42,
          ease: "sine.out",
        })
        .to(panel, {
          "--panel-x": "-0.7px",
          "--panel-y": "0.2px",
          "--panel-rotation": "0.1deg",
          "--panel-skew": "-0.14deg",
          "--fold-position": "130%",
          "--fold-opacity": "0.28",
          duration: 0.58,
          ease: "sine.inOut",
        })
        .to(panel, {
          "--panel-x": "0px",
          "--panel-y": "0px",
          "--panel-rotation": "0deg",
          "--panel-skew": "0deg",
          "--fold-position": "170%",
          "--fold-opacity": "0",
          duration: 0.75,
          ease: "sine.out",
        });
    } else {
      gsap.to(panel, {
        "--panel-x": "0px",
        "--panel-y": "0px",
        "--panel-rotation": "0deg",
        "--panel-skew": "0deg",
        "--fold-position": "-100%",
        "--fold-opacity": "0",
        duration: prefersReducedMotion ? 0 : 0.25,
        ease: "sine.out",
      });
    }

    return () => {
      gsap.killTweensOf(bars);
      gsap.killTweensOf(panel);
      windTimelineRef.current?.kill();
      windTimelineRef.current = null;
    };
  }, [isOpen]);

  return (
    <div className={styles.menuContainer} ref={menuRef}>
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

      {isOpen && <div className={styles.backdrop} onClick={fecharMenu} />}

      <div
        className={`${styles.menuWrapper} ${isOpen ? styles.active : ""}`}
        id="shirt-menu-panel"
        aria-hidden={!isOpen}
        inert={!isOpen}
      >
        <svg
          className={styles.clipDefinition}
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <clipPath
              id="shirt-menu-silhouette"
              clipPathUnits="objectBoundingBox"
            >
              <path d="M -0.03 0.08 C 0.04 0.05 0.18 -0.02 0.26 -0.05 C 0.42 -0.02 0.61 0.028 0.74 0.06 C 0.82 0.078 0.91 0.098 0.95 0.12 C 1.08 0.205 1.24 0.32 1.34 0.4 C 1.2 0.404 0.91 0.407 0.77 0.41 Q 0.78 0.42 0.78 0.44 L 0.78 0.97 Q 0.78 1.01 0.75 1 L 0.03 1.02 Q -0.005 1.02 0 0.98 C -0.01 0.72 -0.02 0.28 -0.03 0.08 Z" />
            </clipPath>
          </defs>
        </svg>
        <nav className={styles.menuDropdown} ref={menuPanelRef}>
          <div className={styles.navContent}>
            {subcategoriaAtiva ? (
              <div className={styles.teamViewContainer}>
                <button
                  type="button"
                  className={styles.backBtn}
                  onClick={() => setSubcategoriaAtiva(null)}
                >
                  ‹ Voltar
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
                      <img
                        src={time.escudo}
                        alt={time.nome}
                        className={styles.teamIcon}
                      />
                      <span>{time.nome}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                <Link to="/" onClick={fecharMenu} className={styles.homeLink}>
                  INÍCIO
                </Link>

                {MENU_ESTRUTURA.map((item, index) => {
                  const temSub = item.subcategorias && item.subcategorias.length > 0;
                  const estaAberto = categoriaAtiva === index;

                  return (
                    <div key={item.slug} className={styles.menuGroup}>
                      <div className={styles.categoryHeader}>
                        <button
                          type="button"
                          className={styles.mainCategoryBtn}
                          onClick={(e) => {
                            if (temSub) {
                              handleToggleSubmenu(index, e);
                            } else {
                              handleNavegar(`/catalogo/${item.slug}`);
                            }
                          }}
                        >
                          {item.titulo}
                        </button>

                        {temSub && (
                          <button
                            type="button"
                            className={`${styles.arrowBtn} ${estaAberto ? styles.arrowOpen : ""}`}
                            onClick={(e) => handleToggleSubmenu(index, e)}
                            aria-label={`Ver subcategorias de ${item.titulo}`}
                          >
                            ›
                          </button>
                        )}
                      </div>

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
        </nav>
      </div>
    </div>
  );
}