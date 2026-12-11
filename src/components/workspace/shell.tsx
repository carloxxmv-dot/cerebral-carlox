"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Brain,
  Home,
  Bot,
  Users,
  Video,
  CalendarDays,
  List,
  Grid3X3,
  Image,
  FlaskConical,
  ChartNoAxesCombined,
  PanelsTopLeft,
  FileText,
  ScreenShare,
  Youtube,
  Settings,
  Terminal,
  Globe,
  BriefcaseBusiness,
  Layers,
  Menu,
  X,
  ChevronDown,
  Plus,
} from "lucide-react";
import { DialogHost } from "@/components/bc";
import { AuthProvider, useAuthSession } from "./auth-context";
import {
  updateWorkspace,
  useWorkspace,
  useStorageError,
} from "@/lib/local/store";
const groups = [
  {
    title: "Agentes",
    icon: Bot,
    items: [
      ["/agentes", "General", Bot],
      ["/agentes/equipo", "Equipo", Users],
      ["/agentes/skills-video", "Skills de vídeo", Video],
    ],
  },
  {
    title: "Redes sociales",
    icon: CalendarDays,
    items: [
      ["/redes", "Calendario", CalendarDays],
      ["/redes/publicaciones", "Publicaciones", List],
      ["/redes/feed", "Feed", Grid3X3],
      ["/redes/stories", "Stories Builder", Image],
      ["/redes/studio", "Content Studio", Layers],
      ["/redes/tests", "Test de hooks", FlaskConical],
      ["/redes/analitica", "Analítica", ChartNoAxesCombined],
    ],
  },
] as const;
const standalone = [
  ["/pizarras", "Pizarras", PanelsTopLeft],
  ["/documentos", "Documentos", FileText],
  ["/captura", "Captura", ScreenShare],
  ["/videos/youtube", "YouTube", Youtube],
  ["/portfolio", "Portfolio", BriefcaseBusiness],
] as const;
export default function Shell({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <ShellInner>{children}</ShellInner>
    </AuthProvider>
  );
}

function ShellInner({ children }: { children: ReactNode }) {
  const path = usePathname(),
    w = useWorkspace(),
    error = useStorageError(),
    { user, configured } = useAuthSession();
  const isAuthPage =
    path === "/login" ||
    path.startsWith("/auth") ||
    path.startsWith("/legal");
  const [open, setOpen] = useState(false);
  const [mobile, setMobile] = useState(false);
  const sidebar = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const [collapsed, setCollapsed] = useState<string[]>([]);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", w.darkMode);
  }, [w.darkMode]);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    const query = window.matchMedia("(max-width:1023px)");
    const update = () => setMobile(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    sidebar.current?.toggleAttribute("inert", mobile && !open);
  }, [mobile, open]);
  useEffect(() => {
    if (!mobile || !open) return;
    const previous = document.activeElement as HTMLElement | null;
    const focusable = () =>
      Array.from(
        sidebar.current?.querySelectorAll<HTMLElement>(
          'a,button,[tabindex="0"]',
        ) ?? [],
      );
    focusable()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
      if (e.key === "Tab") {
        const items = focusable();
        if (!items.length) return;
        if (e.shiftKey && document.activeElement === items[0]) {
          e.preventDefault();
          items[items.length - 1].focus();
        } else if (
          !e.shiftKey &&
          document.activeElement === items[items.length - 1]
        ) {
          e.preventDefault();
          items[0].focus();
        }
      }
    };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKey);
      previous?.focus();
    };
  }, [mobile, open]);

  if (isAuthPage) {
    return (
      <>
        <main id="contenido">{children}</main>
        <DialogHost />
      </>
    );
  }

  return (
    <>
      <a className="cc-skip" href="#contenido">
        Saltar al contenido
      </a>
      {open && (
        <button
          className="cc-scrim"
          aria-label="Cerrar menú"
          onClick={() => setOpen(false)}
        />
      )}
      <aside
        ref={sidebar}
        aria-hidden={mobile && !open}
        className={`cc-sidebar dark ${open ? "is-open" : ""}`}
      >
        <Link href="/" className="cc-brand">
          <span className="cc-brain">
            <Brain size={29} strokeWidth={1.4} />
            <i />
            <b />
          </span>
          <span>
            Cerebral
            <br />
            <strong>Carlos</strong>
          </span>
        </Link>
        <nav aria-label="Navegación principal">
          <Link href="/" className={path === "/" ? "active" : ""}>
            <Home size={17} />
            Inicio
          </Link>
          {groups.map((g) => (
            <div key={g.title} className="cc-navgroup">
              <button
                onClick={() =>
                  setCollapsed((v) =>
                    v.includes(g.title)
                      ? v.filter((x) => x !== g.title)
                      : [...v, g.title],
                  )
                }
                aria-expanded={!collapsed.includes(g.title)}
              >
                <g.icon size={17} />
                {g.title}
                <ChevronDown size={14} />
              </button>
              {!collapsed.includes(g.title) &&
                g.items.map(([href, label, Icon]) => (
                  <Link
                    className={`cc-subnav ${path === href ? "active" : ""}`}
                    key={href}
                    href={href}
                  >
                    <Icon size={15} />
                    {label}
                  </Link>
                ))}
            </div>
          ))}
          <div className="cc-nav-divider" />
          {standalone.map(([href, label, Icon]) => (
            <Link
              href={href}
              className={path === href ? "active" : ""}
              key={href}
            >
              <Icon size={17} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="cc-sidebar-bottom">
          <button
            className="cc-mode"
            onClick={() =>
              updateWorkspace((d) => ({ ...d, darkMode: !d.darkMode }))
            }
          >
            {w.darkMode ? <Globe size={17} /> : <Terminal size={17} />}
            <span>{w.darkMode ? "Web mode" : "App mode"}</span>
            <span className="cc-mode-indicator">
              {w.darkMode ? "ON" : "OFF"}
            </span>
          </button>
          <Link href="/ajustes" className="cc-account">
            <span className="cc-avatar">
              {(w.displayName || user?.email || "C").slice(0, 1).toUpperCase()}
            </span>
            <span>
              {w.displayName || "Tu cuenta"}
              <small>{user?.email || "Espacio local"}</small>
            </span>
            <Settings size={17} />
          </Link>
          <span className="cc-joke">Manteca, coño</span>
        </div>
      </aside>
      <div className="cc-main">
        <header className="cc-topbar">
          <button
            ref={toggle}
            className="cc-mobile-toggle"
            aria-label={open ? "Cerrar menú" : "Abrir menú"}
            onClick={() => setOpen(!open)}
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
          <label className="cc-brand-selector">
            <span className="cc-muted">Marca</span>
            <select
              aria-label="Marca activa"
              value={w.selectedBrandId}
              onChange={(e) =>
                updateWorkspace((d) => ({
                  ...d,
                  selectedBrandId: e.target.value,
                }))
              }
            >
              <option value="">
                {w.brands.length ? "Todas las marcas" : "Sin marcas todavía"}
              </option>
              {w.brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
          <Link
            href="/ajustes"
            className="cc-add-brand"
            aria-label="Añadir marca"
          >
            <Plus size={17} />
            <span>Añadir marca</span>
          </Link>
          <span className="cc-local">
            <span />
            {user ? "Conectado" : configured ? "Sin sesión" : "Local"}
          </span>
        </header>
        <main id="contenido" className="cc-content">
          {error && (
            <div role="alert" className="cc-error">
              {error}
            </div>
          )}
          {children}
        </main>
      </div>
      <DialogHost />
    </>
  );
}
