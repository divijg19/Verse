import { readFileSync } from "node:fs";

export const collection = "scripts/collection.json";
export function options(args: string[]) {
  const [mode = "all", flag, value, ...extra] = args;
  if (
    !["all", "public", "author", "setup"].includes(mode) ||
    extra.length ||
    (mode === "setup" && flag) ||
    !(
      flag === undefined ||
      (flag === "--db" && !value) ||
      (flag === "--from" && value && !value.startsWith("-")) ||
      (flag === "--fixture" &&
        ["default", "single", "empty", "large"].includes(value ?? ""))
    )
  ) {
    throw new Error(
      "Usage: bun dev[:author|:public] [--db | --fixture default|single|empty|large | --from path]",
    );
  }
  return {
    mode,
    db: flag === "--db",
    source: flag === "--from" ? value : collection,
    fixture: flag === "--fixture" ? value : "default",
  };
}

export function sample(fixture = "default") {
  const works: string[] = JSON.parse(readFileSync(collection, "utf8"));
  if (
    !Array.isArray(works) ||
    !works.length ||
    works.some((text) => typeof text !== "string" || !text.trim())
  )
    throw new Error("Invalid sample collection");
  const count =
    fixture === "empty"
      ? 0
      : fixture === "single"
        ? 1
        : fixture === "large"
          ? 1024
          : works.length;
  return JSON.stringify({
    format: "verse-export",
    version: 2,
    poems: Array.from({ length: count }, (_, i) => {
      const date = new Date(
        Date.UTC(
          2026,
          11,
          16 - (i < 2 ? 0 : i * (fixture === "large" ? 1 : 24)),
          18,
          0,
          -i,
        ),
      ).toISOString();
      return {
        id: `10000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
        content: works[i % works.length],
        created_at: date,
        published_at: date,
      };
    }),
  });
}

// A private backup must never be accepted by the unauthenticated author preview.
export function validateFixture(data: string) {
  const doc = JSON.parse(data);
  const seen = new Set<string>();
  if (
    doc?.format === "verse-export" &&
    doc.version === 2 &&
    Array.isArray(doc.poems) &&
    doc.poems.every((p: Record<string, unknown>) => {
      if (
        !p ||
        typeof p.id !== "string" ||
        !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(p.id) ||
        seen.has(p.id) ||
        typeof p.content !== "string" ||
        !p.content.trim() ||
        typeof p.published_at !== "string" ||
        !Number.isFinite(Date.parse(p.published_at)) ||
        p.deleted_at ||
        (p.versions != null &&
          (!Array.isArray(p.versions) || p.versions.length))
      )
        return false;
      seen.add(p.id);
      return true;
    })
  )
    return;
  throw new Error("Expected a public Verse export without drafts or history");
}
