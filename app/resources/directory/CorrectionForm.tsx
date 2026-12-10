"use client";

import { type FormEvent, useEffect, useState } from "react";
import { api } from "../../../components/api";
import styles from "./directory.module.css";

export default function CorrectionForm({
  resources,
}: {
  resources: { id: string; title: string }[];
}) {
  const [session, setSession] = useState<
    "loading" | "guest" | "member" | "error"
  >("loading");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    api("/api/auth/session")
      .then(({ user }) => setSession(user ? "member" : "guest"))
      .catch((error) => setSession(error.status === 401 ? "guest" : "error"));
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setPending(true);
    setMessage("");
    try {
      await api("/api/resources/corrections", {
        method: "POST",
        body: JSON.stringify({
          resourceId: fields.get("resourceId"),
          description: fields.get("description"),
        }),
      });
      form.reset();
      setMessage("Correction submitted for private review.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not submit the correction.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <section className={`card infoCard ${styles.correction}`}>
      <h2>Suggest a correction</h2>
      {session === "loading" && <p role="status">Checking your session…</p>}
      {session === "guest" && (
        <p>
          <a href="/">Sign in to MySazz</a> to send a correction to a moderator.
        </p>
      )}
      {session === "error" && (
        <p role="alert">
          The correction form is unavailable. Refresh to try again.
        </p>
      )}
      {session === "member" && (
        <form onSubmit={submit} className={styles.editor}>
          <label>
            Guide
            <select name="resourceId" required>
              {resources.map((resource) => (
                <option key={resource.id} value={resource.id}>
                  {resource.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            What should we check?
            <textarea
              name="description"
              minLength={10}
              maxLength={500}
              rows={3}
              required
              aria-describedby="correction-help"
            />
          </label>
          <p id="correction-help">
            Describe the issue with the guide. Keep personal and account details
            out of the report.
          </p>
          <button type="submit" disabled={pending}>
            {pending ? "Sending…" : "Send correction"}
          </button>
          <p role="status">{message}</p>
        </form>
      )}
    </section>
  );
}
