import Link from "next/link";
import { locations, pathFor, titleFor } from "./data";
export const metadata = {
  title: "Directorio de servicios por municipio | Siryaxis",
};
export default async function Index() {
  const entries = await locations();
  return (
    <main className="page-content inner-view">
      <Link className="text-button" href="/">
        ← Buscar servicios
      </Link>
      <h1>Servicios por municipio</h1>
      {entries.length === 0 && (
        <p>
          Todavía no hay proveedores disponibles en el directorio de prueba.
        </p>
      )}
      <ul className="provider-grid">
        {entries.map((item) => (
          <li className="provider-card" key={pathFor(item)}>
            <a className="eyebrow" href={pathFor(item)}>
              {titleFor(item)}
            </a>
          </li>
        ))}
      </ul>
    </main>
  );
}
