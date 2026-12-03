// The author's Share actions.
//
// The picker knows only whether each kind of link has been issued. The first Copy action issues
// the link; later clicks open a manager. Rows and suggestion pages are read only when needed.

import { copyText, savePNG, type ShareWork } from "./share_card";
import { lockBodyScroll, unlockBodyScroll } from "./scroll_lock";

/** States are decided by the server; the browser never infers them from an empty URL. */
type LinkState =
  "active" | "unrecoverable" | "expired" | "revoked" | "unpublished";

const endedStates: LinkState[] = ["expired", "revoked"];

function isEnded(state: LinkState): boolean {
  return endedStates.includes(state);
}

function stateLabel(state: LinkState): string {
  switch (state) {
    case "unrecoverable":
      return "Active · URL not recoverable";
    case "expired":
      return "Expired";
    case "revoked":
      return "Revoked";
    case "unpublished":
      return "Unpublished";
    default:
      return "Active";
  }
}

/** The controls a row may offer. Absent means the action cannot succeed, so it is not rendered. */
function rowControls(
  state: LinkState,
  kind: "private" | "public",
  published = true,
): { copy: boolean; fresh: boolean; rotate: boolean; revoke: boolean } {
  const ended = isEnded(state);
  return {
    copy: published && state === "active",
    fresh: kind === "private" && !ended,
    // A revoked public row needs Rotate: it is the only repair path after the primary action 409s.
    rotate: kind === "public" && published && state !== "unpublished",
    revoke: !ended,
  };
}

/** One private link as the endpoint describes it. */
interface PrivateLinkView {
  id: string;
  poemID: string;
  createdAt: string;
  expiresAt: string;
  proposalCount: number;
  state: LinkState;
  copyable: boolean;
  /** Present only when the server can supply a working capability URL. */
  url: string;
}

interface PublicLinkView {
  id: string;
  poemID: string;
  createdAt: string;
  submissionCount: number | null;
  state: LinkState;
  copyable: boolean;
  /** Present only when the server can supply a working capability URL. */
  url: string;
}

type LinkKind = "private" | "public";

/** One read-only public suggestion. */
interface PublicSubmission {
  id: string;
  linkID: string;
  guestName: string;
  content: string;
  createdAt: string;
}

/** The work the endpoint returns. Suggestions are read only when the overlay opens. */
interface ShareWorkResponse {
  title: string;
  body: string;
  address: string;
  published: string;
  isPublished: boolean;
  publicAddressConfigured: boolean;
  links: PrivateLinkView[] | null;
  publicLinks: PublicLinkView[] | null;
}

/** The overlay's own payload, including an explicit flag so a failed read is never called empty. */
interface ShareSubmissionsResponse {
  submissions: PublicSubmission[];
  total: number;
  unavailable: boolean;
  nextBefore: string;
}

interface Manager {
  dialog: HTMLDialogElement;
  opener: HTMLButtonElement;
  kind: LinkKind;
  workID: string;
  reads: AbortController;
  pages: string[];
  nextBefore: string;
  suggestionsLoading: boolean;
}

let activeManager: Manager | null = null;
// Writes can finish after a dialog closes. Keep them single-flight across close/reopen or a swap.
const pending = new Set<string>();
const wiredPickers = new WeakSet<HTMLSelectElement>();

function mutationKey(kind: LinkKind, id: string): string {
  return `${kind}:${id}`;
}

/** Finds the picker in the current document. */
function picker(): HTMLSelectElement | null {
  return document.querySelector<HTMLSelectElement>("#share-work-picker");
}

/** Finds the status line in the current document. */
function statusLine(): HTMLElement | null {
  return document.querySelector<HTMLElement>(".verse-share-status");
}

/** Reports an outcome in the page's own status line. */
function report(message: string): void {
  const status = statusLine();
  if (status) {
    status.textContent = message;
  }
}

/** Reads the CSRF token embedded by the Share template. */
function csrf(): string {
  const field = document.querySelector<HTMLInputElement>(
    '.verse-share-panel input[name="csrf"]',
  );
  return field?.value ?? "";
}

