"use strict";

// API shapes, matching the JSON written by server/main.go and server/store.go.
interface Service { id: string; name: string; url: string; description: string; icon: string; hidden: boolean }
interface Session { protected: boolean; canEdit: boolean }
interface Site { title: string; icon: string; customIcon: boolean; background: string }

// Elements the script looks up, grouped by type. Keep them in step with index.html:
// the compiler checks that lookups use this list, not that the markup matches it.
type PageElements =
  & Record<"#site-title" | "#date" | "#home-grid" | "#home-count" | "#empty-home" | "#loading" | "#load-error" | "#load-error p", HTMLElement>
  & Record<"#service-grid" | "#apps-body" | "#search-hint" | "#wallpaper-status" | "#library-empty" | "#no-results" | "#access-button span" | "#toast" | "#toast span", HTMLElement>
  & Record<"#dialog-title" | "#icon-preview" | "#icon-status" | "#site-icon-status" | "#background-status" | "#background-empty" | "#delete-description", HTMLElement>
  & Record<"#service-dialog .dialog-body" | "#site-dialog .dialog-body" | ErrorSelector, HTMLElement>
  & Record<"#settings-button" | "#open-apps" | "#manage-apps" | "#organize-button" | "#add-card" | "#customize-button" | "#custom-wallpaper" | "#access-button" | "#retry-button" | "#clear-search", HTMLButtonElement>
  & Record<"#fetch-icon" | "#fetch-direct-icon" | "#upload-icon" | "#reset-icon" | "#save-button" | "#delete-button" | "#confirm-delete" | "#login-submit", HTMLButtonElement>
  & Record<"#upload-site-icon" | "#reset-site-icon" | "#upload-background" | "#remove-background" | "#site-save", HTMLButtonElement>
  & Record<"#search" | "#clock-format" | "#service-name" | "#service-url" | "#service-description" | "#service-on-home" | "#icon-url" | "#icon-file", HTMLInputElement>
  & Record<"#site-title-input" | "#site-icon-file" | "#background-file" | "#wallpaper-file" | "#password", HTMLInputElement>
  & Record<"#apps-dialog" | "#settings-dialog" | "#service-dialog" | "#site-dialog" | "#delete-dialog" | "#login-dialog", HTMLDialogElement>
  & Record<"#service-form" | "#site-form" | "#delete-form" | "#login-form", HTMLFormElement>
  & Record<"#site-icon-preview" | "#background-preview-image", HTMLImageElement>
  & Record<"#clock", HTMLTimeElement>
  & Record<"#toast use", SVGUseElement>
  & Record<"#icon-link-details", HTMLDetailsElement>
  & Record<'link[rel="icon"]', HTMLLinkElement>;
type ErrorSelector = "#form-error" | "#site-error" | "#delete-error" | "#login-error";

interface AppState {
  services: Service[];
  canEdit: boolean;
  protected: boolean;
  loaded: boolean;
  saving: boolean;
  // Services with a change on its way to the server; their card controls wait for it.
  pendingServices: Set<string>;
  results: Service[];
  selectedId: string | null;
  editing: Service | null;
  organizing: boolean;
  libraryScroll: number;
  afterLogin: (() => void) | null;
  icon: string;
  iconManual: boolean;
  iconRequest: number;
  iconFetch: { controller: AbortController; icon: Promise<string> } | null;
  lastIconURL: string;
  site: Site;
  // Drafts are undefined when unchanged; an empty icon or null background restores the default.
  siteIcon: string | undefined;
  siteBackground: File | null | undefined;
  siteBackgroundPreview: string;
  toastTimer: number | undefined;
  clockTimer: number | undefined;
}

const $ = <K extends keyof PageElements>(selector: K) => document.querySelector(selector) as PageElements[K];
const state: AppState = {
  services: [], canEdit: false, protected: false, loaded: false, saving: false, pendingServices: new Set(), results: [], selectedId: null,
  editing: null, organizing: false, libraryScroll: 0, afterLogin: null, icon: "", iconManual: false, iconRequest: 0, iconFetch: null, lastIconURL: "",
  site: { title: document.title, icon: "", customIcon: false, background: document.documentElement.dataset.background || "" }, siteIcon: undefined, siteBackground: undefined, siteBackgroundPreview: "",
  toastTimer: undefined, clockTimer: undefined,
};

function storageGet(key: string) { try { return localStorage.getItem(key); } catch { return null; } }
function storageSet(key: string, value: string) { try { localStorage.setItem(key, value); } catch { /* Preferences are optional when browser storage is disabled. */ } }
function messageOf(error: unknown) { return error instanceof Error ? error.message : String(error); }

