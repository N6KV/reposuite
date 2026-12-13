import * as fs from "fs";
import * as process from "process";
import logger from "./logger.js";

/**
 * GitHub token management.
 *
 * Tokens are collected from (in order):
 *   1. `GITHUB_TOKENS` – comma/newline separated list
 *   2. `GITHUB_TOKEN`  – a single token
 *   3. the token file at `ENVPATH` (default `./token.env`), one token per line
 *
 * Every token is validated against `/rate_limit` (which does not consume quota).
 * Running without any token is allowed: REST widgets then work with GitHub's
 * unauthenticated limit (60 requests/hour) and GraphQL widgets show a helpful
 * error card.
 */
const envFilePath = process.env.ENVPATH || "./token.env";

const savedTokens: string[] = [];
let index = 0;

// Tokens that hit rate limit are cooled down for 15 minutes (legacy /svg endpoint).
const COOLDOWN_MS = 15 * 60 * 1000;
const exhaustedUntil = new Map<string, number>();

const collectTokens = (): string[] => {
  const raw: string[] = [];
  if (process.env.GITHUB_TOKENS) raw.push(...process.env.GITHUB_TOKENS.split(/[\s,]+/));
  if (process.env.GITHUB_TOKEN) raw.push(process.env.GITHUB_TOKEN);
  if (fs.existsSync(envFilePath)) raw.push(...fs.readFileSync(envFilePath).toString().split(/\r?\n/));
  return [...new Set(raw.map((t) => t.trim()).filter((t) => t && !t.startsWith("#")))];
};

const isUsable = async (token: string) => {
  try {
    const res = await fetch("https://api.github.com/rate_limit", {
      headers: { Authorization: `Bearer ${token}`, "User-Agent": "RepoSuite" },
      signal: AbortSignal.timeout(10000),
    });
    return res.ok;
  } catch {
    return false;
  }
};

export const initTokenFromEnv = async () => {
  const candidates = collectTokens();
  for (const token of candidates) {
    if (await isUsable(token)) {
      savedTokens.push(token);
    } else {
      logger.error(`Token ${token.slice(0, 8)}...${token.slice(-4)} is unusable`);
    }
  }
  if (savedTokens.length === 0) {
    logger.warn(
      "No usable GitHub token configured – running unauthenticated (60 req/h, GraphQL widgets disabled). " +
        "Set GITHUB_TOKEN or create token.env."
    );
  } else {
    logger.info(`Usable token amount: ${savedTokens.length}`);
  }
};

export const getTokens = (): string[] => savedTokens;

// Mark a token as rate-limited so it is skipped for COOLDOWN_MS.
export const markTokenExhausted = (token: string) => {
  if (!token) return;
  exhaustedUntil.set(token, Date.now() + COOLDOWN_MS);
  logger.warn(`Token ${token.slice(0, 8)}... rate-limited, cooling down for ${COOLDOWN_MS / 60000}m`);
};

// Get the next available token, skipping rate-limited ones.
// Returns "" when running unauthenticated and null if all tokens are exhausted.
export const getNextToken = (): string | null => {
  if (savedTokens.length === 0) return "";
  const now = Date.now();
  for (let i = 0; i < savedTokens.length; i++) {
    index = (index + 1) % savedTokens.length;
    const token = savedTokens[index];
    const until = exhaustedUntil.get(token);
    if (!until || now >= until) {
      if (until) exhaustedUntil.delete(token);
      return token;
    }
  }
  return null;
};
