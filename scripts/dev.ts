// Development boots without credentials. Only setup owns .env and database initialization.
import { collection, options, sample, validateFixture } from "./fixtures";

import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  renameSync,
  existsSync,
  readFileSync,
  statSync,
  watch,
  writeFileSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, normalize, resolve } from "node:path";

const authorPort = 8080;
const publicPort = 4000;

// ---------------------------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------------------------

// localDatabaseURL is the connection string for the compose.yaml service.
//
// The credentials are the ones compose.yaml sets, and they are for a database that exists only on
// this machine. They are not a secret and are not a credential for anything reachable.
export const localDatabaseURL =
  "postgres://verse:verse@localhost:5432/verse?sslmode=disable";

// testDatabaseName is the disposable database the test suite uses.
//
// The suite empties tables, so it may not run against the database the application uses. The compose
// service creates one database and the suite needs another.
const testDatabaseName = "verse_test";

const envPath = ".env";

function commandExists(name: string): boolean {
  return spawnSync("command", ["-v", name], { shell: true }).status === 0;
}

function randomHex(bytes: number): string {
  const buffer = new Uint8Array(bytes);
  crypto.getRandomValues(buffer);
  return Array.from(buffer, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

// randomPassphrase builds a passphrase long enough for the server to accept it.
//
// The server requires at least sixteen characters for the passphrase and thirty-two for the signing
// secret. Both are generated here rather than written down anywhere, so the developer's own
// environment carries values nobody else has seen.
function randomPassphrase(): string {
  const alphabet = "abcdefghijkmnopqrstuvwxyz23456789";
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}

// presentKeys returns the variable names already defined in an env file.
function presentKeys(contents: string): Set<string> {
  const keys = new Set<string>();
  for (const line of contents.split("\n")) {
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/.exec(line);
    const name = match?.[1];
    if (name) {
      keys.add(name);
    }
  }
  return keys;
}

// databaseHostOf names the server a connection string points at, without the credentials.
//
// The connection string carries a password, and a password does not belong in a log. The argument
// may be a bare connection string or a line from an env file.
function databaseHostOf(dsn: string): string {
  const line = /^\s*(?:export\s+)?DATABASE_URL\s*=\s*"?([^"\n]+)"?/m.exec(dsn);
  const value = line?.[1] ?? dsn;
  try {
    return new URL(value).hostname;
  } catch {
    return "";
  }
}

function startDatabase(): void {
  const runner = commandExists("podman")
    ? "podman"
    : commandExists("docker")
      ? "docker"
      : "";
  if (!runner) {
    console.log(
      "neither podman nor docker is on PATH; a local database was not started",
    );
    return;
  }

  console.log(`starting postgres with ${runner} compose`);
  const result = spawnSync(runner, ["compose", "up", "-d"], {
    stdio: "inherit",
  });
  if (result.status !== 0) {
    console.log(
      `\n${runner} compose up did not succeed; start a database yourself if you want one`,
    );
  }
}

// mergeEnv writes the local development environment.
//
// DATABASE_URL is always pointed at the local database. The file may hold a hosted one -- that is
// where it came from -- and carrying it forward would mean local development reads and writes the
// author's real work. The previous host is named when it changes, so the switch is visible rather
// than silent.
//
// The passphrase and the signing secret are generated, so nothing is written down anywhere and
// nothing has to be chosen by hand. An existing value is kept: a passphrase the developer has
// already typed into a running session is not theirs to have changed under them.
export function mergeEnv(): void {
  mergeEnvAt(envPath);
}