const preferences = { theme: storageGet("harbor-theme") || "system", wallpaper: storageGet("harbor-wallpaper") || "mountain", clock24: storageGet("harbor-clock-24") !== "false" };
const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
function applyTheme(choice: string = preferences.theme) {
  if (!["system", "light", "dark"].includes(choice)) choice = "system";
  preferences.theme = choice;
  document.documentElement.dataset.theme = choice === "system" ? (systemTheme.matches ? "dark" : "light") : choice;
  document.querySelectorAll<HTMLElement>("[data-theme-choice]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.themeChoice === choice)));
}
// A saved custom choice shows the default wallpaper while no custom image exists.
function applyWallpaper(choice: string = preferences.wallpaper) {
  if (!["mountain", "dusk", "midnight", "custom"].includes(choice)) choice = "mountain";
  preferences.wallpaper = choice;
  const shown = choice === "custom" && !state.site.background ? "mountain" : choice;
  document.documentElement.dataset.wallpaper = shown;
  document.querySelectorAll<HTMLElement>("[data-wallpaper-choice]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.wallpaperChoice === shown)));
}
function applyBackgroundImage(url: string) {
  const root = document.documentElement;
  root.dataset.background = url;
  // Background URLs are server-generated paths; CSSOM keeps the style policy intact.
  if (url) root.style.setProperty("--custom-background", `url("${url}")`);
  else root.style.removeProperty("--custom-background");
  $("#custom-wallpaper").setAttribute("aria-label", url ? "Custom background" : "Add a custom background");
}
document.querySelectorAll<HTMLElement>("[data-theme-choice]").forEach((button) => button.addEventListener("click", () => { applyTheme(button.dataset.themeChoice); storageSet("harbor-theme", preferences.theme); }));
document.querySelectorAll<HTMLElement>("[data-wallpaper-choice]").forEach((button) => button.addEventListener("click", () => {
  $("#wallpaper-status").textContent = "";
  if (button.dataset.wallpaperChoice === "custom" && !state.site.background) {
    if (state.canEdit) $("#wallpaper-file").click();
    else { state.afterLogin = openSettings; openLogin(); }
    return;
  }
  applyWallpaper(button.dataset.wallpaperChoice);
  storageSet("harbor-wallpaper", preferences.wallpaper);
}));
systemTheme.addEventListener("change", () => applyTheme());
applyTheme();
applyBackgroundImage(state.site.background);
applyWallpaper();

function applySite(site: Site) {
  state.site = site;
  document.title = site.title;
  $("#site-title").textContent = site.title;
  $('link[rel="icon"]').href = site.icon;
  applyBackgroundImage(site.background);
  applyWallpaper();
}

function updateClock() {
  clearTimeout(state.clockTimer);
  const now = new Date();
  const use24Hours = preferences.clock24;
  const parts = new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", hourCycle: use24Hours ? "h23" : "h12" }).formatToParts(now);
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value || "";
  const clock = $("#clock");
  clock.textContent = `${value("hour")}:${value("minute")}`;
  if (!use24Hours) {
    const period = document.createElement("span");
    period.className = "clock-period";
    period.textContent = value("dayPeriod");
    clock.append(period);
  }
  clock.dateTime = now.toISOString();
  clock.setAttribute("aria-label", `Current time: ${clock.textContent}`);
  $("#date").textContent = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(now);
  $("#clock-format").checked = use24Hours;
  // Update at minute boundaries and pause the timer in background tabs.
  if (!document.hidden) state.clockTimer = setTimeout(updateClock, 60000 - Date.now() % 60000 + 20);
}
$("#clock-format").addEventListener("change", () => { preferences.clock24 = $("#clock-format").checked; storageSet("harbor-clock-24", String(preferences.clock24)); updateClock(); });
document.addEventListener("visibilitychange", updateClock);
updateClock();

interface APIOptions extends RequestInit { headers?: Record<string, string> }
// Responses without a body (204) resolve to null.
async function api<T = null>(path: string, options: APIOptions = {}): Promise<T> {
  const response = await fetch(path, {
    ...options,
    headers: { "Content-Type": "application/json", "X-Harbor-Request": "1", ...options.headers },
  });
  if (response.status === 204) return null as T;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && path !== "/api/login") {
      state.canEdit = false;
      updateAccess();
      render();
    }
    throw new Error(data.error || `Request failed (${response.status}). Please try again.`);
  }
  return data;
}

function svg(name: string, className = "icon") {
  const element = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  element.setAttribute("class", className);
  element.setAttribute("aria-hidden", "true");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", `#i-${name}`);
  element.append(use);
  return element;
}

function initials(name: string) {
  const [first = "H", second = ""] = name.trim().split(/\s+/).filter(Boolean);
  return [first, second].map((word) => [...word][0] ?? "").join("").toUpperCase();
}

function setIcon(element: HTMLElement, name: string, icon: string) {
  element.replaceChildren();
  element.classList.toggle("has-image", Boolean(icon));
  element.dataset.color = String([...name].reduce((sum, char) => sum + char.codePointAt(0)!, 0) % 5);
  if (icon) {
    const image = document.createElement("img");
    image.src = icon;
    image.alt = "";
    image.decoding = "async";
    image.addEventListener("error", () => setIcon(element, name, ""), { once: true });
    element.append(image);
  } else {
    element.textContent = initials(name);
  }
}

