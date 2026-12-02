/**
 * linkPanel.ts: the "IDE pets" screen (host-owned UI, like Settings; reuses the
 * webview's styles). Signed out: explains the link and offers a GitHub sign-in.
 * Signing in: shows the device code. Signed in: the IDE pets, each with
 * "Bring to phone" (a copy replaces the phone pet after a backup; the IDE pet
 * is untouched).
 */

import { type PhoneLink, type IdePetView, timeAgo } from "./link.js";
import type { DeviceCode } from "./phoneLink.js";

export interface LinkPanelOptions {
  link: PhoneLink;
  /** Open a URL in the phone's browser. */
  openUrl(url: string): void;
  /** The phone pet's name, or null when there is none (for the confirm text). */
  phonePetName(): string | null;
  /** Copy this IDE pet into the phone (MobileHost.adoptPet). */
  adopt(pet: IdePetView): Promise<boolean>;
  now?: () => number;
}

const STATS: [keyof IdePetView, string, string][] = [
  ["hunger", "Hunger", "hunger"],
  ["happiness", "Happy", "happiness"],
  ["energy", "Energy", "energy"],
  ["health", "Health", "health"],
];

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) { e.className = className; }
  if (text) { e.textContent = text; }
  return e;
}

export class LinkPanel {
  private readonly root: HTMLElement;
  private readonly now: () => number;

  constructor(private readonly opts: LinkPanelOptions) {
    this.now = opts.now ?? Date.now;
    this.root = el("section", "screen mobile-settings hidden");
    this.root.id = "mobile-link";
    this.root.setAttribute("aria-label", "IDE pets");
    document.body.appendChild(this.root);
  }

  get isOpen(): boolean { return !this.root.classList.contains("hidden"); }

  open(): void {
    this.root.classList.remove("hidden");
    this.root.scrollTop = 0;
    void this.refresh();
  }

  close(): void {
    this.opts.link.cancelSignIn();
    this.root.classList.add("hidden");
  }

  /** Add an "IDE pets" link under each given element. */
  addEntryAfter(anchor: Element | null): void {
    if (!anchor) { return; }
    const b = el("button", "link-btn mobile-settings-link", "IDE pets");
    b.addEventListener("click", () => this.open());
    anchor.insertAdjacentElement("afterend", b);
  }

  /** Reload the pets (on open and when the app comes back to the foreground). */
  async refresh(): Promise<void> {
    if (!this.isOpen) { return; }
    this.show([el("p", "mobile-settings-note", "Loading…")]);
    const r = await this.opts.link.loadPets();
    if (!this.isOpen) { return; }
    switch (r.kind) {
      case "signed_out": this.showSignedOut(null); return;
      case "error": if (r.signedOut) { this.showSignedOut(r.message); } else { this.showSignedIn([el("p", "mobile-settings-hint", r.message)]); } return;
      case "no_gist": this.showSignedIn([el("p", "mobile-settings-hint",
        "No IDE pet is linked yet. This needs a Codotchi IDE build with the phone link (the beta test builds for now; " +
        "it comes to the Marketplace with the next release). In VS Code: Settings → search \"codotchi phone\" → tick it. " +
        "In PyCharm: Settings → Tools → Codotchi → \"(Beta) Show this pet in the Codotchi phone app\". " +
        "Sign in there with the same GitHub account, then tap Refresh here.")]); return;
      case "pets": this.showSignedIn(r.pets.map((p) => this.petCard(p))); return;
    }
  }

  private show(body: HTMLElement[], footer: HTMLElement[] = []): void {
    const title = el("h1", "screen-title", "IDE pets");
    const done = el("button", "action-btn primary", "Done");
    done.addEventListener("click", () => this.close());
    this.root.replaceChildren(title, ...body, ...footer, done);
  }

  private button(text: string, onClick: () => void, primary = false): HTMLButtonElement {
    const b = el("button", primary ? "action-btn primary" : "action-btn", text);
    b.addEventListener("click", onClick);
    return b;
  }

  private showSignedOut(message: string | null): void {
    const body: HTMLElement[] = [];
    if (message) { body.push(el("p", "mobile-settings-hint", message)); }
    body.push(
      el("p", "mobile-settings-note",
        "See your VS Code and PyCharm pets here, and bring a copy of one to the phone. Each IDE writes its pet to a " +
        "secret gist on your GitHub account, and the phone writes its own pet to its own file there. " +
        "Nothing on the phone ever changes an IDE pet."),
      el("p", "mobile-settings-hint", "The sign-in asks for the gist scope only."),
      this.button("Sign in with GitHub", () => { void this.signIn(); }, true),
    );
    this.show(body);
  }

