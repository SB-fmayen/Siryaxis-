"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { directoryQuery, type DirectoryPage, type Provider } from "./discovery";
import {
  loadAdminCatalog,
  loadCatalog,
  loadSession,
  type Catalog,
  type ServiceCategory,
} from "./local-catalog";

const categoryIcons: Record<string, string> = {
  Todos: "✦",
  Electricidad: "⚡",
  Plomería: "🔧",
  Limpieza: "🧹",
  Carpintería: "🪚",
  Reparación: "🛠",
};
const loginUrl = "http://127.0.0.1:3001/piloto/";
type View = "explore" | "requests" | "provider" | "admin";
type DemoState = "normal" | "loading" | "error";
type RequestDraft = { provider: Provider; municipality: string };

function ProviderCard({
  provider,
  onOpen,
}: {
  provider: Provider;
  onOpen: () => void;
}) {
  return (
    <article className="provider-card">
      <div className={`service-icon ${provider.id}`} aria-hidden="true">
        {categoryIcons[provider.category] ?? "✦"}
      </div>
      <div className="provider-body">
        <p className="eyebrow">{provider.category}</p>
        <h3>{provider.name}</h3>
        <p>{provider.description}</p>
        <p className="coverage">Cubre {provider.coverage.join(" · ")}</p>
        <span className="verified">✓ Verificado · piloto</span>
      </div>
      <button
        type="button"
        className="text-button"
        aria-label={`Ver perfil de ${provider.name}`}
        onClick={onOpen}
      >
        Ver perfil <span aria-hidden="true">→</span>
      </button>
    </article>
  );
}

