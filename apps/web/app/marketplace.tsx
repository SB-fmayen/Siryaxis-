"use client";

import { useRef, useState, type FormEvent } from "react";
import {
  categories,
  findProviders,
  municipalities,
  type Category,
  type Municipality,
  type Provider,
} from "./discovery";

const categoryIcons: Record<Category, string> = {
  Todos: "✦",
  Electricidad: "⚡",
  Plomería: "🔧",
  Limpieza: "🧹",
  Carpintería: "🪚",
};
type View = "explore" | "requests" | "provider";
type DemoState = "normal" | "loading" | "error";
type RequestDraft = { provider: Provider; municipality: Municipality };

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
        {categoryIcons[provider.category]}
      </div>
      <div className="provider-body">
        <p className="eyebrow">{provider.category}</p>
        <h3>{provider.name}</h3>
        <p>{provider.description}</p>
        <p className="coverage">Cubre {provider.coverage.join(" · ")}</p>
        <span className="verified">✓ Verificado · demo</span>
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
  const [municipality, setMunicipality] = useState<Municipality>("Amatitlán");
  const [category, setCategory] = useState<Category>("Todos");
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [demoState, setDemoState] = useState<DemoState>("normal");
  const [selected, setSelected] = useState<Provider | null>(null);
  const [drafts, setDrafts] = useState<RequestDraft[]>([]);
  const results = findProviders(municipality, category, query);
  const dialog = useRef<HTMLDialogElement>(null);
  const main = useRef<HTMLElement>(null);

  function navigate(next: View) {
    setView(next);
    main.current?.focus();
  }
  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setQuery(input);
    setDemoState("normal");
  }
  function openProvider(provider: Provider) {
    setSelected(provider);
    dialog.current?.showModal();
  }
  function addDraft() {
    if (!selected) return;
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
          </nav>
          <span className="demo-label">Prototipo</span>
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
                    Municipio
                    <select
                      value={municipality}
                      onChange={(event) =>
                        setMunicipality(event.target.value as Municipality)
                      }
                    >
                      {municipalities.map((place) => (
                        <option key={place}>{place}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    ¿Qué necesitás?
                    <input
                      value={input}
                      onChange={(event) => setInput(event.target.value)}
                      placeholder="Ej. reparar una fuga"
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
              <div className="categories">
                {categories.map((item) => (
                  <button
                    className="category-card"
                    aria-pressed={category === item}
                    key={item}
                    onClick={() => {
                      setCategory(item);
                      setDemoState("normal");
                    }}
                  >
                    <span className="category-icon" aria-hidden="true">
                      {categoryIcons[item]}
                    </span>
                    {item}
                  </button>
                ))}
              </div>
            </section>
            <section
              className="section results"
              aria-labelledby="results-heading"
              aria-busy={demoState === "loading"}
            >
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Directorio de ejemplo</p>
                  <h2 id="results-heading">Profesionales en {municipality}</h2>
                  <p className="muted" aria-live="polite">
                    {demoState === "normal"
                      ? `${results.length} ${results.length === 1 ? "resultado" : "resultados"} · Perfiles ficticios`
                      : demoState === "loading"
                        ? "Buscando servicios…"
                        : "No se pudo cargar el directorio"}
                  </p>
                </div>
                <label className="state-control">
                  Estado de prueba
                  <select
                    value={demoState}
                    onChange={(event) =>
                      setDemoState(event.target.value as DemoState)
                    }
                  >
                    <option value="normal">Normal</option>
                    <option value="loading">Carga</option>
                    <option value="error">Error</option>
                  </select>
                </label>
              </div>
              {demoState === "loading" ? (
                <div className="feedback" role="status">
                  <span className="spinner" aria-hidden="true" /> Buscando
                  profesionales…
                </div>
              ) : demoState === "error" ? (
                <div className="feedback" role="alert">
                  <h3>No pudimos cargar los servicios</h3>
                  <p>Volvé a intentarlo.</p>
                  <button
                    className="primary"
                    onClick={() => setDemoState("normal")}
                  >
                    Reintentar
                  </button>
                </div>
              ) : results.length === 0 ? (
                <div className="feedback">
                  <h3>No encontramos servicios para esta búsqueda</h3>
                  <p>Probá otra categoría o municipio.</p>
                  <button
                    className="primary"
                    onClick={() => {
                      setCategory("Todos");
                      setInput("");
                      setQuery("");
                    }}
                  >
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
            <div className="provider-grid">
              <article className="provider-card status-card">
                <h2>Verificación</h2>
                <span className="status-tag">Pendiente</span>
                <p>
                  La aprobación del perfil se realiza de forma independiente.
                </p>
              </article>
              <article className="provider-card status-card">
                <h2>Membresía</h2>
                <strong className="price">
                  Q50 <small>/ mes</small>
                </strong>
                <span className="status-tag">Inactiva</span>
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
            <p className="eyebrow">Perfil ficticio · {selected.category}</p>
            <h2 id="profile-title">{selected.name}</h2>
            <p>{selected.description}</p>
            <p>
              <strong>Cobertura</strong> {selected.coverage.join(", ")}
            </p>
            <div className="profile-status">
              <span className="verified">✓ Verificación aprobada (demo)</span>
              <span className="verified">Membresía activa (demo)</span>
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
