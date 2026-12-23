/**
 * settingsPanel.ts: the phone app's Settings screen. Settings UI is host-owned
 * (the IDEs use their own settings pages); it reuses the webview's styles
 * (field-label, option-row/opt-btn, text-input, action-btn, link-btn).
 */

import { type MobileSettings, SETTING_CHOICES, DISPLAY_KEYS } from "./settings.js";

type Key = keyof MobileSettings;

interface Field {
  key: Key;
  label: string;
  hint?: string;
  /** Labels for choice values (defaults to the value, capitalised). */
  names?: Record<string, string>;
  /** Shown only while Developer mode is enabled. */
  devOnly?: boolean;
}

/**
 * `link`: the IDE link section (a status line and a button), not settings fields.
 * `collapsed`: a dropdown, closed until tapped (less common settings).
 */
const SECTIONS: { title: string; fields: Field[]; link?: boolean; collapsed?: boolean }[] = [
  {
    title: "Display",
    fields: [
      { key: "fontSize", label: "Text size" },
      { key: "petSize", label: "Pet size" },
      { key: "stageHeight", label: "Stage height", names: { extraTall: "Extra tall" } },
      { key: "background", label: "Background" },
      { key: "backgroundOpacity", label: "Background strength" },
      { key: "southernHemisphere", label: "Southern hemisphere seasons", hint: "Summer in December, with a summer Christmas. A kangaroo always uses these." },
      { key: "reducedMotion", label: "Reduce motion", hint: "Draw the pet still, with no walking or effects." },
    ],
  },
  {
    title: "Touch",
    fields: [
      { key: "showStats", label: "Show stat bars", hint: "Bars under your pet. Off: your pet shows what it needs in a thought bubble. Also under Stats in the phone menu." },
      { key: "haptics", label: "Vibration", hint: "A buzz when you pat, feed or clean." },
      { key: "sounds", label: "Sounds" },
      { key: "classicButtons", label: "Classic buttons", hint: "The IDE layout: a grid of buttons and the stat bars, instead of the phone menu and gestures." },
    ],
  },
  {
    title: "Gameplay",
    fields: [
      { key: "enableAttentionCalls", label: "Attention calls", hint: "The pet calls you when it needs care." },
      { key: "afterlifeName", label: "Afterlife name" },
    ],
  },
  {
    title: "Notifications",
    fields: [
      { key: "notifyLowStats", label: "When your pet wants something", hint: "A friendly nudge, and an alert if it gets very hungry, bored or tired. Never more than two a day." },
      { key: "notifyCheckIn", label: "Check-ins", hint: "If you haven’t opened the app for a day or more." },
    ],
  },
  {
    title: "Widget",
    fields: [
      { key: "widgetBackground", label: "Background", names: { scene: "Scenery", dark: "Dark", none: "See-through" }, hint: "Scenery is the same sky and season as the app." },
      { key: "widgetPetSize", label: "Pet size", names: { small: "Smaller", medium: "As in the app", large: "Bigger" } },
      { key: "widgetWalk", label: "Walk about", hint: "Off: your pet stands still in the middle." },
      { key: "widgetSpeed", label: "Walking speed" },
    ],
  },
  {
    title: "IDE link",
    fields: [
      { key: "autoSync", label: "Auto-sync", hint: "When the app opens, and every 2 minutes while it’s open, take the linked IDE pet if you played with it there more recently. Your phone pet is backed up first." },
    ],
    link: true,
  },
  {
    title: "Advanced",
    collapsed: true,
    fields: [
      { key: "enableLevels", label: "Levels", hint: "Trainer and pet levels, XP and daily challenges." },
      { key: "attentionCallRate", label: "How often it calls" },
      { key: "characterPasscode", label: "Character passcode", hint: "Unlocks a secret character for your next hatch." },
    ],
  },
  {
    title: "Developer",
    collapsed: true,
    fields: [
      { key: "devModeEnabled", label: "Developer mode", hint: "Needs the developer passcode too." },
      { key: "developerPasscode", label: "Developer passcode", devOnly: true },
      { key: "devModeAgingMultiplier", label: "Ageing speed (×)", devOnly: true },
      { key: "devModeHealthFloor", label: "Health floor", hint: "The pet can't drop below this. 0 lets it die.", devOnly: true },
      { key: "devModeSocial", label: "Friends and family (preview)", devOnly: true },
      { key: "devModeBossBattle", label: "Boss Battle (preview)", devOnly: true },
      { key: "devModeBossBattleAlways", label: "Boss Battle always available", devOnly: true },
    ],
  },
];