function serviceCard(item: Service, home = false) {
  const article = document.createElement("article");
  article.className = home ? "home-card" : "library-card";
  article.dataset.serviceId = item.id;
  const link = document.createElement("a");
  link.className = "card-link";
  link.href = item.url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.setAttribute("aria-label", `Open ${item.name} in a new tab`);
  let host = item.url;
  try { host = new URL(item.url).host; } catch { /* Saved URLs are validated by the server. */ }
  link.title = [item.name, item.description, host].filter(Boolean).join("\n");
  const icon = document.createElement("div");
  icon.className = "service-icon";
  setIcon(icon, item.name, item.icon);
  const copy = document.createElement("div");
  copy.className = "card-copy";
  const name = document.createElement("h2");
  name.className = "card-title";
  name.textContent = item.name;
  copy.append(name);
  if (!home) {
    const address = document.createElement("p");
    address.className = "card-description";
    address.textContent = host;
    copy.append(address);
  }
  link.append(icon, copy);
  if (home) link.append(svg("arrow", "icon card-arrow"));
  article.append(link);
  if (!home && state.canEdit) {
    const actions = document.createElement("div");
    actions.className = "card-actions";
    const pin = document.createElement("button");
    pin.type = "button";
    pin.className = "home-pin";
    pin.dataset.homeId = item.id;
    pin.setAttribute("aria-label", `${item.hidden ? "Show" : "Hide"} ${item.name} ${item.hidden ? "on" : "from"} home`);
    pin.setAttribute("aria-pressed", String(!item.hidden));
    pin.title = item.hidden ? "Show on home" : "Hide from home";
    pin.disabled = state.pendingServices.has(item.id);
    const label = document.createElement("span");
    label.textContent = item.hidden ? "Show on home" : "On home";
    pin.append(svg("home"), label);
    pin.addEventListener("click", () => toggleHome(item.id));
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "icon-button edit-card";
    edit.setAttribute("aria-label", `Edit ${item.name}`);
    edit.title = `Edit ${item.name}`;
    edit.append(svg("edit"));
    edit.disabled = state.pendingServices.has(item.id);
    edit.addEventListener("click", () => openEditor(item));
    actions.append(pin, edit);
    article.append(actions);
  }
  return article;
}

interface CardView { item: Service; canEdit: boolean; element: HTMLElement }
// Keep unchanged cards (and their decoded icons/focus) across collection updates.
const cardViews = new WeakMap<HTMLElement, Map<string, CardView>>();
function renderCards(grid: HTMLElement, items: Service[], home = false) {
  const previous = cardViews.get(grid) || new Map<string, CardView>();
  const next = new Map<string, CardView>();
  let cursor = grid.firstElementChild;
  for (const item of items) {
    const canEdit = !home && state.canEdit;
    const pending = !home && state.pendingServices.has(item.id);
    let view = previous.get(item.id);
    if (!view || view.item !== item || view.canEdit !== canEdit) {
      const element = serviceCard(item, home);
      if (view) view.element.replaceWith(element);
      if (cursor === view?.element) cursor = element;
      view = { item, canEdit, element };
    }
    for (const button of view.element.querySelectorAll("button")) button.disabled = pending;
    if (view.element !== cursor) grid.insertBefore(view.element, cursor);
    cursor = view.element.nextElementSibling;
    next.set(item.id, view);
  }
  for (const [id, view] of previous) if (!next.has(id)) view.element.remove();
  cardViews.set(grid, next);
}

function setOrganizing(organizing: boolean) {
  state.organizing = organizing;
  renderLibrary();
}

function renderLibrary() {
  const organizing = state.organizing && state.canEdit;
  $("#apps-dialog").classList.toggle("is-organizing", organizing);
  $("#organize-button").textContent = organizing ? "Done" : "Edit";
  $("#organize-button").hidden = !state.services.length;
  // An empty collection offers its first step without entering Edit.
  $("#add-card").hidden = !state.loaded || (!organizing && state.services.length > 0);
  const query = $("#search").value.trim().toLowerCase();
  const filtered = state.services.filter((item) => `${item.name} ${item.description} ${item.url}`.toLowerCase().includes(query));
  renderCards($("#service-grid"), filtered);
  state.results = filtered;
  if (!filtered.some((item) => item.id === state.selectedId)) state.selectedId = filtered[0]?.id ?? null;
  markSelected();
  $("#library-empty").hidden = !state.loaded || state.services.length > 0;
  $("#no-results").hidden = !state.loaded || !state.services.length || filtered.length > 0;
}

// Enter in the search box opens the selected match; arrow keys move the selection.
function markSelected(scroll = false) {
  const grid = $("#service-grid");
  const selected = state.selectedId ? cardViews.get(grid)?.get(state.selectedId)?.element : null;
  for (const card of grid.querySelectorAll(".library-card.is-selected")) if (card !== selected) card.classList.remove("is-selected");
  selected?.classList.add("is-selected");
  if (scroll) selected?.scrollIntoView({ block: "nearest" });
  const item = state.results.find((result) => result.id === state.selectedId);
  $("#search-hint").textContent = item ? `Press Enter to open ${item.name}.` : "";
}

