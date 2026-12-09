import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const [ref, resultFile] = process.argv.slice(2);
const file = "leaderboard/withdrawn.json";
const { entry } = JSON.parse(readFileSync(resultFile, "utf8"));
const username = (entry.username ?? entry.githubUsername).toLowerCase();
const key = createHash("sha256").update(`${username}:${entry.spawnedAt}`).digest("hex");
const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
const exists = git("ls-tree", "--name-only", ref, "--", file).trim() !== "";
const withdrawn = exists ? JSON.parse(git("show", `${ref}:${file}`)) : [];
console.log(withdrawn.includes(key) ? "true" : "false");
