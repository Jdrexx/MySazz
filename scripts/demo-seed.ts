import { demoMembers } from "../src/features/demo/members";

async function post<T>(
  origin: string,
  route: string,
  body: object,
  cookie = "",
) {
  const response = await fetch(`${origin}${route}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Requested-With": "XMLHttpRequest",
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok)
    throw new Error(`Could not seed ${route} (HTTP ${response.status}).`);

  return {
    data: (await response.json()) as T,
    cookie: response.headers.getSetCookie()[0]?.split(";")[0] ?? "",
  };
}

export async function seedDemo(origin: string, password: string) {
  const url = new URL(origin);
  if (
    url.protocol !== "http:" ||
    url.hostname !== "127.0.0.1" ||
    url.origin !== origin
  )
    throw new Error("The demo seeder requires a loopback HTTP server.");

  const sessions = new Map<string, string>();
  for (const { username, email } of Object.values(demoMembers)) {
    const { cookie } = await post(origin, "/api/auth/register", {
      username,
      email,
      password,
      relationship_status: "prefer_not_to_say",
      connection_intents: ["friendship", "peer_support"],
      age_18_plus: true,
      recovery_one_year: true,
      member_confidentiality: true,
      terms_accepted: true,
      privacy_accepted: true,
      not_medical_care: true,
    });
    if (!cookie)
      throw new Error(`Demo registration returned no session for ${username}.`);
    sessions.set(username, cookie);
  }

  const sam = sessions.get(demoMembers.sam.username)!;
  const riley = sessions.get(demoMembers.riley.username)!;
  const request = await post<{ id: number }>(
    origin,
    `/api/connections/${demoMembers.riley.username}/request`,
    {},
    sam,
  );
  await post(
    origin,
    `/api/connections/${request.data.id}/respond`,
    { action: "accept" },
    riley,
  );
  await post(
    origin,
    `/api/messages/${demoMembers.riley.username}`,
    {
      body: "Demo message: Thanks for accepting my connection request, Riley.",
    },
    sam,
  );

  const story = await post<{ post: { id: number } }>(
    origin,
    "/api/posts",
    {
      body: "Demo story: Riley is practicing a new routine, one afternoon walk at a time.",
    },
    riley,
  );
  await post(
    origin,
    `/api/reports/posts/${story.data.post.id}`,
    {
      reason:
        "Practice report for the moderator walkthrough. This story is fictional.",
    },
    sam,
  );
  await post(
    origin,
    "/api/resources/corrections",
    {
      resourceId: "food-assistance",
      description:
        "Demo correction: confirm the guide still links to emergency food assistance.",
    },
    sam,
  );
}