/** Reads the selected work from the endpoint. */
async function selectedWork(
  id: string,
  view: LinkKind | "copy",
  signal?: AbortSignal,
): Promise<ShareWorkResponse | null> {
  try {
    const response = await fetch(
      `/share/work/${encodeURIComponent(id)}?view=${view}`,
      {
        headers: { accept: "application/json" },
        signal,
      },
    );
    if (!response.ok) {
      return null;
    }
    return (await response.json()) as ShareWorkResponse;
  } catch {
    return null;
  }
}

/** Reads one work's suggestions only when the overlay is opened. */
async function fetchSubmissions(
  id: string,
  before: string,
  signal: AbortSignal,
): Promise<ShareSubmissionsResponse | null> {
  try {
    const path = `/share/work/${encodeURIComponent(id)}/submissions`;
    const query = before ? `?before=${encodeURIComponent(before)}` : "";
    const response = await fetch(path + query, {
      headers: { accept: "application/json" },
      signal,
    });
    if (!response.ok) {
      return null;
    }
    return (await response.json()) as ShareSubmissionsResponse;
  } catch {
    return null;
  }
}

type LinkMutation = { ok: true; url: string } | { ok: false; status: number };

/** Only a matching JSON receipt confirms a write. A redirect to login is not a write. */
async function postForm(
  path: string,
  fields: Record<string, string>,
  revoking = false,
): Promise<LinkMutation> {
  const body = new URLSearchParams();
  body.set("csrf", csrf());
  for (const [key, value] of Object.entries(fields)) {
    body.set(key, value);
  }
  try {
    const response = await fetch(path, {
      method: "POST",
      body,
      redirect: "manual",
      headers: { accept: "application/json" },
    });
    if (response.type === "opaqueredirect") return { ok: false, status: 401 };
    if (!response.ok) return { ok: false, status: response.status };
    if (
      response.headers.get("content-type")?.split(";")[0] === "application/json"
    ) {
      const receipt = (await response.json()) as {
        revoked?: unknown;
        id?: unknown;
        url?: unknown;
      } | null;
      if (revoking && receipt?.revoked === true) return { ok: true, url: "" };
      if (
        !revoking &&
        typeof receipt?.id === "string" &&
        receipt.id &&
        typeof receipt.url === "string" &&
        receipt.url
      ) {
        return { ok: true, url: receipt.url };
      }
    }
  } catch {
    // A lost or unreadable response does not confirm what happened.
  }
  return { ok: false, status: 0 };
}

// Copy URLs come from the Share payload, not from a page-session cache. The server derives each
// active link's URL from a stored seed, so a row minted in an earlier session still has a working
// Copy button after reload. A row whose token cannot be recovered simply has no URL and no Copy.

/** Builds only the controls this row may use, with Revoke rightmost when it is present. */
function linkButtons(
  id: string,
  copyAttr: string,
  revokeAttr: string,
  controls: { copy: boolean; fresh: boolean; rotate: boolean; revoke: boolean },
  url: string,
  newAttr: string | null = null,
  rotateAttr: string | null = null,
): HTMLElement {
  const group = document.createElement("div");
  group.className = "verse-share-link-buttons";

  if (controls.copy && url) {
    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "verse-share-link-copy";
    copy.textContent = "Copy";
    copy.setAttribute(copyAttr, id);
    copy.setAttribute("data-copy-url", url);
    group.appendChild(copy);
  }

  if (controls.fresh && newAttr) {
    const fresh = document.createElement("button");
    fresh.type = "button";
    fresh.className = "verse-share-link-copy";
    fresh.textContent = "New";
    fresh.setAttribute(newAttr, id);
    group.appendChild(fresh);
  }
  if (controls.rotate && rotateAttr) {
    const rotate = document.createElement("button");
    rotate.type = "button";
    rotate.className = "verse-share-link-copy";
    rotate.textContent = "Rotate";
    rotate.setAttribute(rotateAttr, id);
    group.appendChild(rotate);
  }

  if (controls.revoke) {
    const revoke = document.createElement("button");
    revoke.type = "button";
    revoke.className = "verse-share-link-revoke";
    revoke.textContent = "Revoke";
    revoke.setAttribute(revokeAttr, id);
    group.appendChild(revoke);
  }
  return group;
}

