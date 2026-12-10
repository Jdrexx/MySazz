"use client";

import { type FormEvent, useEffect, useState } from "react";
import { api } from "../../../components/api";
import styles from "../../resources/directory/directory.module.css";

type Correction = {
  id: number;
  resource: { title: string; sourceUrl: string } | null;
  resource_id: string;
  description: string;
  status: "open" | "reviewed" | "dismissed";
  review_note: string;
};

const queuePath = "/api/admin/resource-corrections";

function ReviewForm({
  correction,
  onReviewed,
}: {
  correction: Correction;
  onReviewed: (updated: Correction) => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const status = fields.get("status") as "reviewed" | "dismissed";
    const note = String(fields.get("note")).trim();
    setPending(true);
    setError("");
    try {
      await api(`${queuePath}/${correction.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status, note }),
      });
      onReviewed({ ...correction, status, review_note: note });
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Could not save the decision.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <form className={styles.editor} onSubmit={submit}>
      <label>
        Decision
        <select name="status" required>
          <option value="reviewed">Reviewed</option>
          <option value="dismissed">Dismissed</option>
        </select>
      </label>
      <label>
        Review note
        <textarea name="note" rows={2} minLength={5} maxLength={500} required />
      </label>
      <button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save decision"}
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

export default function ResourceCorrectionQueue() {
  const [corrections, setCorrections] = useState<Correction[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api(queuePath)
      .then((data) => setCorrections(data.corrections))
      .catch((failure) => setError(failure.message));
  }, []);

  return (
    <main className={`shell infoPage ${styles.directory}`}>
      <a className="backLink" href="/admin">
        ← Admin dashboard
      </a>
      <h1>Resource corrections</h1>
      {error && <p role="alert">{error}</p>}
      {!error && !corrections && <p role="status">Loading corrections…</p>}
      {corrections?.length === 0 && <p>No corrections have been submitted.</p>}
      {corrections?.map((item) => (
        <article key={item.id} className="card infoCard">
          <h2>{item.resource?.title ?? item.resource_id}</h2>
          {item.resource && (
            <p>
              <a href={item.resource.sourceUrl}>Open the official source</a>
            </p>
          )}
          <p>{item.description}</p>
          {item.status === "open" ? (
            <ReviewForm
              correction={item}
              onReviewed={(updated) =>
                setCorrections(
                  (previous) =>
                    previous?.map((row) =>
                      row.id === updated.id ? updated : row,
                    ) ?? null,
                )
              }
            />
          ) : (
            <p role="status">
              <strong>
                {item.status === "reviewed" ? "Reviewed" : "Dismissed"}
              </strong>{" "}
              · {item.review_note}
            </p>
          )}
        </article>
      ))}
    </main>
  );
}
