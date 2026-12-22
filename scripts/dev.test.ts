import { options, sample, validateFixture } from "./fixtures";
import { describe, expect, test } from "bun:test";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { localDatabaseURL, mergeEnvAt, resolveRequest } from "./dev";

// The development environment file is the one place a hosted connection string can survive on a
// developer's machine, and the one place a stale copy of one can be mistaken for the live one.
//
// These tests cover the merge that writes it. The behaviour they lock in is that DATABASE_URL is
// replaced where it is rather than appended, and that the credentials a developer has already
// chosen are never replaced for them.

function envPath(): string {
  return join(mkdtempSync(join(tmpdir(), "verse-env-")), ".env");
}

describe("mergeEnvAt", () => {
  test("adds the local reader origin for Copy Link", () => {
    const path = envPath();
    writeFileSync(
      path,
      "VERSE_AUTHORIZATION=kept\nVERSE_AUTH_SECRET=kept-secret\n",
    );

    mergeEnvAt(path);

    const contents = readFileSync(path, "utf8");
    expect(contents).toContain("PUBLIC_BASE_URL=http://localhost:4000");
  });

  test("fills a blank reader origin in place", () => {
    const path = envPath();
    writeFileSync(path, "PUBLIC_BASE_URL=\nVERSE_AUTHORIZATION=kept\n");

    mergeEnvAt(path);

    const contents = readFileSync(path, "utf8");
    expect(contents.split("PUBLIC_BASE_URL=").length - 1).toBe(1);
    expect(contents).toContain("PUBLIC_BASE_URL=http://localhost:4000");
  });

  test("keeps a reader origin the developer already chose", () => {
    const path = envPath();
    writeFileSync(
      path,
      "PUBLIC_BASE_URL=https://mine.example\nVERSE_AUTHORIZATION=kept\nVERSE_AUTH_SECRET=kept-secret\n",
    );

    mergeEnvAt(path);

    const contents = readFileSync(path, "utf8");
    expect(contents).toContain("PUBLIC_BASE_URL=https://mine.example");
    expect(contents.split("PUBLIC_BASE_URL=").length - 1).toBe(1);
  });

  test("replaces the database URL where it is", () => {
    const path = envPath();
    writeFileSync(
      path,
      [
        "# A file born with a hosted database.",
        'DATABASE_URL="postgresql://user:secret@db.example.com:5432/verse?sslmode=require"',
        "VERSE_AUTHORIZATION=kept-passphrase",
        "VERSE_AUTH_SECRET=kept-secret",
        "",
      ].join("\n"),
    );

    mergeEnvAt(path);

    const contents = readFileSync(path, "utf8");
    expect(
      contents.split("\n").filter((line) => /^\s*DATABASE_URL=/.test(line))
        .length,
    ).toBe(1);
    expect(contents).not.toContain("db.example.com");
    expect(contents).toContain(`DATABASE_URL=${localDatabaseURL}`);
  });

  test("collapses duplicate definitions of the variable", () => {
    const path = envPath();
    writeFileSync(
      path,
      [
        'DATABASE_URL="postgresql://user:secret@db.example.com:5432/verse?sslmode=require"',
        "VERSE_AUTHORIZATION=kept-passphrase",
        "VERSE_AUTH_SECRET=kept-secret",
        "DATABASE_URL=postgres://verse:verse@localhost:5432/verse?sslmode=disable",
        "DATABASE_URL=postgres://verse:verse@localhost:5432/verse?sslmode=disable",
        "",
      ].join("\n"),
    );

    mergeEnvAt(path);

    const contents = readFileSync(path, "utf8");
    expect(
      contents.split("\n").filter((line) => /^\s*DATABASE_URL=/.test(line))
        .length,
    ).toBe(1);
    expect(contents).not.toContain("db.example.com");
  });

  test("keeps the credentials the developer chose", () => {
    const path = envPath();
    writeFileSync(
      path,
      "VERSE_AUTHORIZATION=kept-passphrase\nVERSE_AUTH_SECRET=kept-secret\n",
    );

    mergeEnvAt(path);

    const contents = readFileSync(path, "utf8");
    expect(contents).toContain("VERSE_AUTHORIZATION=kept-passphrase");
    expect(contents).toContain("VERSE_AUTH_SECRET=kept-secret");
  });

  test("is idempotent", () => {
    const path = envPath();
    writeFileSync(
      path,
      'DATABASE_URL="postgresql://user:secret@db.example.com:5432/verse?sslmode=require"\n',
    );

    mergeEnvAt(path);
    const first = readFileSync(path, "utf8");

    mergeEnvAt(path);
    const second = readFileSync(path, "utf8");

    expect(second).toBe(first);
  });

  test("creates a file when there is none", () => {
    const path = envPath();
    expect(existsSync(path)).toBe(false);

    mergeEnvAt(path);

    const contents = readFileSync(path, "utf8");
    expect(contents).toContain(`DATABASE_URL=${localDatabaseURL}`);
    expect(contents).toContain("VERSE_AUTHORIZATION=");
    expect(contents).toContain("VERSE_AUTH_SECRET=");
  });
});