const capitalise = (v: string): string => v.charAt(0).toUpperCase() + v.slice(1);

export interface SettingsPanelOptions {
  get(): MobileSettings;
  /** Persist a change. Display changes reload the page when Settings closes. */
  set(next: MobileSettings): void;
  /** Whether the phone is signed in to the IDE link (for the IDE link section). */
  ideLinked?(): Promise<boolean>;
  /** Open the IDE pets screen, where you sign in and bring a pet over. */
  openIdeLink?(): void;
}

export class SettingsPanel {
  private readonly root: HTMLElement;
  private pendingReload = false;
  /** Collapsed sections the user has opened, kept open across re-renders. */
  private readonly openSections = new Set<string>();

  constructor(private readonly opts: SettingsPanelOptions) {
    this.root = document.createElement("section");
    this.root.id = "mobile-settings";
    this.root.className = "screen mobile-settings hidden";
    this.root.setAttribute("aria-label", "Settings");
    document.body.appendChild(this.root);
  }

  get isOpen(): boolean { return !this.root.classList.contains("hidden"); }

  open(): void {
    this.render();
    this.root.classList.remove("hidden");
    this.root.scrollTop = 0;
  }

  close(): void {
    this.root.classList.add("hidden");
    if (this.pendingReload) { this.pendingReload = false; window.location.reload(); }
  }

  /** Add a "Settings" link under each given element (the Menu links). */
  addEntryAfter(anchor: Element | null): void {
    if (!anchor) { return; }
    const link = document.createElement("button");
    link.className = "link-btn mobile-settings-link";
    link.textContent = "Settings";
    link.addEventListener("click", () => this.open());
    anchor.insertAdjacentElement("afterend", link);
  }

  /** Change one setting from outside the screen (the phone menu's Stats toggle). */
  setSetting<K extends Key>(key: K, value: MobileSettings[K]): void {
    this.update(key, value);
    if (this.isOpen) { this.render(); }
  }

  private update<K extends Key>(key: K, value: MobileSettings[K]): void {
    const next = { ...this.opts.get(), [key]: value };
    if (DISPLAY_KEYS.includes(key)) { this.pendingReload = true; }
    this.opts.set(next);
    if (key === "devModeEnabled") { this.render(); }
  }

  private render(): void {
    const s = this.opts.get();
    this.root.replaceChildren();
    const title = document.createElement("h1");
    title.className = "screen-title";
    title.textContent = "Settings";
    this.root.appendChild(title);

    for (const section of SECTIONS) {
      let parent: HTMLElement = this.root;
      if (section.collapsed) {
        const details = document.createElement("details");
        details.className = "mobile-settings-group";
        details.open = this.openSections.has(section.title);
        details.addEventListener("toggle", () => {
          if (details.open) { this.openSections.add(section.title); } else { this.openSections.delete(section.title); }
        });
        const summary = document.createElement("summary");
        summary.className = "mobile-settings-section";
        summary.textContent = section.title;
        details.appendChild(summary);
        this.root.appendChild(details);
        parent = details;
      } else {
        const h = document.createElement("h2");
        h.className = "mobile-settings-section";
        h.textContent = section.title;
        this.root.appendChild(h);
      }
      if (section.link) { parent.appendChild(this.renderIdeLink()); }
      for (const field of section.fields) {
        if (field.devOnly && !s.devModeEnabled) { continue; }
        parent.appendChild(this.renderField(field, s));
      }
    }

    const note = document.createElement("p");
    note.className = "mobile-settings-note";
    note.textContent = "Display changes apply when you close Settings.";
    this.root.appendChild(note);

    const done = document.createElement("button");
    done.className = "action-btn primary";
    done.textContent = "Done";
    done.addEventListener("click", () => this.close());
    this.root.appendChild(done);
  }