// mergeEnvAt writes the local development environment to a given path.
//
// The path is a parameter so that the behaviour can be tested without touching the developer's
// own file. Every setup run writes to the same place in the repository; a test that wrote there
// would be a test that edited the machine it ran on.
export function mergeEnvAt(path: string): void {
  const existing = existsSync(path) ? readFileSync(path, "utf8") : "";
  const keys = presentKeys(existing);

  const previousHost = databaseHostOf(existing);

  const missing: string[] = [];
  const additions: string[] = [];

  if (!keys.has("VERSE_AUTHORIZATION")) {
    missing.push("VERSE_AUTHORIZATION");
    additions.push(`VERSE_AUTHORIZATION=${randomPassphrase()}`);
  }
  if (!keys.has("VERSE_AUTH_SECRET")) {
    missing.push("VERSE_AUTH_SECRET");
    additions.push(`VERSE_AUTH_SECRET=${randomHex(24)}`);
  }
  // Copy Link needs the reader's origin. A blank value is not a developer choice: it is the shape
  // an older .env leaves behind. Replace it in place so a second run does not append another copy.

  // DATABASE_URL is replaced where it is, not appended.
  //
  // Appending it meant every setup run left another copy behind, and the file grew a line each
  // time. The first copy was the hosted database the file was born with, so the file kept a
  // production credential in it and the local one came last -- which works only because Bun takes
  // the last definition, a rule nothing in the file says.
  let lines = existing.split("\n");
  let replaced = false;

  const publicBase = `PUBLIC_BASE_URL=http://localhost:${publicPort}`;
  let publicBaseSeen = false;
  lines = lines.map((line) => {
    if (!/^\s*(?:export\s+)?PUBLIC_BASE_URL\s*=/.test(line)) {
      return line;
    }
    publicBaseSeen = true;
    const value = line
      .slice(line.indexOf("=") + 1)
      .trim()
      .replace(/^['"]|['"]$/g, "");
    return value === "" ? publicBase : line;
  });
  if (!publicBaseSeen) {
    missing.push("PUBLIC_BASE_URL");
    additions.push(publicBase);
  }

  lines = lines.map((line) => {
    if (!/^\s*(?:export\s+)?DATABASE_URL\s*=/.test(line)) {
      return line;
    }
    if (replaced) {
      // A second definition of the same variable is a duplicate. Dropping it leaves one value in
      // the file, and one value cannot disagree with itself.
      return "";
    }
    replaced = true;
    return `DATABASE_URL=${localDatabaseURL}`;
  });

  if (!replaced) {
    additions.unshift(`DATABASE_URL=${localDatabaseURL}`);
  }

  const header =
    existing.trim() === ""
      ? "# Local development environment. Gitignored; never commit it.\n" +
        "#\n" +
        "# Bun loads this file into the environment of `bun run` scripts, which is how\n" +
        "# `bun dev` passes these values to the server.\n"
      : "";

  const body = lines.join("\n").replace(/\n{3,}/g, "\n\n");
  const separator = body === "" || body.endsWith("\n") ? "" : "\n";
  const tail = additions.length > 0 ? header + additions.join("\n") + "\n" : "";

  writeFileSync(path, body + separator + tail);

  // Bun loaded the file into the environment before this function ran, so rewriting it changes what
  // the next run reads and nothing about what this run has. The values are assigned here so the
  // commands started from this one use the database the file now names.
  process.env.DATABASE_URL = localDatabaseURL;
  for (const addition of additions) {
    const equals = addition.indexOf("=");
    process.env[addition.slice(0, equals)] = addition.slice(equals + 1);
  }

  if (previousHost && previousHost !== databaseHostOf(localDatabaseURL)) {
    console.log(
      `${path} now points at the local database instead of ${previousHost}`,
    );
  }
  if (missing.length > 0) {
    console.log(`added ${missing.join(", ")} to ${path}`);
  }
}

// ensureTestDatabase creates the disposable database the test suite uses.
//
// The compose service creates one database and the suite needs another, because the tests empty
// tables and may not do that to the database the application uses.
function ensureTestDatabase(): void {
  if (!commandExists("psql")) {
    console.log("psql is not available, so the test database was not created");
    console.log(
      `create it with: createdb -h localhost -U verse ${testDatabaseName}`,
    );
    return;
  }

  const check = spawnSync(
    "psql",
    [
      localDatabaseURL,
      "-tAc",
      `SELECT 1 FROM pg_database WHERE datname = '${testDatabaseName}'`,
    ],
    { encoding: "utf8" },
  );
  if (check.status !== 0) {
    console.log(
      "could not reach the local database, so the test database was not created",
    );
    return;
  }
  if (check.stdout.trim() === "1") {
    return;
  }

  const create = spawnSync(
    "createdb",
    ["-h", "localhost", "-U", "verse", testDatabaseName],
    {
      encoding: "utf8",
    },
  );
  if (create.status !== 0) {
    console.log(`could not create the test database: ${create.stderr.trim()}`);
    return;
  }
  console.log(`created the ${testDatabaseName} database for the test suite`);
}

// requireLocalDatabase refuses to start against a database that is not on this machine.
//
// The dev servers write: the author server saves work, and the public build publishes it. Pointed at
// a hosted database, that is somebody's real work.
//
// A variable in the environment overrides the check, for the rare case of deliberately developing
// against a hosted database.
function requireLocalDatabase(): void {
  if (process.env.VERSE_DEV_ALLOW_REMOTE === "1") {
    console.log(
      "VERSE_DEV_ALLOW_REMOTE is set, so the database is not checked for locality",
    );
    return;
  }

  const dsn = process.env.DATABASE_URL ?? "";
  if (!dsn) {
    console.error(
      "DATABASE_URL is not set. Run `bun dev:setup` to write a local .env file.",
    );
    process.exit(1);
  }

  let host: string;
  try {
    const url = new URL(dsn);
    if (
      !["postgres:", "postgresql:"].includes(url.protocol) ||
      Array.from(url.searchParams.keys()).some((key) =>
        ["host", "hostaddr", "service", "servicefile"].includes(
          key.toLowerCase(),
        ),
      )
    )
      throw new Error();
    host = url.hostname;
  } catch {
    console.error("DATABASE_URL cannot be parsed");
    process.exit(1);
  }

  if (
    host === "localhost" ||
    host === "[::1]" ||
    /^127(\.\d{1,3}){3}$/.test(host)
  ) {
    return;
  }

  console.error(
    `refusing to start against ${host}: it is not on this machine.`,
  );
  console.error(
    "The dev servers write to the database, so local development must not touch a",
  );
  console.error(
    "hosted one. Run `bun dev:setup` to point at the local database, or set",
  );
  console.error(
    "VERSE_DEV_ALLOW_REMOTE=1 if you mean to develop against a hosted database.",
  );
  process.exit(1);
}

async function setup(): Promise<void> {
  startDatabase();
  mergeEnv();
  ensureTestDatabase();

  console.log("");
  console.log("applying the migrations");
  const migrated = await run(["go", "run", "./cmd/migrate"]);
  if (migrated !== 0) {
    console.error("the migrations did not apply; stopping");
    process.exit(migrated);
  }

  console.log("");
  console.log("filling the library with generated work");
  const seeded = await run(["go", "run", "./cmd/seed", "-reset"]);
  if (seeded !== 0) {
    console.error("the library was not filled; stopping");
    process.exit(seeded);
  }

  console.log("");
  console.log("done. start the application with:");
  console.log("");
  console.log(
    "  bun dev --db     the authoring site and the public site, together",
  );
  console.log("  bun dev:author --db the authoring site alone");
  console.log("  bun dev:public --db the public site alone");
  console.log("");
  console.log(`the work is read from ${databaseHostOf(localDatabaseURL)}`);
  console.log(`the passphrase is in ${envPath} as VERSE_AUTHORIZATION`);
}

// ---------------------------------------------------------------------------------------------
// Process helpers
// ---------------------------------------------------------------------------------------------

// run executes a command, waits for it, and returns its exit status.
//
// The child inherits this process's environment, which is where the .env values live.
const children = new Set<Bun.Subprocess>();
function spawn(command: string[], env = process.env) {
  const child = Bun.spawn(command, {
    env,
    stdout: "inherit",
    stderr: "inherit",
  });
  children.add(child);
  void child.exited.then(() => children.delete(child));
  return child;
}
async function run(command: string[]) {
  return await spawn(command).exited;
}

// resolveRequest maps a request path to a file inside the root, or null when there is none.
//
// The path is normalized before it is joined onto the root, and the result is checked to still be
// inside the root, so a request cannot escape the served directory.
export function resolveRequest(root: string, urlPath: string): string | null {
  const [beforeQuery = ""] = urlPath.split("?");
  const [withoutQuery = ""] = beforeQuery.split("#");

  let decoded: string;
  try {
    decoded = decodeURIComponent(withoutQuery);
  } catch {
    return null;
  }

  const cleaned = normalize(decoded).replace(/^(\.\.(\/|\\|$))+/, "");
  const target = join(root, cleaned);
  if (target !== root && !target.startsWith(root + "/")) {
    return null;
  }

  if (existsSync(target) && statSync(target).isDirectory()) {
    const index = join(target, "index.html");
    return existsSync(index) ? index : null;
  }

  return existsSync(target) ? target : null;
}

async function buildStylesheet(): Promise<number> {
  return await run([
    "bunx",
    "@tailwindcss/cli",
    "-i",
    "./static/css/input.css",
    "-o",
    "./static/css/output.css",
    "--minify",
  ]);
}

// The local server previews directory indexes. Use Wrangler for mounted URL and redirect tests.
async function develop(config: ReturnType<typeof options>) {
  const author = config.mode !== "public",
    reader = config.mode !== "author";
  if (config.db) requireLocalDatabase();
  // Never send real publication requests or migrate a separate hosted database in development.
  for (const key of Object.keys(process.env)) {
    if (
      /^(CLOUDFLARE_|GITHUB_DISPATCH_TOKEN|MIGRATION_DATABASE_URL|PUBLICATION_DATABASE_URL)/.test(
        key,
      ) ||
      (!config.db && key === "DATABASE_URL")
    )
      delete process.env[key];
  }
  process.env.PUBLIC_BASE_URL = `http://localhost:${publicPort}`;
  process.env.VERSE_AUTHOR_BASE_URL = `http://localhost:${authorPort}`;
  mkdirSync(".verse", { recursive: true });
  const dir = mkdtempSync(".verse/dev-");
  const root = resolve(dir, "public"),
    session = join(dir, "session.json");
  const source = resolve(config.source ?? collection);
  let edited = false;
  let backend: Bun.Subprocess | undefined,
    upstream = 0;
  let stopping = false;
  const stop = () => {
    stopping = true;
    for (const child of children) child.kill();
    rmSync(dir, { recursive: true, force: true });
  };
  process.once("exit", stop);
  for (const signal of ["SIGINT", "SIGTERM"] as const)
    process.once(signal, () => process.exit(0));
  const stamp = { author: Date.now(), public: Date.now() };
  const build = async (command: string[]) => {
    if ((await run(command)) !== 0)
      throw new Error(`Failed: ${command.join(" ")}`);
  };
  async function startAuthor() {
    const binary = join(dir, "author");
    await build([
      "go",
      "build",
      "-o",
      binary,
      ...(config.db
        ? ["-ldflags", "-X main.listenHost=127.0.0.1", "./cmd/server"]
        : ["-tags", "versepreview", "./cmd/preview"]),
    ]);
    const reservation = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      fetch: () => new Response(),
    });
    const port = reservation.port!;
    await reservation.stop(true);
    const child = spawn([binary, ...(config.db ? [] : [session])], {
      ...process.env,
      PORT: String(port),
    });
    try {
      for (let i = 0; ; i++) {
        if (child.exitCode !== null || i === 300)
          throw new Error("Author server failed to start");
        try {
          const response = await fetch(`http://127.0.0.1:${port}/`, {
            redirect: "manual",
            signal: AbortSignal.timeout(1000),
          });
          await response.body?.cancel();
          if (response.status < 500) break;
        } catch {}
        await Bun.sleep(50);
      }
    } catch (error) {
      child.kill();
      throw error;
    }
    const old = backend;
    backend = child;
    upstream = port;
    old?.kill();
    void child.exited.then(() => {
      if (!stopping && backend === child) {
        console.error("Author server stopped");
        process.exit(1);
      }
    });
  }
  async function publish(input: string) {
    await build([
      "go",
      "run",
      "./cmd/publish",
      "-out",
      root,
      "-base-url",
      `http://localhost:${publicPort}`,
      ...(config.db ? [] : ["-from", input]),
    ]);
    stamp.public++;
  }
  async function rebuild(changes: string[]) {
    const initial = !changes.length;
    const changedSource = !config.db && changes.includes(source);
    if (changedSource && edited)
      console.warn(
        "Keeping sample edits. Export them and restart to load the changed collection.",
      );
    const reset = !config.db && (initial || (changedSource && !edited));
    const input = reset ? join(dir, "next.json") : session;
    if (reset) {
      const data =
        config.source === collection
          ? sample(config.fixture)
          : readFileSync(source, "utf8");
      validateFixture(data);
      writeFileSync(input, data, { mode: 0o600 });
    }
    const has = (re: RegExp) =>
      initial || changes.some((path) => re.test(path));
    const templates = has(/\.templ$/),
      vocabulary = has(/internal\/prompts\/(words|fragments)\.json$/),
      js = vocabulary || has(/\.ts$/);
    if (templates) await build(["templ", "generate"]);
    if (initial && config.db && author && reader)
      await build(["go", "run", "./cmd/migrate"]);
    const css =
      author &&
      (initial ||
        changes.some(
          (path) =>
            !path.includes("/templ/public") &&
            /\.templ$|static\/css\/.*\.css$/.test(path),
        ));
    const readerOnly =
      /\/(activities|cosmos|cosmos-navigation|cosmos-renderer|galaxy|planet-gpu|universe|stardust|phenomena|home|about|reading|calendar|public|studio|archive|share_studio|draft|discovery|games|status)\.ts$/;
    const authorJS =
      vocabulary ||
      initial ||
      changes.some((path) => path.endsWith(".ts") && !readerOnly.test(path));
    const readerJS =
      has(readerOnly) ||
      vocabulary ||
      has(/\/(share_card|inkling|prompts|activity_tools|celestial)\.ts$/);
    await Promise.all([
      js ? build(["bun", "scripts/build_js.ts"]) : undefined,
      css
        ? buildStylesheet().then((code) => {
            if (code) throw new Error("Stylesheet failed");
          })
        : undefined,
    ]);
    const go = has(/\.(go|templ)$/);
    const authorCode =
      (config.db && (authorJS || css || has(/\/static\//))) ||
      has(/templ\/public_submit\.templ$/) ||
      has(/internal\/(prompts\/exercises\.json|sky\/stars\.csv)$/) ||
      (go &&
        (initial ||
          changes.some(
            (file) =>
              /\.(go|templ)$/.test(file) &&
              !/(internal\/publish\/|templ\/public|cmd\/publish\/)/.test(file),
          )));
    const readerCode =
      go &&
      (initial ||
        changes.some(
          (file) =>
            /\.(go|templ)$/.test(file) &&
            !/(internal\/handlers\/|cmd\/(server|preview)\/)/.test(file),
        ));
    const refresh =
      reader &&
      (reset ||
        readerCode ||
        readerJS ||
        has(/internal\/publish\/assets\//) ||
        changes.includes(session));
    if (reset) {
      if (!initial && refresh) await publish(input);
      // An edit can finish while the candidate fixture is being validated.
      if (!edited) renameSync(input, session);
      else if (reader) queue(session);
    }
    await Promise.all([
      refresh && (!reset || initial) ? publish(session) : undefined,
      author && authorCode ? startAuthor() : undefined,
    ]);
    if (author && (authorCode || authorJS || css || reset || has(/\/static\//)))
      stamp.author++;
  }
  const pending = new Set<string>();
  let running = false;
  async function flush() {
    if (running) return;
    running = true;
    while (pending.size) {
      const changes = [...pending];
      pending.clear();
      try {
        await rebuild(changes);
      } catch (error) {
        console.error(error);
      }
    }
    running = false;
  }
  let timer: ReturnType<typeof setTimeout>;
  function queue(path: string) {
    pending.add(path);
    clearTimeout(timer);
    timer = setTimeout(() => void flush(), 180);
  }
  await rebuild([]);
  for (const folder of ["templ", "internal", "cmd", "web/ts", "static"])
    watch(folder, { recursive: true }, (_, name) => {
      if (
        !name ||
        name.endsWith("_templ.go") ||
        name.endsWith("_test.go") ||
        (!/\.(go|ts|templ|css|svg|png|woff2?)$/.test(name) &&
          !/^prompts\/.*\.json$/.test(name) &&
          name !== "sky/stars.csv")
      )
        return;
      const path = resolve(folder, name);
      if (path !== resolve("static/css/output.css")) queue(path);
    });
  if (!config.db)
    watch(dirname(source), (_, name) => {
      if (name && resolve(dirname(source), name) === source) queue(source);
    });
  function serve(surface: keyof typeof stamp, port: number) {
    Bun.serve({
      hostname: "127.0.0.1",
      port,
      async fetch(request) {
        const url = new URL(request.url),
          path = url.pathname;
        if (!["localhost", "127.0.0.1"].includes(url.hostname))
          return new Response(null, { status: 403 });
        if (path === "/__verse/reload.js")
          return new Response(
            `{
    const revision=${stamp[surface]};
    let dirty=false;
    document.addEventListener('input',event=>{if(event.target.matches('textarea,#draft-title,#byline'))dirty=true});
    setInterval(async()=>{
      if(dirty||document.hidden)return;
      try{
        const r=await fetch('/__verse/revision',{cache:'no-store'});
        if(r.ok && Number(await r.text())!==revision)location.reload();
      }catch{}
    },900)
   }`,
            {
              headers: {
                "Content-Type": "text/javascript",
                "Cache-Control": "no-store",
              },
            },
          );
        if (path === "/__verse/revision")
          return new Response(String(stamp[surface]));
        let response: Response;
        if (surface === "public") {
          const file = resolveRequest(root, path);
          response = new Response(Bun.file(file ?? join(root, "404.html")), {
            status: file ? 200 : 404,
          });
        } else if (!config.db && path.startsWith("/static/")) {
          const file = resolveRequest(resolve("static"), path.slice(7));
          return file
            ? new Response(Bun.file(file))
            : new Response(null, { status: 404 });
        } else {
          url.hostname = "127.0.0.1";
          url.port = String(upstream);
          const editing = request.method === "POST" && path.startsWith("/poem");
          if (editing) edited = true;
          response = await fetch(url, {
            method: request.method,
            headers: request.headers,
            body: request.body,
            redirect: "manual",
          });
          if (reader && editing && response.status < 400) queue(session);
        }
        if (
          response.headers.get("content-type")?.includes("text/html") &&
          !request.headers.has("hx-request")
        ) {
          response.headers.set("Cache-Control", "no-store");
          return new HTMLRewriter()
            .on("body", {
              element(el) {
                el.append('<script src="/__verse/reload.js"></script>', {
                  html: true,
                });
              },
            })
            .transform(response);
        }
        return response;
      },
    });
    console.log(`  ${surface}  http://localhost:${port}`);
  }
  console.log(
    `Verse · ${config.db ? "PostgreSQL" : `session-only samples (${config.source === collection ? config.fixture : source})`}`,
  );
  if (author) serve("author", authorPort);
  if (reader) serve("public", publicPort);
  console.log("Watching for changes. Ctrl+C to stop.");
}
if (import.meta.main) {
  try {
    const config = options(process.argv.slice(2));
    if (config.mode === "setup") await setup();
    else await develop(config);
  } catch (error) {
    console.error(error);
    process.exit(1);
  }
}