/** Formats a stored instant in the browser's local time, for link dates only. */
function formatTime(raw: string): string {
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) {
    return "unknown";
  }
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/**
 * Mirrors History's `Jan 2, 2006 15:04 UTC`: a fixed English month, unpadded day, zero-padded
 * 24-hour time and an explicit UTC suffix. Suggestion metadata must read the same in both author
 * surfaces; link dates above stay in the browser's local time.
 */
function formatUTC(raw: string): string {
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) {
    return "unknown";
  }
  const month = "JanFebMarAprMayJunJulAugSepOctNovDec".slice(
    date.getUTCMonth() * 3,
    date.getUTCMonth() * 3 + 3,
  );
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${month} ${date.getUTCDate()}, ${date.getUTCFullYear()} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())} UTC`;
}

function isCurrent(manager: Manager): boolean {
  return (
    activeManager === manager &&
    manager.dialog.open &&
    manager.dialog.isConnected &&
    picker()?.value === manager.workID
  );
}

function finishManager(manager: Manager): void {
  if (activeManager !== manager) return;
  activeManager = null;
  manager.reads.abort();
  unlockBodyScroll();
  if (manager.opener.isConnected && !manager.opener.disabled) {
    manager.opener.focus();
  }
}

function closeManager(manager: Manager): void {
  manager.dialog.close();
  finishManager(manager);
}

/** Draws one bubble per submission. Bubbles are read-only text, never parsed HTML. */
function renderSuggestions(
  manager: Manager,
  data: ShareSubmissionsResponse,
): void {
  const list = manager.dialog.querySelector<HTMLElement>(
    "[data-suggestions-list]",
  );
  const status = manager.dialog.querySelector<HTMLElement>(
    "[data-suggestions-status]",
  );
  if (!list || !status) {
    return;
  }
  const { submissions, total, unavailable } = data;
  list.replaceChildren();
  list.scrollTop = 0;
  if (submissions.length === 0) {
    const empty = document.createElement("p");
    empty.className = "verse-suggestions-empty";
    empty.textContent = "No suggestions for this work yet.";
    list.appendChild(empty);
    status.textContent = "";
    return;
  }
  for (const submission of submissions) {
    const bubble = document.createElement("article");
    bubble.className = "verse-suggestion-bubble";
    const meta = document.createElement("p");
    meta.className = "verse-suggestion-meta";
    meta.textContent = `${submission.guestName || "Anonymous"} · ${formatUTC(submission.createdAt)}`;
    const text = document.createElement("pre");
    text.className = "verse-suggestion-text";
    text.textContent = submission.content;
    bubble.append(meta, text);
    list.appendChild(bubble);
  }
  // A count-only failure leaves the list usable but makes its bound unknowable. Say so rather than
  // letting the newest slice look like the whole record.
  if (unavailable) {
    status.textContent =
      "Suggestions are temporarily unavailable; showing what could be read.";
  } else if (total > submissions.length) {
    status.textContent = `${total} suggestions · Page ${manager.pages.length + 1}`;
  } else {
    status.textContent = "";
  }
}

function syncSuggestionButtons(manager: Manager): void {
  const { dialog, pages, nextBefore, suggestionsLoading } = manager;
  const newer = dialog.querySelector<HTMLButtonElement>(
    "[data-suggestions-newer]",
  );
  const older = dialog.querySelector<HTMLButtonElement>(
    "[data-suggestions-older]",
  );
  if (newer) newer.disabled = suggestionsLoading || pages.length === 0;
  if (older) older.disabled = suggestionsLoading || !nextBefore;
}

async function loadSuggestions(
  manager: Manager,
  pages: string[],
  pagingButton?: HTMLButtonElement,
): Promise<void> {
  if (manager.suggestionsLoading) return;
  manager.suggestionsLoading = true;
  syncSuggestionButtons(manager);
  const status = manager.dialog.querySelector("[data-suggestions-status]");
  if (status) status.textContent = "Loading suggestions…";
  const data = await fetchSubmissions(
    manager.workID,
    pages[pages.length - 1] ?? "",
    manager.reads.signal,
  );
  if (!isCurrent(manager)) return;
  manager.suggestionsLoading = false;
  if (!data || (data.unavailable && data.submissions.length === 0)) {
    if (status) status.textContent = "Suggestions are temporarily unavailable.";
  } else {
    manager.pages = pages;
    manager.nextBefore = data.nextBefore;
    renderSuggestions(manager, data);
  }
  syncSuggestionButtons(manager);
  // Disabling the active paging button can drop focus to the body. Leave focus alone if the
  // author moved elsewhere while the page loaded.
  if (
    pagingButton &&
    (document.activeElement === document.body ||
      document.activeElement === pagingButton ||
      document.activeElement === manager.dialog)
  ) {
    manager.dialog
      .querySelector<HTMLElement>("[data-suggestions-list]")
      ?.focus();
  }
}

/** Draws the selected work's private links. Elements are built, never parsed from HTML. */
function renderLinks(list: HTMLElement, links: PrivateLinkView[]): void {
  // Stable sort preserves the service's newest-first order inside each group.
  const ordered = [...links].sort(
    (a, b) => Number(isEnded(a.state)) - Number(isEnded(b.state)),
  );
  for (const link of ordered) {
    const row = document.createElement("div");
    row.className = isEnded(link.state)
      ? "verse-share-link-row verse-share-link-row-ended"
      : "verse-share-link-row";

    const details = document.createElement("div");
    const summary = document.createElement("p");
    const count =
      link.proposalCount > 0
        ? ` · ${link.proposalCount} submission branch${link.proposalCount === 1 ? "" : "es"}`
        : "";
    summary.textContent = `Private · ${stateLabel(link.state)}${count}`;
    const times = document.createElement("small");
    const boundary = isEnded(link.state) ? "closed" : "closes";
    times.textContent = `Created ${formatTime(link.createdAt)} · ${boundary} ${formatTime(link.expiresAt)}`;
    details.append(summary, times);

    row.append(
      details,
      linkButtons(
        link.id,
        "data-copy",
        "data-revoke",
        rowControls(link.state, "private"),
        link.url ?? "",
        "data-new",
      ),
    );
    list.appendChild(row);
  }
}

/** Draws the author's public submission links. */
function renderPublicLinks(
  list: HTMLElement,
  links: PublicLinkView[],
  published: boolean,
): void {
  for (const link of links) {
    const row = document.createElement("div");
    row.className = isEnded(link.state)
      ? "verse-share-link-row verse-share-link-row-ended"
      : "verse-share-link-row";
    const details = document.createElement("div");
    const summary = document.createElement("p");
    const count =
      link.submissionCount === null
        ? " · Submission count unavailable"
        : link.submissionCount > 0
          ? ` · ${link.submissionCount} submission${link.submissionCount === 1 ? "" : "s"}`
          : "";
    summary.textContent = `Public · ${stateLabel(link.state)}${count}`;
    const times = document.createElement("small");
    times.textContent = `Created ${formatTime(link.createdAt)}`;
    details.append(summary, times);
    row.append(
      details,
      linkButtons(
        link.id,
        "data-public-copy",
        "data-public-revoke",
        rowControls(link.state, "public", published),
        link.url ?? "",
        null,
        "data-public-rotate",
      ),
    );
    list.appendChild(row);
  }
}

function managerStatus(manager: Manager, message: string): void {
  const status = manager.dialog.querySelector("[data-manager-status]");
  if (status) status.textContent = message;
}

function linkFlag(kind: LinkKind): "privateLink" | "publicLink" {
  return kind === "private" ? "privateLink" : "publicLink";
}

function canManage(option: HTMLOptionElement, kind: LinkKind): boolean {
  // An unavailable presence read must not be mistaken for permission to create a first link.
  return option.dataset[linkFlag(kind)] !== "false";
}

function updateOption(
  id: string,
  kind: LinkKind,
  exists: boolean,
  published?: boolean,
): void {
  const select = picker();
  const option =
    select && Array.from(select.options).find((item) => item.value === id);
  if (!select || !option) return;
  option.dataset[linkFlag(kind)] = String(exists);
  if (published !== undefined) option.dataset.published = String(published);
  if (select.value === id) syncActions(select);
}

async function refreshManager(manager: Manager, message = ""): Promise<void> {
  const { dialog, kind, workID } = manager;
  const list = dialog.querySelector<HTMLElement>(`[data-${kind}-link-list]`);
  const create = dialog.querySelector<HTMLButtonElement>("[data-link-create]");
  if (!list || !create) return;
  const data = await selectedWork(workID, kind, manager.reads.signal);
  if (!isCurrent(manager)) return;
  const returnFocus =
    document.activeElement === document.body ||
    list.contains(document.activeElement);
  list.replaceChildren();
  create.disabled = true;
  if (kind === "public") create.hidden = true;
  const links = kind === "private" ? data?.links : data?.publicLinks;
  if (!data || !links) {
    list.textContent = "Link information is temporarily unavailable.";
    managerStatus(manager, message);
  } else {
    updateOption(workID, kind, links.length > 0, data.isPublished);
    if (kind === "private" && data.links) {
      renderLinks(list, data.links);
      if (!links.length) list.textContent = "No private links for this work.";
      create.disabled = false;
    }
    if (kind === "public" && data.publicLinks) {
      renderPublicLinks(list, data.publicLinks, data.isPublished);
      if (!links.length) list.textContent = "No public link for this work.";
      create.hidden = links.length > 0 || !data.isPublished;
      create.disabled = create.hidden;
    }
    const publicationNote =
      kind === "public" && !data.isPublished
        ? "Publish this work to use its public submission link."
        : "";
    managerStatus(
      manager,
      [message, publicationNote].filter(Boolean).join(" "),
    );
  }
  if (returnFocus)
    dialog.querySelector<HTMLButtonElement>("[data-manager-close]")?.focus();
}

function openManager(
  kind: LinkKind,
  option: HTMLOptionElement,
  opener: HTMLButtonElement,
): void {
  if (activeManager?.dialog.open) return;
  if (activeManager) finishManager(activeManager);
  const dialog = document.querySelector<HTMLDialogElement>(
    `[data-link-manager="${kind}"]`,
  );
  if (!dialog) return;
  const manager: Manager = {
    dialog,
    opener,
    kind,
    workID: option.value,
    reads: new AbortController(),
    pages: [],
    nextBefore: "",
    suggestionsLoading: false,
  };
  const work = dialog.querySelector("[data-manager-work]");
  if (work) work.textContent = option.text;
  const list = dialog.querySelector(`[data-${kind}-link-list]`);
  if (list) list.textContent = "Loading links…";
  const create = dialog.querySelector<HTMLButtonElement>("[data-link-create]");
  if (create) {
    create.disabled = true;
    create.hidden = kind === "public";
  }
  dialog.querySelector("[data-suggestions-list]")?.replaceChildren();
  managerStatus(manager, "");
  dialog.showModal();
  activeManager = manager;
  lockBodyScroll();
  dialog.querySelector<HTMLButtonElement>("[data-manager-close]")?.focus();
  void refreshManager(manager);
  if (kind === "public") void loadSuggestions(manager, []);
}

async function mutateLink(
  manager: Manager,
  button: HTMLButtonElement,
): Promise<void> {
  const { dialog, workID, kind } = manager;
  const key = mutationKey(kind, workID);
  if (pending.has(key)) return;
  const controls = button.dataset;
  const rotate = controls.publicRotate;
  const revoke = controls.revoke ?? controls.publicRevoke;
  const create =
    controls.linkCreate !== undefined || controls.new !== undefined;
  if (!rotate && !revoke && !create) return;

  const base = kind === "private" ? "/share/link" : "/share/public-link";
  const path = rotate
    ? `${base}/rotate`
    : revoke
      ? `${base}/revoke`
      : kind === "private"
        ? `${base}/new`
        : base;
  const link = rotate ?? revoke;
  const rowButtons = dialog.querySelectorAll<HTMLButtonElement>(
    "[data-link-create]:enabled, [data-private-link-list] button, [data-public-link-list] button",
  );
  pending.add(key);
  for (const rowButton of rowButtons) rowButton.disabled = true;
  managerStatus(manager, "Updating link…");
  try {
    const response = await postForm(
      path,
      link ? { id: workID, link } : { id: workID },
      Boolean(revoke),
    );
    if (response.ok) updateOption(workID, kind, true);
    if (!isCurrent(manager)) return;
    if (!response.ok) {
      const error =
        response.status === 401
          ? "Your session has expired. Sign in again to manage links."
          : response.status === 0
            ? "Could not confirm the update. Check the link list before trying again."
            : rotate
              ? "Could not rotate the link."
              : revoke
                ? "Could not revoke the link."
                : "Could not create the link.";
      await refreshManager(manager, error);
      return;
    }
    const copied = !revoke && (await copyText(response.url, dialog));
    if (!isCurrent(manager)) return;
    const outcome = revoke
      ? "Link revoked."
      : rotate
        ? "Link rotated. The previous URL no longer works."
        : "Link created.";
    const clipboard = revoke
      ? ""
      : copied
        ? " URL copied."
        : " Use Copy to try again.";
    await refreshManager(manager, outcome + clipboard);
  } finally {
    pending.delete(key);
  }
}

function wireManager(dialog: HTMLDialogElement): void {
  dialog.addEventListener("close", () => {
    const manager = activeManager;
    if (manager?.dialog === dialog && !dialog.open) finishManager(manager);
  });
  dialog.addEventListener("click", async (event) => {
    const manager = activeManager;
    if (manager?.dialog !== dialog || !isCurrent(manager)) return;
    const target = event.target;
    if (target === dialog) {
      closeManager(manager);
    } else if (target instanceof HTMLButtonElement) {
      if (target.dataset.managerClose !== undefined) {
        closeManager(manager);
      } else if (
        target.dataset.suggestionsOlder !== undefined &&
        manager.nextBefore
      ) {
        await loadSuggestions(
          manager,
          [...manager.pages, manager.nextBefore],
          target,
        );
      } else if (
        target.dataset.suggestionsNewer !== undefined &&
        manager.pages.length
      ) {
        await loadSuggestions(manager, manager.pages.slice(0, -1), target);
      } else if (target.dataset.copyUrl) {
        const ok = await copyText(target.dataset.copyUrl, dialog);
        if (isCurrent(manager))
          managerStatus(
            manager,
            ok ? "Link copied." : "Could not copy the link.",
          );
      } else {
        await mutateLink(manager, target);
      }
    }
  });
}

function syncActions(select: HTMLSelectElement): void {
  const option = select.selectedOptions[0];
  const published = option?.dataset.published === "true";
  const configured =
    select.closest<HTMLElement>(".verse-share-panel")?.dataset
      .publicAddressConfigured === "true";
  for (const button of document.querySelectorAll<HTMLButtonElement>(
    "button[data-share-action]",
  )) {
    const action = button.dataset.shareAction;
    button.disabled = !select.value;
    if (action === "link") button.disabled ||= !published || !configured;
    if (action !== "private" && action !== "public") continue;
    const manage = Boolean(select.value && option && canManage(option, action));
    const label = button.querySelector("p");
    if (label)
      label.textContent =
        action === "private"
          ? manage
            ? "Manage Private Links"
            : "Copy Private Link"
          : manage
            ? "Manage Public Link"
            : "Copy Public Link";
    if (manage) button.setAttribute("aria-haspopup", "dialog");
    else button.removeAttribute("aria-haspopup");
    if (action === "public") button.disabled ||= !manage && !published;
  }
  const hint = document.querySelector<HTMLElement>(".verse-share-link-hint");
  if (hint) {
    hint.hidden = !select.value || (published && configured);
    hint.textContent = published
      ? "Set PUBLIC_BASE_URL to copy the reader-page link."
      : "Publish this work before sharing its reader page or creating a public submission link.";
  }
}

async function firstLink(
  kind: LinkKind,
  select: HTMLSelectElement,
  id: string,
  button: HTMLButtonElement,
): Promise<void> {
  const key = mutationKey(kind, id);
  if (pending.has(key)) return;
  const stillCurrent = () => select.isConnected && select.value === id;
  pending.add(key);
  button.setAttribute("aria-busy", "true");
  report("Getting link…");
  try {
    const path = kind === "private" ? "/share/link" : "/share/public-link";
    const response = await postForm(path, { id });
    if (response.ok) {
      updateOption(id, kind, true);
      const ok = stillCurrent() && (await copyText(response.url));
      if (stillCurrent())
        report(
          ok
            ? "Link copied."
            : `Link is ready. Use ${kind === "private" ? "Manage Private Links" : "Manage Public Link"} to copy it.`,
        );
      return;
    }
    // A stale picker can predate a link created or revoked in another tab.
    if (response.status === 409 && stillCurrent()) {
      const data = await selectedWork(id, kind);
      const links = kind === "private" ? data?.links : data?.publicLinks;
      if (data && links)
        updateOption(id, kind, links.length > 0, data.isPublished);
      if (stillCurrent() && links?.length) {
        report(
          "A link already exists. Open its manager to see the available actions.",
        );
        return;
      }
    }
    if (stillCurrent())
      report(
        response.status === 401
          ? "Your session has expired. Sign in again to get a link."
          : `Could not confirm a ${kind} link.`,
      );
  } finally {
    pending.delete(key);
    button.removeAttribute("aria-busy");
  }
}

async function copyWork(
  action: string,
  select: HTMLSelectElement,
  id: string,
): Promise<void> {
  const stillCurrent = () => select.isConnected && select.value === id;
  const data = await selectedWork(id, "copy");
  if (!stillCurrent()) return;
  if (!data) {
    report("The work could not be loaded.");
  } else if (action === "card") {
    const work: ShareWork = {
      title: data.title,
      body: data.body,
      address: data.address,
      published: data.published,
    };
    const ok = await savePNG(work);
    if (stillCurrent())
      report(ok ? "Card saved." : "This browser could not save the card.");
  } else if (action === "link" && !data.address) {
    report(
      data.isPublished
        ? "Set PUBLIC_BASE_URL to the reader origin to copy the reader-page link."
        : "Publish this work first.",
    );
  } else {
    const ok = await copyText(
      action === "text" ? `${data.title}\n\n${data.body}` : data.address,
    );
    if (stillCurrent())
      report(
        ok
          ? action === "text"
            ? "Text copied."
            : "Address copied."
          : "Could not copy to this browser's clipboard.",
      );
  }
}

function init(): void {
  // HTMX can remove a dialog without firing close.
  if (activeManager && !activeManager.dialog.isConnected)
    finishManager(activeManager);
  const select = picker();
  if (!select || wiredPickers.has(select)) return;
  wiredPickers.add(select);
  for (const dialog of document.querySelectorAll<HTMLDialogElement>(
    "[data-link-manager]",
  )) {
    // History can restore cloned markup, including the open attribute, but not its listeners.
    if (dialog.open) dialog.close();
    wireManager(dialog);
  }
  select.addEventListener("change", () => {
    if (activeManager) closeManager(activeManager);
    syncActions(select);
    report("");
  });
  syncActions(select);
  for (const button of document.querySelectorAll<HTMLButtonElement>(
    "button[data-share-action]",
  )) {
    button.addEventListener("click", () => {
      const action = button.dataset.shareAction;
      const option = select.selectedOptions[0];
      if (!option?.value || !action) return;
      if (action === "private" || action === "public") {
        if (pending.has(mutationKey(action, option.value))) return;
        if (canManage(option, action)) openManager(action, option, button);
        else void firstLink(action, select, option.value, button);
      } else {
        void copyWork(action, select, option.value);
      }
    });
  }
}

document.addEventListener("DOMContentLoaded", init);
document.body.addEventListener("htmx:afterSwap", init);
document.body.addEventListener("htmx:historyRestore", init);
