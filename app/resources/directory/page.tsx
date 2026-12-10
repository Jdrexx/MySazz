import {
  catalogQuerySchema,
  resourceCategories,
  searchCatalog,
} from "../../../src/features/resources/catalog";
import CorrectionForm from "./CorrectionForm";
import styles from "./directory.module.css";

export const metadata = { title: "Resource directory | MySazz" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ResourceDirectory({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const parsed = catalogQuerySchema.safeParse({
    q: params.q,
    category: params.category || undefined,
  });
  const filters = parsed.success ? parsed.data : null;
  const resources = filters ? searchCatalog(filters) : [];

  return (
    <main className={`shell infoPage ${styles.directory}`}>
      <a className="backLink" href="/resources">
        ← Support resources
      </a>
      <section className="hero">
        <div>
          <h1>Resource directory</h1>
          <p>
            Find official U.S. guides for food, housing, household bills, and
            work.
          </p>
        </div>
      </section>
      <form
        className={`card ${styles.filters}`}
        action="/resources/directory"
        method="get"
      >
        <label>
          Search guides
          <input
            type="search"
            name="q"
            maxLength={100}
            defaultValue={filters?.q}
          />
        </label>
        <label>
          Category
          <select name="category" defaultValue={filters?.category ?? ""}>
            <option value="">All categories</option>
            {Object.entries(resourceCategories).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button type="submit">Search</button>
      </form>
      {!filters && (
        <p role="alert">
          Choose a directory category and a search of up to 100 characters.
        </p>
      )}
      {filters && resources.length === 0 && (
        <p>
          No guides match these filters. Try another search or{" "}
          <a href="/resources/directory">view all guides</a>.
        </p>
      )}
      <div className={styles.results}>
        {resources.map((resource) => (
          <article className="card infoCard" key={resource.id} id={resource.id}>
            <p className={styles.category}>
              {resourceCategories[resource.category]}
            </p>
            <h2>{resource.title}</h2>
            <p>{resource.description}</p>
            <dl className={styles.provenance}>
              <dt>Source</dt>
              <dd>
                <a href={resource.sourceUrl}>
                  {resource.sourceName} · {resource.title}
                </a>
              </dd>
              <dt>Last checked</dt>
              <dd>
                <time dateTime={resource.lastChecked}>
                  {resource.lastChecked}
                </time>
              </dd>
            </dl>
          </article>
        ))}
      </div>
      {resources.length > 0 && (
        <CorrectionForm
          resources={resources.map(({ id, title }) => ({ id, title }))}
        />
      )}
    </main>
  );
}
