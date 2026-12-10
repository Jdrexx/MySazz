import { notFound } from "next/navigation";
import { demoMembers } from "../../src/features/demo/members";

export const metadata = { title: "Local walkthrough | MySazz" };

export default function LocalDemo() {
  if (
    process.env.MYSAZZ_LOCAL_DEMO !== "1" ||
    process.env.BIND_HOST !== "127.0.0.1"
  )
    notFound();

  return (
    <main className="shell infoPage">
      <a className="backLink" href="/">
        ← MySazz home
      </a>
      <section className="hero">
        <div>
          <h1>MySazz local walkthrough</h1>
          <p>
            Use the fictional accounts below and the session password printed by
            the demo command. Restart the demo to reset its data.
          </p>
        </div>
      </section>
      <section className="card infoCard">
        <h2>Fictional accounts</h2>
        <dl>
          {Object.values(demoMembers).map(({ role, email }) => (
            <div key={email}>
              <dt>{role}</dt>
              <dd>
                <code>{email}</code>
              </dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="card infoCard">
        <h2>Try the privacy and moderation flows</h2>
        <ol>
          <li>
            <a href="/">Open MySazz</a> and switch to registration. Review the
            member attestations, or sign in as <strong>sam@example.test</strong>{" "}
            and export the account data to see the recorded consent versions.
          </li>
          <li>
            As Sam, open the community’s connections and chat area. Riley is
            already connected and has one demo message.
          </li>
          <li>
            Find Riley’s sample story in the feed and try reporting it. One
            practice report is already in the queue.
          </li>
          <li>
            Sign out and sign in as <strong>moderator@example.test</strong>.
            Open <a href="/admin">Admin Dashboard</a> and use the Reports tab to
            review a practice report.
          </li>
          <li>
            Sign in as <strong>taylor@example.test</strong> and use the account
            controls to delete that fictional account with the session password.
          </li>
          <li>
            Open the <a href="/resources/directory">resource directory</a>,
            search for a guide, and follow its source link. A moderator can open{" "}
            <a href="/admin/resource-corrections">Resource corrections</a> to
            review the example submission.
          </li>
        </ol>
      </section>
    </main>
  );
}