type ArrowKey = "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown";
function isArrowKey(key: string): key is ArrowKey { return ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(key); }
function moveSelection(key: ArrowKey) {
  const count = state.results.length;
  const index = state.results.findIndex((item) => item.id === state.selectedId);
  if (!count || index < 0) return;
  const columns = getComputedStyle($("#service-grid")).gridTemplateColumns.split(" ").length;
  let next = index + { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[key];
  // Moving down from a row above a partial last row lands on the last match.
  if (key === "ArrowDown" && next >= count && Math.floor(index / columns) < Math.floor((count - 1) / columns)) next = count - 1;
  const target = state.results[next];
  if (!target) return;
  state.selectedId = target.id;
  markSelected(true);
}

function render() {
  renderLibrary();
  const home = state.services.filter((item) => !item.hidden);
  renderCards($("#home-grid"), home, true);
  $("#home-count").textContent = `${home.length} of ${state.services.length} on home`;
  $("#empty-home").hidden = !state.loaded || home.length > 0;
}

function closeNavigationPanels() {
  if ($("#apps-dialog").open) state.libraryScroll = $("#apps-body").scrollTop;
  $("#settings-dialog").close();
  $("#apps-dialog").close();
}

// Focusing the search box on a touch device would raise the on-screen keyboard.
const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
interface LibraryOptions { query?: string; organize?: boolean; resume?: boolean; focusSearch?: boolean }
// Resuming keeps the search and scroll position from before an editor or sign-in.
function openLibrary({ query = "", organize = false, resume = false, focusSearch = finePointer.matches }: LibraryOptions = {}) {
  if (document.querySelector("#apps-dialog[open], #service-dialog[open], #login-dialog[open], #delete-dialog[open]")) return;
  closeNavigationPanels();
  if (!resume) {
    $("#search").value = query;
    state.selectedId = null;
    state.libraryScroll = 0;
  }
  setOrganizing(organize);
  $("#apps-dialog").showModal();
  $("#apps-body").scrollTop = state.libraryScroll;
  if (focusSearch) $("#search").focus();
}

function openOrganizer() {
  if (!state.canEdit) { state.afterLogin = openOrganizer; openLogin(); return; }
  openLibrary({ organize: true });
}

function openSettings() {
  if ($("#settings-dialog").open) return;
  closeNavigationPanels();
  $("#wallpaper-status").textContent = "";
  $("#settings-dialog").showModal();
  $("#settings-button").setAttribute("aria-expanded", "true");
}

async function toggleHome(id: string) {
  const item = state.services.find((service) => service.id === id);
  if (!item || state.pendingServices.has(id)) return;
  state.pendingServices.add(id);
  render();
  try {
    const saved = await api<Service>(`/api/services/${id}/visibility`, { method: "PATCH", body: JSON.stringify({ hidden: !item.hidden }) });
    state.services = state.services.map((service) => service.id === id ? saved : service);
  } catch (error) {
    toast(messageOf(error), true);
  } finally {
    state.pendingServices.delete(id);
    render();
    if ($("#apps-dialog").open) [...document.querySelectorAll<HTMLElement>("[data-home-id]")].find((button) => button.dataset.homeId === id)?.focus();
  }
}

function updateAccess() {
  $("#access-button").hidden = !state.protected;
  $("#access-button span").textContent = state.canEdit ? "Lock editing" : "Unlock editing";
}

async function load() {
  $("#load-error").hidden = true;
  $("#loading").hidden = false;
  try {
    const [services, session, site] = await Promise.all([api<Service[]>("/api/services"), api<Session>("/api/session"), api<Site>("/api/site")]);
    state.services = services;
    applySite(site);
    state.canEdit = session.canEdit;
    state.protected = session.protected;
    state.loaded = true;
    updateAccess();
    render();
  } catch (error) {
    $("#load-error p").textContent = "Could not load your services. Check that Harbor is running, then try again.";
    $("#load-error").hidden = false;
  } finally {
    $("#loading").hidden = true;
  }
}

function showError(selector: ErrorSelector, message: string) { const element = $(selector); element.textContent = message; element.hidden = !message; }
// A modal dialog covers the rest of the page and makes it inert, so the toast
// belongs to the open dialog, above it in the top layer.
function placeToast() {
  const host = [...document.querySelectorAll<HTMLElement>("dialog[open]")].at(-1) ?? document.body;
  if ($("#toast").parentElement === host) return;
  host.append($("#toast"));
  $("#toast").showPopover?.();
}
new MutationObserver(placeToast).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open"] });

function toast(message: string, failed = false) {
  clearTimeout(state.toastTimer);
  $("#toast").classList.toggle("is-error", failed);
  $("#toast use").setAttribute("href", failed ? "#i-close" : "#i-check");
  $("#toast span").textContent = message;
  $("#toast").hidden = false;
  state.toastTimer = setTimeout(() => { $("#toast").hidden = true; }, 3500);
}

function openLogin() {
  closeNavigationPanels();
  $("#login-form").reset();
  showError("#login-error", "");
  $("#login-dialog").showModal();
  $("#password").focus();
}

function cancelIconRequest() {
  state.iconRequest++;
  state.iconFetch?.controller.abort();
  state.iconFetch = null;
  $("#fetch-icon").disabled = false;
  $("#fetch-direct-icon").disabled = false;
}

function openEditor(item: Service | null = null) {
  if (!state.canEdit) { state.afterLogin = () => openEditor(item); openLogin(); return; }
  closeNavigationPanels();
  cancelIconRequest();
  state.editing = item;
  state.icon = item?.icon || "";
  state.iconManual = Boolean(item?.icon);
  state.lastIconURL = item?.url || "";
  $("#service-form").reset();
  $("#service-name").value = item?.name || "";
  $("#service-url").value = item?.url || "";
  $("#service-description").value = item?.description || "";
  $("#service-on-home").checked = !item?.hidden;
  $("#dialog-title").textContent = item ? "Edit service" : "Add a service";
  $("#save-button").textContent = item ? "Save changes" : "Add service";
  $("#delete-button").hidden = !item;
  $("#icon-link-details").open = false;
  $("#icon-status").textContent = item?.icon ? "Your saved icon. Fetch or upload to replace it." : "An icon will be fetched when you enter an address.";
  showError("#form-error", "");
  updatePreview();
  $("#service-dialog").showModal();
  $("#service-dialog .dialog-body").scrollTop = 0;
  $("#service-name").focus({ preventScroll: true });
}

function updatePreview() {
  setIcon($("#icon-preview"), $("#service-name").value || "Harbor", state.icon);
  $("#reset-icon").hidden = !state.icon;
}

function normalizeURL(raw: string) {
  raw = raw.trim();
  if (!raw) throw new Error("Enter a service address first.");
  if (!/^https?:\/\//i.test(raw)) {
    if (/^[a-z][a-z\d+.-]*:/i.test(raw) && !/^[^/:]+:\d+(?:\/|$)/.test(raw)) throw new Error("Use an http:// or https:// address.");
    const local = /^(localhost|[\d.]+|\[[\da-f:]+\]|[^/]+\.(local|lan|home|internal))(?::\d+)?(?:\/|$)/i.test(raw) || !raw.split("/")[0]!.includes(".");
    raw = `${local ? "http" : "https"}://${raw}`;
  }
  let url;
  try { url = new URL(raw); } catch { throw new Error("Enter a valid http:// or https:// address."); }
  if (!["http:", "https:"].includes(url.protocol) || !url.hostname || url.username || url.password) throw new Error("Use an http:// or https:// address without embedded credentials.");
  return url.href;
}

async function fetchIcon(direct = false, automatic = false) {
  if (automatic && state.iconManual) return;
  let url;
  try { url = normalizeURL($(direct ? "#icon-url" : "#service-url").value); }
  catch (error) { if (!automatic) $("#icon-status").textContent = messageOf(error); return; }
  if (automatic && url === state.lastIconURL) return;
  cancelIconRequest();
  const request = state.iconRequest;
  const controller = new AbortController();
  const icon = api<{ icon: string }>("/api/icon", { method: "POST", body: JSON.stringify({ url, direct }), signal: controller.signal }).then((data) => data.icon);
  state.iconFetch = { controller, icon };
  if (!direct) state.lastIconURL = url;
  $("#fetch-icon").disabled = true;
  $("#fetch-direct-icon").disabled = true;
  $("#icon-status").textContent = "Looking for an icon… You can still save this service.";
  try {
    const fetched = await icon;
    if (request !== state.iconRequest || !$("#service-dialog").open) return;
    state.icon = fetched;
    state.iconManual = direct || !automatic;
    updatePreview();
    $("#icon-status").textContent = "Icon ready. It will be saved with your service.";
  } catch (error) {
    if (!(error instanceof Error && error.name === "AbortError") && request === state.iconRequest) $("#icon-status").textContent = messageOf(error);
  } finally {
    if (request === state.iconRequest) {
      $("#fetch-icon").disabled = false;
      $("#fetch-direct-icon").disabled = false;
      state.iconFetch = null;
    }
  }
}

// A service can be saved before its icon arrives; a second save then adds the icon.
async function addFetchedIcon(service: Service, icon: Promise<string>) {
  state.pendingServices.add(service.id);
  try {
    const saved = await api<Service>(`/api/services/${service.id}`, { method: "PUT", body: JSON.stringify({ ...service, icon: await icon }) });
    state.services = state.services.map((item) => item.id === saved.id ? saved : item);
  } catch (error) {
    toast(`Saved ${service.name} without a new icon. ${messageOf(error)}`, true);
  } finally {
    state.pendingServices.delete(service.id);
    render();
  }
}

$("#add-card").addEventListener("click", () => openEditor());
$("#settings-button").addEventListener("click", openSettings);
$("#open-apps").addEventListener("click", () => openLibrary());
$("#manage-apps").addEventListener("click", openOrganizer);
$("#organize-button").addEventListener("click", () => {
  if (state.canEdit) { setOrganizing(!state.organizing); return; }
  state.afterLogin = () => openLibrary({ organize: true, resume: true });
  openLogin();
});
// Opening an app finishes the visit; a modified click opens several in a row.
$("#service-grid").addEventListener("click", (event) => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || !(event.target instanceof Element) || !event.target.closest(".card-link")) return;
  $("#apps-dialog").close();
});
$("#settings-dialog").addEventListener("close", () => $("#settings-button").setAttribute("aria-expanded", "false"));
$("#retry-button").addEventListener("click", load);
$("#search").addEventListener("input", () => { state.selectedId = null; renderLibrary(); });
$("#search").addEventListener("keydown", (event) => {
  if (event.isComposing || event.keyCode === 229) return;
  if (isArrowKey(event.key) && !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey) {
    if (!state.results.length) return;
    event.preventDefault();
    moveSelection(event.key);
    return;
  }
  if (event.key !== "Enter") return;
  event.preventDefault();
  document.querySelector<HTMLElement>("#service-grid .library-card.is-selected .card-link")?.click();
});
$("#clear-search").addEventListener("click", () => { $("#search").value = ""; state.selectedId = null; renderLibrary(); $("#search").focus(); });
$("#service-name").addEventListener("input", updatePreview);
$("#service-url").addEventListener("blur", () => fetchIcon(false, true));
$("#service-url").addEventListener("input", () => { if (state.iconFetch) { cancelIconRequest(); state.lastIconURL = ""; $("#icon-status").textContent = "Address changed. Leave the field to fetch its icon."; } });
$("#fetch-icon").addEventListener("click", () => fetchIcon());
$("#fetch-direct-icon").addEventListener("click", () => fetchIcon(true));
$("#upload-icon").addEventListener("click", () => $("#icon-file").click());
$("#reset-icon").addEventListener("click", () => {
  cancelIconRequest();
  state.icon = "";
  state.iconManual = true;
  updatePreview();
  $("#icon-status").textContent = "Using initials. You can fetch or upload an icon anytime.";
});
function readDataURL(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Could not read that file."));
    reader.readAsDataURL(file);
  });
}

