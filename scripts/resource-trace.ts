import { searchCatalog } from "../src/features/resources/catalog";
import type { Resource } from "../src/features/resources/catalog";

type Case = {
  query: string;
  category?: Resource["category"];
  url?: string;
};

const scenarios: readonly Case[] = [
  { query: "SNAP", url: "https://www.usa.gov/food-help" },
  {
    query: "groceries",
    category: "food",
    url: "https://www.usa.gov/food-help",
  },
  {
    query: "short-term housing",
    url: "https://www.usa.gov/emergency-housing-assistance",
  },
  {
    query: "rent",
    category: "housing",
    url: "https://www.usa.gov/emergency-housing-assistance",
  },
  { query: "heating", url: "https://www.usa.gov/help-with-utility-bills" },
  {
    query: "internet bills",
    category: "utilities",
    url: "https://www.usa.gov/help-with-utility-bills",
  },
  { query: "job centers", url: "https://www.usa.gov/job-help" },
  { query: "food", category: "employment" },
  { query: "unlisted program" },
];

let traced = 0;
let empty = 0;
for (const { query, category, url } of scenarios) {
  const resources = searchCatalog({ q: query, category });
  const valid =
    url === undefined
      ? resources.length === 0
      : resources.length === 1 &&
        resources[0].sourceUrl === url &&
        resources[0].sourceName === "USAGov" &&
        /^\d{4}-\d{2}-\d{2}$/.test(resources[0].lastChecked);
  if (!valid) process.exitCode = 1;
  else if (url) traced++;
  else empty++;
  console.log(
    `${valid ? "PASS" : "FAIL"}  ${query}${category ? ` · ${category}` : ""}  →  ${resources.map((resource) => resource.sourceUrl).join(", ") || "no result"}`,
  );
}
console.log(
  `\nSource traceability: ${traced}/7 expected matches. Correct empty responses: ${empty}/2.`,
);
