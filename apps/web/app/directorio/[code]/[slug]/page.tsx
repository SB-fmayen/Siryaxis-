import Link from "next/link";
import { notFound } from "next/navigation";
import { directory, locations, origin, pathFor, titleFor } from "../../data";
type Props = {
  params: Promise<{ code: string; slug: string }>;
  searchParams: Promise<{ page?: string }>;
};
async function resolvePlace(props: Props) {
  const { code, slug } = await props.params;
  const { page = "1" } = await props.searchParams;
  if (typeof page !== "string" || !/^[1-9][0-9]{0,4}$/.test(page)) notFound();
  const item = (await locations()).find(
    (place) => place.code === code && place.slug === slug,
  );
  if (!item) notFound();
  return { item, page: Number(page) };
}
function href(path: string, page: number) {
  return page === 1 ? path : path + "?page=" + page;
}
export async function generateMetadata(props: Props) {
  const { item, page } = await resolvePlace(props);
  return {
    title: titleFor(item) + " | Siryaxis",
    description:
      "Consultá servicios y tarifas en el directorio de prueba de " +
      item.municipality +
      ".",
    alternates: { canonical: origin + href(pathFor(item), page) },
  };
}
export default async function LocalDirectory(props: Props) {
  const { item, page } = await resolvePlace(props);
  const { items, more } = await directory(item.code, item.slug, page);
  if (!items.length) notFound();
  return (
    <main className="page-content inner-view">
      <Link className="text-button" href="/directorio">
        ← Todos los municipios con cobertura
      </Link>
      <h1>{titleFor(item)}</h1>
      <p className="muted">Tarifas orientativas del piloto · Página {page}</p>
      <div className="provider-grid">
        {items.map((p) => (
          <article className="provider-card" key={p.id}>
            <div>
              <h2>{p.name}</h2>
              <p>{p.description}</p>
              <p className="coverage">Cubre {p.coverage.join(" · ")}</p>
            </div>
          </article>
        ))}
      </div>
      <nav aria-label="Páginas">
        {page > 1 && (
          <a className="text-button" href={href(pathFor(item), page - 1)}>
            ← Anterior
          </a>
        )}
        {more && (
          <a className="text-button" href={href(pathFor(item), page + 1)}>
            Siguiente →
          </a>
        )}
      </nav>
    </main>
  );
}