// The server validates icon contents; this normalizes ICO types and gives quick feedback.
async function readIconFile(file: File) {
  if (file.size > 512 * 1024) throw new Error("Choose an image smaller than 512 KB.");
  let icon = (await readDataURL(file)).replace(/^data:image\/vnd.microsoft.icon;/, "data:image/x-icon;");
  if (/\.ico$/i.test(file.name)) icon = icon.replace(/^data:[^;]*;/, "data:image/x-icon;");
  if (!icon.startsWith("data:image/")) throw new Error("Choose a PNG, JPEG, GIF, WebP, ICO, or simple SVG image.");
  return icon;
}

$("#icon-file").addEventListener("change", async () => {
  const file = $("#icon-file").files?.[0];
  $("#icon-file").value = "";
  if (!file) return;
  cancelIconRequest();
  const request = state.iconRequest;
  try {
    const icon = await readIconFile(file);
    if (request !== state.iconRequest || !$("#service-dialog").open) return;
    state.icon = icon;
    state.iconManual = true;
    updatePreview();
    $("#icon-status").textContent = `${file.name} · ${(file.size / 1024).toFixed(0)} KB`;
  } catch (error) { $("#icon-status").textContent = messageOf(error); }
});

function setSaving(saving: boolean, form = $("#service-form")) {
  state.saving = saving;
  for (const control of form.querySelectorAll<HTMLInputElement | HTMLButtonElement>("input, button")) control.disabled = saving;
}

