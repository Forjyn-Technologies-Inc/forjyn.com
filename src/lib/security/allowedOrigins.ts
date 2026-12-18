import type { EnvBag } from '../config';

/** Production site origins (explicit list — no wildcard subdomains). */
const DEFAULT_PRODUCTION_ORIGINS = [
	'https://forjyn.com',
	'https://www.forjyn.com',
] as const;

/** Local dev / wrangler preview (omitted from production unless configured). */
const DEFAULT_LOCAL_ORIGINS = [
	'http://localhost:4321',
	'http://127.0.0.1:4321',
	'http://localhost:8787',
	'http://127.0.0.1:8787',
] as const;

function asString(value: unknown): string | undefined {
	return typeof value === 'string' ? value : undefined;
}

function readAllowedOriginsRaw(runtimeEnv?: EnvBag): string | undefined {
	return (
		asString(runtimeEnv?.ALLOWED_ORIGINS) ??
		(typeof import.meta !== 'undefined'
			? asString((import.meta.env as EnvBag).ALLOWED_ORIGINS)
			: undefined) ??
		(typeof process !== 'undefined' ? asString(process.env.ALLOWED_ORIGINS) : undefined)
	);
}

function parseOriginList(raw: string): string[] {
	return raw
		.split(',')
		.map((part) => part.trim())
		.filter(Boolean);
}

function isHttpOrigin(value: string): boolean {
	try {
		const url = new URL(value);
		return url.protocol === 'https:' || url.protocol === 'http:';
	} catch {
		return false;
	}
}

/**
 * Origins permitted for `Origin` checks on POST /api/contact.
 * Set Worker var `ALLOWED_ORIGINS` (comma-separated) to override defaults.
 * Include workers.dev preview URLs only when staging — never rely on implicit defaults.
 */
export function getAllowedOrigins(runtimeEnv?: EnvBag): ReadonlySet<string> {
	const explicit = readAllowedOriginsRaw(runtimeEnv);
	if (explicit) {
		const origins = parseOriginList(explicit).filter(isHttpOrigin);
		return new Set(origins);
	}

	const set = new Set<string>(DEFAULT_PRODUCTION_ORIGINS);
	const includeLocal =
		typeof import.meta !== 'undefined' && (import.meta.env as { DEV?: boolean }).DEV === true;
	if (includeLocal) {
		for (const origin of DEFAULT_LOCAL_ORIGINS) set.add(origin);
	}
	return set;
}

/** Hostnames for Turnstile siteverify (`hostname` claim), derived from allowed origins. */
export function getAllowedTurnstileHostnames(runtimeEnv?: EnvBag): ReadonlySet<string> {
	const hostnames = new Set<string>();
	for (const origin of getAllowedOrigins(runtimeEnv)) {
		try {
			hostnames.add(new URL(origin).hostname);
		} catch {
			// skip invalid entries
		}
	}
	if (hostnames.size === 0) {
		for (const origin of DEFAULT_PRODUCTION_ORIGINS) {
			hostnames.add(new URL(origin).hostname);
		}
	}
	return hostnames;
}

export function isAllowedRequestOrigin(origin: string | null, runtimeEnv?: EnvBag): boolean {
	if (!origin) return false;
	return getAllowedOrigins(runtimeEnv).has(origin);
}