#!/usr/bin/env node
/**
 * Creates/updates a Cloudflare WAF custom rule so AI answer-engine crawlers can
 * read marketing HTML (GET/HEAD) without tripping managed WAF — without weakening
 * POST /api/contact (Turnstile, origin allowlist, and rate limits stay enforced).
 *
 * Security scope:
 * - Only GET/HEAD (crawl/index), never POST/PUT/PATCH/DELETE.
 * - Never matches /api/* (contact API and other endpoints keep full protection).
 * - Skips managed/custom firewall phases for matching crawlers only — does NOT skip
 *   rate limiting products (contact abuse protection must remain active).
 *
 * Verify live rule (dashboard):
 *   Security → WAF → Custom rules → "Allow AI search crawlers (SEO/AEO) — read-only"
 *   Expression should include request method GET/HEAD, path not /api/, and bot UAs.
 *   Confirm rate limiting rules still apply to POST /api/contact (Security → WAF → Rate limiting).
 *
 * Also disable Security → Bots → Bot Fight Mode → “Block AI Bots” on Free plan
 * (that toggle returns 403 before narrow skip rules can help read-only crawlers).
 *
 * Requires API token with Zone → Firewall Services → Edit:
 *   export CLOUDFLARE_API_TOKEN=...
 *   export CLOUDFLARE_ZONE_ID=...  # optional; defaults to forjyn.com zone id below
 */
const ZONE_ID = process.env.CLOUDFLARE_ZONE_ID || 'f427c1fa926c8138da19f8ac0aefd229';
const TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const RULE_DESCRIPTION = 'Allow AI search crawlers (SEO/AEO) — read-only';

const CRAWLER_UA =
	'(http.user_agent contains "GPTBot") or (http.user_agent contains "ClaudeBot") or ' +
	'(http.user_agent contains "PerplexityBot") or (http.user_agent contains "OAI-SearchBot")';

/** Read-only HTML/assets for AEO/SEO; APIs and mutating methods stay fully protected. */
const EXPRESSION =
	`(http.request.method in {"GET" "HEAD"}) and ` +
	`(not starts_with(http.request.uri.path, "/api/")) and (${CRAWLER_UA})`;

/** Firewall skip only — never include rateLimit (preserves POST /api/contact throttling). */
const SKIP_PHASES = ['http_request_firewall_managed', 'http_request_sbfm', 'http_request_firewall_custom'];

const SKIP_PRODUCTS = ['bic', 'hot', 'securityLevel', 'uaBlock', 'waf', 'zoneLockdown'];

if (!TOKEN) {
	console.error('Missing CLOUDFLARE_API_TOKEN. Create a token with Zone WAF Edit, then re-run.');
	process.exit(1);
}

async function api(path, opts = {}) {
	const res = await fetch(`https://api.cloudflare.com/client/v4${path}`, {
		...opts,
		headers: {
			Authorization: `Bearer ${TOKEN}`,
			'Content-Type': 'application/json',
			...(opts.headers || {}),
		},
	});
	const body = await res.json();
	if (!body.success) {
		const err = new Error(JSON.stringify(body.errors || body, null, 2));
		err.status = res.status;
		throw err;
	}
	return body.result;
}

function buildRulePayload() {
	return {
		description: RULE_DESCRIPTION,
		expression: EXPRESSION,
		action: 'skip',
		action_parameters: {
			ruleset: 'current',
			phases: SKIP_PHASES,
			products: SKIP_PRODUCTS,
		},
		logging: { enabled: true },
		enabled: true,
		position: { index: 1 },
	};
}

async function main() {
	const phase = 'http_request_firewall_custom';
	let entry;
	try {
		entry = await api(`/zones/${ZONE_ID}/rulesets/phases/${phase}/entrypoint`);
	} catch (e) {
		if (e.status === 404) {
			entry = await api(`/zones/${ZONE_ID}/rulesets`, {
				method: 'POST',
				body: JSON.stringify({
					name: 'default',
					kind: 'zone',
					phase,
					rules: [buildRulePayload()],
				}),
			});
			console.log('Created entry point ruleset with read-only AI crawler skip rule:', entry.id);
			logVerificationHint();
			return;
		}
		throw e;
	}

	const existing = (entry.rules || []).find((r) => r.description === RULE_DESCRIPTION);
	const rulePayload = buildRulePayload();

	if (existing) {
		await api(`/zones/${ZONE_ID}/rulesets/${entry.id}/rules/${existing.id}`, {
			method: 'PATCH',
			body: JSON.stringify(rulePayload),
		});
		console.log('Updated read-only AI crawler skip rule:', existing.id);
	} else {
		const created = await api(`/zones/${ZONE_ID}/rulesets/${entry.id}/rules`, {
			method: 'POST',
			body: JSON.stringify(rulePayload),
		});
		console.log('Created read-only AI crawler skip rule:', created.id);
	}
	logVerificationHint();
}

function logVerificationHint() {
	console.log(`
Verification (no SEO/AEO regression):
  • public/robots.txt still Allow: / for GPTBot, ClaudeBot, PerplexityBot, OAI-SearchBot
  • This rule only skips WAF for GET/HEAD outside /api/ — POST /api/contact unchanged
  • Dashboard: Security → WAF → Custom rules → "${RULE_DESCRIPTION}"
`);
}

main().catch((err) => {
	console.error(err.message || err);
	process.exit(1);
});