$("#service-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (state.saving) return;
  showError("#form-error", "");
  let url;
  try { url = normalizeURL($("#service-url").value); }
  catch (error) { showError("#form-error", messageOf(error)); $("#service-url").focus(); return; }
  const name = $("#service-name").value.trim();
  if (!name) { showError("#form-error", "Enter a service name."); $("#service-name").focus(); return; }
  const item = { name, url, description: $("#service-description").value.trim(), icon: state.icon, hidden: !$("#service-on-home").checked };
  const editing = state.editing;
  // Enter in the address field submits without leaving it, so its icon is not requested yet.
  if (!state.iconFetch) fetchIcon(false, true);
  const iconFetch = state.iconFetch;
  setSaving(true);
  $("#save-button").textContent = "Saving…";
  try {
    const saved = await api<Service>(editing ? `/api/services/${editing.id}` : "/api/services", { method: editing ? "PUT" : "POST", body: JSON.stringify(item) });
    if (editing) state.services = state.services.map((service) => service.id === editing.id ? saved : service);
    else { state.services.push(saved); $("#search").value = ""; }
    if (iconFetch) {
      state.iconFetch = null; // Closing the editor cancels only a request it still owns.
      addFetchedIcon(saved, iconFetch.icon);
    }
    $("#service-dialog").close();
    render();
    toast(editing ? "Changes saved." : `${saved.name} added to your services.`);
  } catch (error) { showError("#form-error", messageOf(error)); }
  finally { setSaving(false); $("#save-button").textContent = editing ? "Save changes" : "Add service"; }
});