describe("resolveRequest", () => {
  function site(): string {
    const root = mkdtempSync(join(tmpdir(), "verse-public-"));
    mkdirSync(join(root, "archive"));
    writeFileSync(join(root, "index.html"), "home");
    writeFileSync(join(root, "archive", "index.html"), "archive");
    writeFileSync(join(root, "feed.xml"), "feed");
    return root;
  }

  test("serves a directory route as its index", () => {
    const root = site();
    expect(resolveRequest(root, "/archive")).toBe(
      join(root, "archive", "index.html"),
    );
    expect(resolveRequest(root, "/archive/")).toBe(
      join(root, "archive", "index.html"),
    );
  });

  test("serves the root and an exact file", () => {
    const root = site();
    expect(resolveRequest(root, "/")).toBe(join(root, "index.html"));
    expect(resolveRequest(root, "/feed.xml")).toBe(join(root, "feed.xml"));
  });

  test("ignores the query and fragment", () => {
    const root = site();
    expect(resolveRequest(root, "/archive/?x=1#top")).toBe(
      join(root, "archive", "index.html"),
    );
  });

  test("returns null for a missing path or malformed escape", () => {
    const root = site();
    expect(resolveRequest(root, "/missing")).toBeNull();
    expect(resolveRequest(root, "/%ZZ")).toBeNull();
  });

  test("cannot escape the served root", () => {
    const parent = mkdtempSync(join(tmpdir(), "verse-parent-"));
    const root = join(parent, "root");
    mkdirSync(root);
    writeFileSync(join(parent, "secret.txt"), "secret");

    expect(resolveRequest(root, "/../secret.txt")).toBeNull();
    expect(resolveRequest(root, "/%2e%2e/secret.txt")).toBeNull();
  });
});

describe("development modes", () => {
  for (const mode of ["all", "public", "author"]) {
    test(`${mode} only uses PostgreSQL when explicitly requested`, () => {
      expect(options([mode]).db).toBe(false);
      expect(options([mode, "--db"]).db).toBe(true);
      expect(options([mode, "--from", "works.json"]).source).toBe("works.json");
    });
  }
  test("rejects conflicting and incomplete options", () => {
    for (const args of [
      ["setup", "--db"],
      ["all", "--fixture", "other"],
      ["public", "--from"],
      ["author", "--db", "--fixture", "empty"],
      ["all", "--from", "file", "--db"],
    ])
      expect(() => options(args)).toThrow();
  });
  for (const [name, count] of Object.entries({
    default: 24,
    empty: 0,
    single: 1,
    large: 1024,
  })) {
    test(`${name} has deterministic dates and distinct identifiers`, () => {
      const text = sample(name);
      expect(text).toBe(sample(name));
      const { poems } = JSON.parse(text);
      expect(poems).toHaveLength(count);
      expect(new Set(poems.map((p: { id: string }) => p.id)).size).toBe(count);
    });
  }
});

test("fixture mode refuses private, incomplete and ambiguous exports", () => {
  const source = sample("single");
  validateFixture(source);
  const {
    poems: [work],
    ...metadata
  } = JSON.parse(source);
  for (const poems of [
    [work, work],
    [{ ...work, versions: [{}] }],
    [{ ...work, published_at: null }],
    [{ ...work, deleted_at: work.created_at }],
    [{ ...work, content: "" }],
  ])
    expect(() =>
      validateFixture(JSON.stringify({ ...metadata, poems })),
    ).toThrow();
});
