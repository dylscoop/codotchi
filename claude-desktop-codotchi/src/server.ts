/**
 * server.ts — MCP server entry point for Codotchi on Claude Desktop.
 *
 * Runs over stdio (the transport Claude Desktop uses for bundled `.mcpb` node
 * servers). Registers a set of tools that mutate/read the pet and return it
 * as ASCII art text.
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

import { readConfig } from "./state.js";
import * as tools from "./tools.js";
import type { ToolPayload } from "./tools.js";

const cfg = readConfig();

/** Friends, marriage and generations are a dev-mode preview: the tools only register with CODOTCHI_DEV_SOCIAL=1. */
const SOCIAL_PREVIEW = process.env.CODOTCHI_DEV_SOCIAL === "1";

const INSTRUCTIONS = [
  "This server hosts 'codotchi', a Tamagotchi-style virtual pet that lives in the chat.",
  "Call the `codotchi` tool whenever the user asks to see, check on, or interact with their pet — it shows an ASCII-art view of your pet.",
  "To keep the pet happy while you work, call `codotchi_activity` roughly once per turn as you help the user (it is cheap and grants the pet a small reward).",
  "Use `codotchi_feed`, `codotchi_pat`, `codotchi_sleep`, `codotchi_clean`, and `codotchi_medicine` when the user asks to care for the pet.",
  ...(SOCIAL_PREVIEW ? ["When a friend pet is visiting, `codotchi_playfriend` and `codotchi_gift` / `codotchi_gift_item` build friendship and `codotchi_goodbye` ends the visit; `codotchi_accept` / `codotchi_decline` answer a marriage proposal. `codotchi_friend` shows the pet's friends and partner. `codotchi_items` lists the pet's items and `codotchi_use` uses one."] : []),
].join(" ");

const server = new McpServer(
  { name: "codotchi-desktop", version: "2.45.0" },
  { instructions: INSTRUCTIONS },
);

// ── Tools ───────────────────────────────────────────────────────────────────
function toResult(p: ToolPayload) {
  return {
    content: [{ type: "text" as const, text: p.asciiArt }],
    structuredContent: p as unknown as Record<string, unknown>,
  };
}

function registerPetTool(
  name: string,
  title: string,
  description: string,
  handler: () => ToolPayload,
): void {
  server.registerTool(name, { title, description }, async () => toResult(handler()));
}

registerPetTool("codotchi", "Show codotchi", "Show your codotchi pet as ASCII art.", () => tools.show(cfg));
registerPetTool("codotchi_feed", "Feed codotchi", "Feed your codotchi a meal.", () => tools.feed(cfg));
registerPetTool("codotchi_pat", "Pat codotchi", "Pat your codotchi to raise happiness and discipline.", () => tools.petAction(cfg));
registerPetTool("codotchi_play", "Play with codotchi", "Play with your codotchi (answers its \"play with me\" calls).", () => tools.playAction(cfg));
registerPetTool("codotchi_snack", "Give a snack", "Give your codotchi a snack (too many in a row make it sick).", () => tools.snack(cfg));
registerPetTool("codotchi_sleep", "Toggle sleep", "Put your codotchi to sleep, or wake it if it is already sleeping.", () => tools.sleepToggle(cfg));
registerPetTool("codotchi_clean", "Clean up", "Clean up after your codotchi.", () => tools.clean(cfg));
registerPetTool("codotchi_medicine", "Give medicine", "Give your codotchi medicine when it is sick.", () => tools.medicine(cfg));
if (SOCIAL_PREVIEW) {
registerPetTool("codotchi_friend", "Friends and family", "Show your codotchi's friend, partner, heir egg and any marriage proposal.", () => tools.show(cfg));
registerPetTool("codotchi_playfriend", "Play with the visiting friend", "Play with the friend pet visiting your codotchi (once per visit).", () => tools.socialAction(cfg, "playfriend"));
registerPetTool("codotchi_gift", "Give the friend a gift", "Give the visiting friend pet the pet's oldest item (once per visit). Use codotchi_gift_item to choose which.", () => tools.socialAction(cfg, "gift"));
server.registerTool("codotchi_gift_item", {
  title: "Give the friend an item",
  description: "Give the visiting friend pet one of your codotchi's items (once per visit). codotchi_items lists them.",
  inputSchema: { item: z.string().describe("Item id, e.g. apple, ball, plant") },
}, async ({ item }) => toResult(tools.socialAction(cfg, "gift", item)));
registerPetTool("codotchi_goodbye", "Say goodbye to the friend", "Wave goodbye to the visiting friend pet, ending the visit early.", () => tools.socialAction(cfg, "goodbye"));
registerPetTool("codotchi_accept", "Accept proposal", "Accept a marriage proposal; the married pet leaves an heir egg.", () => tools.socialAction(cfg, "accept"));
registerPetTool("codotchi_decline", "Decline proposal", "Turn down a marriage proposal for now.", () => tools.socialAction(cfg, "decline"));
}
registerPetTool("codotchi_items", "Show items", "List your codotchi's items and its floor decorations.", () => tools.items(cfg));
server.registerTool("codotchi_use", {
  title: "Use an item",
  description: "Use one of your codotchi's items: food, medicine, toys or decorations.",
  inputSchema: { item: z.string().describe("Item ID, e.g. apple, ball, plant") },
}, async ({ item }) => toResult(tools.useItemAction(cfg, item)));
registerPetTool("codotchi_shop", "Show Codotchi Shop", "List items, their Scoop Coin prices and the current balance.", () => tools.shop(cfg));
server.registerTool("codotchi_buy", {
  title: "Buy an item",
  description: "Spend Scoop Coins on one item from the Codotchi Shop.",
  inputSchema: { item: z.string().describe("Shop item ID from codotchi_shop") },
}, async ({ item }) => toResult(tools.buy(cfg, item)));
// The companion (Stugotchi's cat) is always on, not part of the social preview
registerPetTool("codotchi_petcat", "Pet the cat", "Pet the companion cat that lives with Stugotchi: both of them get happier.", () => tools.petCompanionAction(cfg));
registerPetTool("codotchi_activity", "Register activity", "Register chat/coding activity so the pet stays happy. Call this ~once per turn while working.", () => tools.activity(cfg));

// ── Connect ─────────────────────────────────────────────────────────────────
async function main(): Promise<void> {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  // stdout is reserved for the JSON-RPC transport — log to stderr only.
  console.error("[codotchi-desktop] fatal:", err);
  process.exit(1);
});