export default function Marketplace() {
  const [view, setView] = useState<View>("explore");
  const [department, setDepartment] = useState("01");
  const [municipalityCode, setMunicipalityCode] = useState("0135");
  const [category, setCategory] = useState("Todos");
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [catalogState, setCatalogState] = useState<DemoState>("loading");
  const [session, setSession] = useState<"guest" | "client" | "operator">(
    "guest",
  );
  const [sessionUnavailable, setSessionUnavailable] = useState(false);
  const [adminCategories, setAdminCategories] = useState<
    ServiceCategory[] | null
  >(null);
  const [adminError, setAdminError] = useState(false);
  const [revision, setRevision] = useState(0);
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [selected, setSelected] = useState<Provider | null>(null);
  const [drafts, setDrafts] = useState<RequestDraft[]>([]);
  const municipality =
    catalog?.municipalities.find((place) => place.code === municipalityCode)
      ?.name ?? "tu municipio";
  const availableCategories =
    catalog?.categories.filter((item) => item.active) ?? [];
  const dialog = useRef<HTMLDialogElement>(null);
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    let cancelled = false;
    loadCatalog()
      .then((data) => {
        if (cancelled) return;
        setCatalog(data);
        setCatalogState("normal");
      })
      .catch(() => {
        if (!cancelled) {
          setCatalog(null);
          setCatalogState("error");
        }
      });
    loadSession()
      .then((value) => {
        if (!cancelled) {
          setSession(value);
          setSessionUnavailable(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSession("guest");
          setSessionUnavailable(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [revision]);

  function retryCatalog() {
    setCatalogState("loading");
    setRevision((value) => value + 1);
  }

  function navigate(next: View) {
    if (next === "admin") {
      setAdminCategories(null);
      setAdminError(false);
      loadAdminCatalog()
        .then(setAdminCategories)
        .catch(() => setAdminError(true));
    }
    setView(next);
    main.current?.focus();
  }
  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setQuery(input);
    setRefresh((r) => r + 1);
  }
  function openProvider(provider: Provider) {
    setSelected(provider);
    dialog.current?.showModal();
  }
  function addDraft() {
    if (!selected) return;
    if (session === "guest") {
      window.location.href = loginUrl;
      return;
    }
    if (
      !drafts.some(
        (draft) =>
          draft.provider.id === selected.id &&
          draft.municipality === municipality,
      )
    ) {
      setDrafts([...drafts, { provider: selected, municipality }]);
    }
    dialog.current?.close();
    navigate("requests");
  }

  return (
    <div className="shell">
      <header className="site-header">
        <div className="header-inner">
          <button className="brand" onClick={() => navigate("explore")}>
            <span className="brand-mark" aria-hidden="true">
              S
            </span>
            <span>Siryaxis</span>
          </button>
          <nav aria-label="Navegación principal">
            <button
              aria-current={view === "explore" ? "page" : undefined}
              onClick={() => navigate("explore")}
            >
              Explorar
            </button>
            <button
              aria-current={view === "requests" ? "page" : undefined}
              onClick={() => navigate("requests")}
            >
              Mis solicitudes{drafts.length > 0 ? ` (${drafts.length})` : ""}
            </button>
            <button
              aria-current={view === "provider" ? "page" : undefined}
              onClick={() => navigate("provider")}
            >
              Soy proveedor
            </button>
            {session === "operator" && (
              <button
                aria-current={view === "admin" ? "page" : undefined}
                onClick={() => navigate("admin")}
              >
                Administración
              </button>
            )}
          </nav>
          <a className="text-button" href={loginUrl}>
            {session === "guest"
              ? "Ingresar"
              : session === "operator"
                ? "Operador · Sesión"
                : "Mi sesión"}
          </a>
        </div>
      </header>
      <main ref={main} tabIndex={-1} className="page-content" id="contenido">
        {view === "explore" && (
          <>
            <section className="hero">
              <div className="hero-content">
                <p className="hero-kicker">SERVICIOS LOCALES · GUATEMALA</p>
                <h1>
                  Todo lo que necesitás,
                  <br /> <em>cerca de vos.</em>
                </h1>
                <p>
                  Encontrá profesionales que atienden tu municipio y empezá a
                  resolver lo que necesitás en casa.
                </p>
                <form className="search-form" onSubmit={search}>
                  <label>
                    Departamento
                    <select
                      value={department}
                      disabled={!catalog}
                      onChange={(event) => {
                        setDepartment(event.target.value);
                        setMunicipalityCode(
                          catalog?.municipalities.find(
                            (place) =>
                              place.departmentCode === event.target.value,
                          )?.code ?? "",
                        );
                      }}
                    >
                      {catalog?.departments.map((item) => (
                        <option key={item.code} value={item.code}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Municipio
                    <select
                      disabled={!catalog}
                      value={municipalityCode}
                      onChange={(event) =>
                        setMunicipalityCode(event.target.value)
                      }
                    >
                      {catalog?.municipalities
                        .filter((place) => place.departmentCode === department)
                        .map((place) => (
                          <option key={place.code} value={place.code}>
                            {place.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>
                    ¿Qué necesitás?
                    <input
                      maxLength={80}
                      value={input}
                      onChange={(event) => setInput(event.target.value)}
                      placeholder="Servicio o proveedor"
                    />
                  </label>
                  <button className="primary light" type="submit">
                    Buscar
                  </button>
                </form>
              </div>
              <div
                className="hero-image"
                role="img"
                aria-label="Fotografía ilustrativa de un técnico trabajando en una reparación"
              >
                <span>Tu comunidad, tu servicio.</span>
              </div>
            </section>
            <section aria-labelledby="categories-heading" className="section">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Encontrá lo que necesitás</p>
                  <h2 id="categories-heading">Explorar categorías</h2>
                </div>
                <span className="muted">Elegí un servicio</span>
              </div>
              {catalogState === "loading" ? (
                <p role="status">Cargando catálogo…</p>
              ) : catalogState === "error" ? (
                <div className="feedback" role="alert">
                  <p>No se pudo conectar con el catálogo local.</p>
                  <button className="primary" onClick={retryCatalog}>
                    Reintentar conexión
                  </button>
                </div>
              ) : (
                <div className="categories">
                  {[
                    { slug: "Todos", name: "Todos", services: [] },
                    ...availableCategories,
                  ].map((item) => (
                    <button
                      className="category-card"
                      aria-pressed={category === item.slug}
                      key={item.slug}
                      onClick={() => {
                        setCategory(item.slug);
                        setRefresh((r) => r + 1);
                      }}
                    >
                      <span className="category-icon" aria-hidden="true">
                        {categoryIcons[item.name] ?? "✦"}
                      </span>
                      {item.name}
                      {item.services.length > 0 && (
                        <small>
                          {item.services
                            .map((service) => service.name)
                            .join(" · ")}
                        </small>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </section>
            <section
              className="section results"
              aria-labelledby="results-heading"
            >
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Directorio local</p>
                  <h2 id="results-heading">Profesionales en {municipality}</h2>
                </div>
                <Link className="text-button" href="/directorio">
                  Explorar por municipio →
                </Link>
              </div>
              <Directory
                key={JSON.stringify([
                  municipalityCode,
                  category,
                  query,
                  refresh,
                  view,
                ])}
                municipalityCode={municipalityCode}
                category={category}
                query={query}
                catalogState={catalogState}
                openProvider={openProvider}
                clear={() => {
                  setCategory("Todos");
                  setInput("");
                  setQuery("");
                }}
              />
            </section>
          </>
        )}
        {view === "requests" && (
          <section className="section inner-view">
            <p className="eyebrow">Tu actividad</p>
            <h1>Mis solicitudes</h1>
            <p className="muted">
              Borradores de demostración. No se envían a proveedores.
            </p>
            {session === "guest" && (
              <a className="text-button" href={loginUrl}>
                Ingresá para crear borradores
              </a>
            )}
            {drafts.length === 0 ? (
              <div className="feedback">
                <h2>Aún no tenés solicitudes</h2>
                <button className="primary" onClick={() => navigate("explore")}>
                  Explorar servicios
                </button>
              </div>
            ) : (
              <div className="draft-list">
                {drafts.map(({ provider, municipality: place }) => (
                  <article
                    className="provider-card"
                    key={`${provider.id}-${place}`}
                  >
                    <div>
                      <span className="eyebrow">Borrador</span>
                      <h2>{provider.category}</h2>
                      <p>
                        {provider.name} · {place}
                      </p>
                    </div>
                    <button
                      className="text-button"
                      onClick={() =>
                        setDrafts(
                          drafts.filter(
                            (draft) =>
                              draft.provider.id !== provider.id ||
                              draft.municipality !== place,
                          ),
                        )
                      }
                    >
                      Quitar borrador
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
        {view === "provider" && (
          <section className="section inner-view">
            <p className="eyebrow">Modo proveedor · ejemplo</p>
            <h1>Ofrecé tus servicios</h1>
            <p className="muted">
              Prepará tu perfil para atender solicitudes de tu comunidad.
            </p>
            {session === "guest" && (
              <a className="text-button" href={loginUrl}>
                Ingresá para continuar
              </a>
            )}
            {session !== "guest" && (
              <a
                className="primary"
                href="http://127.0.0.1:3001/piloto/provider.html"
              >
                Gestionar mi perfil y portafolio
              </a>
            )}
            <div className="provider-grid">
              <article className="provider-card status-card">
                <h2>Verificación</h2>
                <a
                  className="text-button"
                  href={
                    session === "guest"
                      ? loginUrl
                      : loginUrl + "verification.html"
                  }
                >
                  {session === "guest"
                    ? "Ingresá para ver tu expediente"
                    : "Consultar o enviar mi ficha"}
                </a>
              </article>
              <article className="provider-card status-card">
                <h2>Membresía</h2>
                <strong className="price">
                  Q50 <small>/ mes</small>
                </strong>
                <a
                  className="text-button"
                  href={
                    session === "guest"
                      ? loginUrl
                      : loginUrl + "membership.html"
                  }
                >
                  Consultar membresía de prueba
                </a>
                <p>
                  La membresía activa y la verificación aprobada habilitan el
                  directorio y nuevas ofertas. Los clientes usan Siryaxis
                  gratis.
                </p>
              </article>
            </div>
            <button className="primary" onClick={() => navigate("explore")}>
              Volver al directorio
            </button>
          </section>
        )}
        {view === "admin" && session === "operator" && (
          <section className="section inner-view">
            <h1>Administración del catálogo</h1>
            {adminError ? (
              <div className="feedback" role="alert">
                <p>No se pudo consultar el catálogo administrativo.</p>
                <button className="primary" onClick={() => navigate("admin")}>
                  Reintentar
                </button>
              </div>
            ) : adminCategories === null ? (
              <p role="status">Cargando catálogo…</p>
            ) : (
              <div className="provider-grid">
                {adminCategories.map((item) => (
                  <article className="provider-card status-card" key={item.id}>
                    <h2>{item.name}</h2>
                    <span className="status-tag">
                      {item.active ? "Activa" : "Inactiva"} · Riesgo {item.risk}
                    </span>
                    {item.services.map((service) => (
                      <p key={service.id}>
                        {service.name} ·{" "}
                        {service.active ? "Activo" : "Inactivo"}
                      </p>
                    ))}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
        {sessionUnavailable && (
          <p className="muted" role="status">
            Sesión local no disponible.
          </p>
        )}
      </main>
      <footer>
        <span>Siryaxis · Guatemala</span>
        <span>
          Demostración local con datos sintéticos. Sin pagos ni envíos reales.
        </span>
      </footer>
      <dialog
        ref={dialog}
        aria-labelledby="profile-title"
        className="profile-dialog"
        onClose={() => setSelected(null)}
      >
        {selected && (
          <>
            <button
              className="close"
              aria-label="Cerrar perfil"
              onClick={() => dialog.current?.close()}
            >
              ×
            </button>
            <p className="eyebrow">Perfil de prueba · {selected.category}</p>
            <h2 id="profile-title">{selected.name}</h2>
            <p>{selected.description}</p>
            <p>
              <strong>Cobertura</strong> {selected.coverage.join(", ")}
            </p>
            <div className="profile-status">
              <span className="verified">✓ Verificación aprobada</span>
              <span className="verified">Membresía activa</span>
            </div>
            <h3>Solicitar servicio</h3>
            <p>
              Creá un borrador de ejemplo para {municipality}. No se registra
              dirección ni se contacta al proveedor.
            </p>
            <button className="primary" onClick={addDraft}>
              Crear borrador de prueba
            </button>
          </>
        )}
      </dialog>
    </div>
  );
}
function Directory({
  municipalityCode,
  category,
  query,
  catalogState,
  openProvider,
  clear,
}: {
  municipalityCode: string;
  category: string;
  query: string;
  catalogState: DemoState;
  openProvider: (provider: Provider) => void;
  clear: () => void;
}) {
  const [page, setPage] = useState(1);
  const [revision, retry] = useState(0);
  const url =
    "/local-data/directory?" +
    directoryQuery(municipalityCode, category, query, page);
  const [response, setResponse] = useState<{
    url: string;
    revision: number;
    data: DirectoryPage | null;
  }>();
  useEffect(() => {
    if (catalogState !== "normal") return;
    const controller = new AbortController();
    fetch(url, { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error();
        const data: DirectoryPage = await res.json();
        if (!controller.signal.aborted) setResponse({ url, revision, data });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setResponse({ url, revision, data: null });
      });
    return () => controller.abort();
  }, [url, revision, catalogState]);
  const data =
    response?.url === url && response.revision === revision
      ? response.data
      : undefined;
  const demoState =
    data === undefined ? "loading" : data === null ? "error" : "normal";
  const results = data?.items ?? [];
  return (
    <>
      <p className="muted" aria-live="polite">
        {demoState === "normal"
          ? `${results.length} ${results.length === 1 ? "resultado" : "resultados"} · Página ${page}`
          : demoState === "loading"
            ? "Buscando servicios…"
            : "No se pudo cargar el directorio"}
      </p>
      {catalogState !== "normal" ? (
        <div className="feedback">
          {catalogState === "loading"
            ? "Cargando catálogo territorial…"
            : "Conectá la API local y reintentá."}
        </div>
      ) : demoState === "loading" ? (
        <div className="feedback" role="status">
          <span className="spinner" aria-hidden="true" /> Buscando
          profesionales…
        </div>
      ) : demoState === "error" ? (
        <div className="feedback" role="alert">
          <h3>No pudimos cargar los servicios</h3>
          <p>Volvé a intentarlo.</p>
          <button className="primary" onClick={() => retry((r) => r + 1)}>
            Reintentar
          </button>
        </div>
      ) : results.length === 0 ? (
        <div className="feedback">
          <h3>No encontramos servicios para esta búsqueda</h3>
          <p>Probá otra categoría o municipio.</p>
          <button className="primary" onClick={clear}>
            Limpiar búsqueda
          </button>
        </div>
      ) : (
        <div className="provider-grid">
          {results.map((provider) => (
            <ProviderCard
              key={provider.id}
              provider={provider}
              onOpen={() => openProvider(provider)}
            />
          ))}
        </div>
      )}

      <nav aria-label="Páginas del directorio">
        {page > 1 && (
          <button className="text-button" onClick={() => setPage(page - 1)}>
            ← Anterior
          </button>
        )}
        {data?.more && (
          <button className="text-button" onClick={() => setPage(page + 1)}>
            Siguiente →
          </button>
        )}
      </nav>
    </>
  );
}