  /** The IDE link: whether it's on, and a button to the IDE pets screen. */
  private renderIdeLink(): HTMLElement {
    const wrap = document.createElement("div");
    wrap.className = "mobile-settings-field";
    const status = document.createElement("p");
    status.className = "mobile-settings-hint";
    status.textContent = "Sign in with GitHub to see your IDE pets here and bring one to the phone. "
      + "In the IDE, turn on the Phone link setting too.";
    wrap.appendChild(status);
    void this.opts.ideLinked?.().then((on) => {
      if (on) { status.textContent = "Signed in: your IDE pets show under IDE pets. Link one there, then Sync under your pet keeps the two in step (whichever you played with last wins). While signed in, your pet doesn't age while the app is closed."; }
    }).catch(() => { /* leave the sign-in text */ });
    const open = document.createElement("button");
    open.className = "action-btn";
    open.textContent = "IDE pets";
    open.addEventListener("click", () => { this.close(); this.opts.openIdeLink?.(); });
    wrap.appendChild(open);
    return wrap;
  }

  private renderField(field: Field, s: MobileSettings): HTMLElement {
    const wrap = document.createElement("div");
    wrap.className = "mobile-settings-field";
    const value = s[field.key];
    const id = `setting-${field.key}`;
    const choices = SETTING_CHOICES[field.key];

    if (typeof value === "boolean") {
      const label = document.createElement("label");
      label.className = "mobile-settings-toggle";
      const box = document.createElement("input");
      box.type = "checkbox";
      box.id = id;
      box.checked = value;
      box.addEventListener("change", () => this.update(field.key, box.checked as never));
      label.append(box, document.createTextNode(" " + field.label));
      wrap.appendChild(label);
    } else {
      const label = document.createElement("label");
      label.className = "field-label";
      label.htmlFor = id;
      label.textContent = field.label;
      wrap.appendChild(label);
      if (choices) {
        const row = document.createElement("div");
        row.className = "option-row";
        row.setAttribute("role", "group");
        for (const choice of choices) {
          const b = document.createElement("button");
          b.className = "opt-btn" + (choice === value ? " selected" : "");
          b.textContent = field.names?.[choice] ?? capitalise(choice);
          b.addEventListener("click", () => {
            row.querySelectorAll(".opt-btn").forEach((o) => o.classList.remove("selected"));
            b.classList.add("selected");
            this.update(field.key, choice as never);
          });
          row.appendChild(b);
        }
        wrap.appendChild(row);
      } else {
        const input = document.createElement("input");
        input.id = id;
        input.className = "text-input";
        const numeric = typeof value === "number";
        input.type = numeric ? "number" : "text";
        if (numeric) { input.inputMode = "numeric"; }
        input.value = String(value);
        input.addEventListener("change", () => {
          if (numeric) {
            const n = Number(input.value);
            if (Number.isFinite(n)) { this.update(field.key, n as never); } else { input.value = String(value); }
          } else {
            this.update(field.key, input.value.trim() as never);
          }
        });
        wrap.appendChild(input);
      }
    }
    if (field.hint) {
      const hint = document.createElement("p");
      hint.className = "mobile-settings-hint";
      hint.textContent = field.hint;
      wrap.appendChild(hint);
    }
    return wrap;
  }
}