  private async signIn(): Promise<void> {
    this.show([el("p", "mobile-settings-note", "Asking GitHub for a code…")]);
    const result = await this.opts.link.signIn((code) => this.showCode(code));
    if (!this.isOpen) { return; }
    if (result.ok) { await this.refresh(); return; }
    if (result.message !== null) { this.showSignedOut(result.message); }
  }

  private showCode(code: DeviceCode): void {
    const big = el("p", "screen-title", code.userCode);
    big.style.letterSpacing = "0.15em";
    big.style.userSelect = "all";
    const copy = this.button("Copy code", () => { void navigator.clipboard?.writeText(code.userCode).catch(() => undefined); });
    const open = this.button("Open GitHub", () => this.opts.openUrl(code.verificationUri), true);
    const cancel = this.button("Cancel", () => { this.opts.link.cancelSignIn(); this.showSignedOut(null); });
    this.show([
      el("p", "mobile-settings-note", "Enter this code on GitHub, then come back here:"),
      big, copy, open,
      el("p", "mobile-settings-hint", "Waiting for GitHub…"),
      cancel,
    ]);
  }

  private showSignedIn(body: HTMLElement[]): void {
    const refresh = this.button("Refresh", () => { void this.refresh(); });
    const signOut = el("button", "link-btn", "Sign out of GitHub");
    signOut.addEventListener("click", () => { void this.opts.link.signOut().then(() => this.showSignedOut(null)); });
    this.show(body, [refresh, signOut]);
  }

  private confirmAdopt(p: IdePetView): void {
    const current = this.opts.phonePetName();
    const go = this.button(`Bring ${p.name} to the phone`, () => { void this.adopt(p); }, true);
    const cancel = this.button("Cancel", () => { void this.refresh(); });
    this.show([
      el("p", "mobile-settings-note",
        `A copy of ${p.name} from ${p.hostName} becomes your phone pet. ${p.name} stays as it is in ${p.hostName}, ` +
        "and the two copies go their own ways from here."),
      el("p", "mobile-settings-hint", current === null
        ? "You don't have a phone pet yet."
        : `This replaces ${current} on the phone. ${current} is backed up on the phone first, not sent to the afterlife.`),
      el("p", "mobile-settings-hint", "Like every phone pet, the copy is deathless: it can't die from neglect."),
      go, cancel,
    ]);
  }

  private async adopt(p: IdePetView): Promise<void> {
    this.show([el("p", "mobile-settings-note", `Bringing ${p.name} over…`)]);
    const ok = await this.opts.adopt(p);
    if (ok) { this.close(); return; }
    this.showSignedIn([el("p", "mobile-settings-hint", `${p.name} couldn't be copied. Tap Refresh and try again.`)]);
  }

  private petCard(p: IdePetView): HTMLElement {
    const card = el("div", "mobile-settings-field");
    card.appendChild(el("h2", "mobile-settings-section", p.name));
    const state = !p.alive ? "has passed on" : [p.stage, `day ${p.ageDays}`, p.sick ? "sick" : "", p.sleeping ? "asleep" : ""].filter(Boolean).join(" · ");
    card.appendChild(el("p", "mobile-settings-hint", `In ${p.hostName}, last seen ${timeAgo(p.savedAt, this.now())}. ${state}`));
    const stats = el("div", "stats");
    for (const [key, label, cls] of STATS) {
      const row = el("div", "stat-row");
      row.appendChild(el("span", "stat-name", label));
      const track = el("div", "bar-track");
      track.setAttribute("role", "progressbar");
      track.setAttribute("aria-label", label);
      track.setAttribute("aria-valuenow", String(p[key]));
      const fill = el("div", `bar-fill ${cls}`);
      fill.style.width = `${Math.max(0, Math.min(100, Number(p[key])))}%`;
      track.appendChild(fill);
      row.appendChild(track);
      stats.appendChild(row);
    }
    card.appendChild(stats);
    if (p.alive) { card.appendChild(this.button("Bring to phone", () => this.confirmAdopt(p))); }
    return card;
  }
}