// Title and icon save together, then a changed background is uploaded or removed.
function openSiteEditor() {
  if (!state.canEdit) { state.afterLogin = openSiteEditor; openLogin(); return; }
  closeNavigationPanels();
  state.siteIcon = undefined;
  state.siteBackground = undefined;
  state.siteBackgroundPreview = "";
  $("#site-form").reset();
  $("#site-title-input").value = state.site.title;
  $("#site-icon-status").textContent = "Shown as the browser tab icon.";
  $("#background-status").textContent = "JPEG, PNG, GIF, or WebP, up to 10 MB. Choose it under Background on each device.";
  showError("#site-error", "");
  updateSitePreview();
  $("#site-dialog").showModal();
  $("#site-dialog .dialog-body").scrollTop = 0;
  $("#site-title-input").focus({ preventScroll: true });
}

function updateSitePreview() {
  const custom = state.siteIcon === undefined ? state.site.customIcon : Boolean(state.siteIcon);
  $("#site-icon-preview").src = state.siteIcon || (state.siteIcon === undefined ? state.site.icon : "/favicon.svg");
  $("#reset-site-icon").hidden = !custom;
  const background = state.siteBackground === undefined ? state.site.background : state.siteBackground ? state.siteBackgroundPreview : "";
  const preview = $("#background-preview-image");
  if (background) preview.src = background; else preview.removeAttribute("src");
  preview.hidden = !background;
  $("#background-empty").hidden = Boolean(background);
  $("#remove-background").hidden = !background;
}

function checkBackground(file: File) {
  if (!["image/jpeg", "image/png", "image/gif", "image/webp"].includes(file.type)) throw new Error("Choose a JPEG, PNG, GIF, or WebP image.");
  if (file.size > 10 * 1024 * 1024) throw new Error("Choose an image smaller than 10 MB.");
}

async function uploadBackground(file: File) {
  applySite(await api<Site>("/api/site/background", { method: "PUT", body: file, headers: { "Content-Type": file.type } }));
  // Uploading a background is a clear request to see it on this device.
  applyWallpaper("custom");
  storageSet("harbor-wallpaper", preferences.wallpaper);
}

$("#wallpaper-file").addEventListener("change", async () => {
  const file = $("#wallpaper-file").files?.[0];
  $("#wallpaper-file").value = "";
  if (!file) return;
  const status = $("#wallpaper-status");
  $("#custom-wallpaper").disabled = true;
  try {
    checkBackground(file);
    status.textContent = "Uploading…";
    await uploadBackground(file);
    status.textContent = "";
  } catch (error) { status.textContent = messageOf(error); }
  finally { $("#custom-wallpaper").disabled = false; }
});

$("#customize-button").addEventListener("click", openSiteEditor);
$("#upload-site-icon").addEventListener("click", () => $("#site-icon-file").click());
$("#upload-background").addEventListener("click", () => $("#background-file").click());
$("#reset-site-icon").addEventListener("click", () => {
  state.siteIcon = "";
  updateSitePreview();
  $("#site-icon-status").textContent = "The Harbor icon will be restored when you save.";
});
$("#remove-background").addEventListener("click", () => {
  state.siteBackground = null;
  state.siteBackgroundPreview = "";
  updateSitePreview();
  $("#background-status").textContent = "The custom background will be removed when you save.";
});
$("#site-icon-file").addEventListener("change", async () => {
  const file = $("#site-icon-file").files?.[0];
  $("#site-icon-file").value = "";
  if (!file) return;
  try {
    const icon = await readIconFile(file);
    if (!$("#site-dialog").open) return;
    state.siteIcon = icon;
    updateSitePreview();
    $("#site-icon-status").textContent = `${file.name} · ${(file.size / 1024).toFixed(0)} KB`;
  } catch (error) { $("#site-icon-status").textContent = messageOf(error); }
});
$("#background-file").addEventListener("change", async () => {
  const file = $("#background-file").files?.[0];
  $("#background-file").value = "";
  if (!file) return;
  try {
    checkBackground(file);
    const preview = await readDataURL(file);
    if (!$("#site-dialog").open) return;
    state.siteBackground = file;
    state.siteBackgroundPreview = preview;
    updateSitePreview();
    $("#background-status").textContent = `${file.name} · ${(file.size / 1048576).toFixed(1)} MB. It will be uploaded when you save.`;
  } catch (error) { $("#background-status").textContent = messageOf(error); }
});

