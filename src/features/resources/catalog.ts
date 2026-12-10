import { z } from "zod";

export const resourceCategories = {
  food: "Food",
  housing: "Housing",
  utilities: "Utilities",
  employment: "Employment",
} as const;

const categorySchema = z.enum(["food", "housing", "utilities", "employment"]);

export const catalogQuerySchema = z.object({
  q: z.string().trim().max(100).default(""),
  category: categorySchema.optional(),
});

export type Resource = {
  id: string;
  title: string;
  description: string;
  category: z.infer<typeof categorySchema>;
  sourceName: "USAGov";
  sourceUrl: string;
  lastChecked: string;
  keywords: readonly string[];
};

const catalog: readonly Resource[] = [
  {
    id: "food-assistance",
    title: "Food assistance",
    description:
      "Find the government’s guides to SNAP, WIC, and emergency food programs.",
    category: "food",
    sourceName: "USAGov",
    sourceUrl: "https://www.usa.gov/food-help",
    lastChecked: "2026-12-09",
    keywords: ["food bank", "groceries", "meals", "snap", "wic"],
  },
  {
    id: "emergency-housing",
    title: "Emergency housing and rent assistance",
    description:
      "Find official starting points for short-term housing and help paying rent.",
    category: "housing",
    sourceName: "USAGov",
    sourceUrl: "https://www.usa.gov/emergency-housing-assistance",
    lastChecked: "2026-12-09",
    keywords: ["rent", "shelter", "housing", "homelessness"],
  },
  {
    id: "utility-bills",
    title: "Help with utility bills",
    description:
      "Find information about programs for energy, phone, and internet bills.",
    category: "utilities",
    sourceName: "USAGov",
    sourceUrl: "https://www.usa.gov/help-with-utility-bills",
    lastChecked: "2026-12-09",
    keywords: ["heating", "electricity", "phone", "internet", "energy"],
  },
  {
    id: "job-search",
    title: "Government job search resources",
    description:
      "Find job boards, American Job Centers, and federal job search resources.",
    category: "employment",
    sourceName: "USAGov",
    sourceUrl: "https://www.usa.gov/job-help",
    lastChecked: "2026-12-09",
    keywords: ["work", "jobs", "employment", "career"],
  },
];

export function findResource(id: string) {
  return catalog.find((resource) => resource.id === id);
}

export function searchCatalog({
  q,
  category,
}: z.infer<typeof catalogQuerySchema>) {
  const terms = q.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return catalog.filter((resource) => {
    if (category && resource.category !== category) return false;
    const searchable = [
      resource.title,
      resource.description,
      resource.category,
      ...resource.keywords,
    ]
      .join(" ")
      .toLowerCase();
    return terms.every((term) => searchable.includes(term));
  });
}