$("#site-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (state.saving) return;
  showError("#site-error", "");
  const body: { title: string; icon?: string } = { title: $("#site-title-input").value.trim() };
  if (state.siteIcon !== undefined) body.icon = state.siteIcon;
  const background = state.siteBackground;
  setSaving(true, $("#site-form"));
  $("#site-save").textContent = "Saving…";
  try {
    applySite(await api<Site>("/api/site", { method: "PUT", body: JSON.stringify(body) }));
    state.siteIcon = undefined;
    if (background === null) applySite(await api<Site>("/api/site/background", { method: "DELETE" }));
    else if (background) {
      $("#site-save").textContent = "Uploading…";
      await uploadBackground(background);
    }
    state.siteBackground = undefined;
    $("#site-dialog").close();
    toast("Harbor customized.");
  } catch (error) {
    updateSitePreview();
    showError("#site-error", messageOf(error));
  } finally { setSaving(false, $("#site-form")); $("#site-save").textContent = "Save"; }
});
$("#site-dialog").addEventListener("close", openSettings);

$("#delete-button").addEventListener("click", () => {
  if (!state.editing) return;
  $("#delete-description").textContent = `“${state.editing.name}” will be removed from Harbor. The service itself will not be affected.`;
  showError("#delete-error", "");
  $("#delete-dialog").showModal();
});
$("#delete-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const editing = state.editing;
  if (state.saving || !editing) return;
  state.saving = true;
  $("#confirm-delete").disabled = true;
  try {
    await api(`/api/services/${editing.id}`, { method: "DELETE" });
    state.services = state.services.filter((item) => item.id !== editing.id);
    $("#delete-dialog").close();
    $("#service-dialog").close();
    render();
    toast("Service removed.");
  } catch (error) { showError("#delete-error", messageOf(error)); }
  finally { state.saving = false; $("#confirm-delete").disabled = false; }
});

$("#access-button").addEventListener("click", async () => {
  if (!state.canEdit) { state.afterLogin = openSettings; openLogin(); return; }
  try {
    await api("/api/logout", { method: "POST" });
    state.canEdit = false;
    updateAccess();
    render();
    toast("Editing is locked.");
  } catch (error) { toast(messageOf(error), true); }
});
$("#login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  showError("#login-error", "");
  $("#login-submit").disabled = true;
  try {
    await api<Pick<Session, "canEdit">>("/api/login", { method: "POST", body: JSON.stringify({ password: $("#password").value }) });
    state.canEdit = true;
    $("#login-dialog").close();
    $("#password").value = "";
    updateAccess();
    render();
    toast("Editing unlocked.");
    const next = state.afterLogin;
    state.afterLogin = null;
    if (next) next();
  } catch (error) { showError("#login-error", messageOf(error)); }
  finally { $("#login-submit").disabled = false; }
});

document.querySelectorAll<HTMLElement>("[data-close]").forEach((button) => button.addEventListener("click", () => { if (!state.saving) document.querySelector<HTMLDialogElement>(`#${button.dataset.close}`)?.close(); }));
document.querySelectorAll("dialog").forEach((dialog) => {
  const isOutside = (event: MouseEvent) => {
    const rect = dialog.getBoundingClientRect();
    return event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom);
  };
  // Selecting text can end outside the dialog; only a press that also starts there dismisses it.
  let pressedOutside = false;
  dialog.addEventListener("pointerdown", (event) => { pressedOutside = isOutside(event); });
  dialog.addEventListener("cancel", (event) => { if (state.saving) event.preventDefault(); });
  dialog.addEventListener("click", (event) => { if (pressedOutside && isOutside(event) && !state.saving) dialog.close(); });
});
$("#service-dialog").addEventListener("close", () => {
  cancelIconRequest();
  openLibrary({ organize: true, resume: true, focusSearch: false });
  const edited = state.editing && cardViews.get($("#service-grid"))?.get(state.editing.id)?.element.querySelector<HTMLElement>(".edit-card:enabled");
  (edited || $("#add-card")).focus({ preventScroll: true });
});
$("#login-dialog").addEventListener("close", () => { $("#password").value = ""; });
document.addEventListener("contextmenu", (event) => {
  // Links keep the browser menu for copying an address or choosing a window.
  if (event.shiftKey || (event.target instanceof Element && event.target.closest("a, input, textarea, select, [contenteditable], dialog"))) return;
  event.preventDefault();
  openLibrary();
});
document.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || event.isComposing || event.key.length !== 1 || document.querySelector("dialog[open]")) return;
  const active = document.activeElement;
  if (active instanceof HTMLElement && (["INPUT", "TEXTAREA", "SELECT"].includes(active.tagName) || active.isContentEditable)) return;
  // Space keeps its native action on focused controls. Space and "/" open an empty search; other characters start one.
  if (event.key === " " && (event.shiftKey || active?.closest("a, button, summary"))) return;
  event.preventDefault();
  openLibrary({ query: event.key === " " || event.key === "/" ? "" : event.key, focusSearch: true });
});

load();
