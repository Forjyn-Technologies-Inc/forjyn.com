/**
 * Cloudflare _redirects are not applied when the Worker handles the request.
 * Slashless URLs hit Astro trailing-slash normalization before asset redirects.
 * Inject exact-path 301s from public/_redirects (sources without a trailing slash).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const redirectsPath = path.join(root, 'public', '_redirects');
const entryPath = path.join(root, 'dist', 'server', 'entry.mjs');

const raw = readFileSync(redirectsPath, 'utf8');
/** @type {Record<string, string>} */
const slashless = {};

for (const line of raw.split('\n')) {
	const trimmed = line.trim();
	if (!trimmed || trimmed.startsWith('#')) continue;
	const parts = trimmed.split(/\s+/);
	if (parts.length < 2) continue;
	const [source, destination, code = '301'] = parts;
	if (code !== '301') continue;
	if (source === '/' || source.endsWith('/')) continue;
	slashless[source] = destination;
}

if (Object.keys(slashless).length === 0) {
	console.warn('[inject-legacy-redirects] No slashless 301 rules found; skipping.');
	process.exit(0);
}

const marker = 'async function handle(request, env, context) {';
const injection = `const __legacySlashlessRedirects = ${JSON.stringify(slashless)};
	const __reqUrl = new URL(request.url);
	const __legacyPath = __reqUrl.pathname;
	if (Object.hasOwn(__legacySlashlessRedirects, __legacyPath)) {
		return Response.redirect(new URL(__legacySlashlessRedirects[__legacyPath], request.url), 301);
	}
	const __shouldAddTrailingSlash = (pathname) => {
		if (pathname === '/' || pathname.endsWith('/')) return false;
		if (pathname.startsWith('/api') || pathname.startsWith('/_astro/')) return false;
		const last = pathname.split('/').pop() ?? '';
		if (last.includes('.')) return false;
		return true;
	};
	if (__shouldAddTrailingSlash(__legacyPath)) {
		const __dest = new URL(__reqUrl);
		__dest.pathname = \`\${__legacyPath}/\`;
		return Response.redirect(__dest, 301);
	}
	`;

let entry = readFileSync(entryPath, 'utf8');
if (!entry.includes(marker)) {
	console.error('[inject-legacy-redirects] Could not find handle() in', entryPath);
	process.exit(1);
}
if (entry.includes('__legacySlashlessRedirects')) {
	if (entry.includes('__shouldAddTrailingSlash')) {
		console.log('[inject-legacy-redirects] Already injected; skipping.');
		process.exit(0);
	}
	// Upgrade older injections that only had legacy path redirects.
	const legacyOnly = /if \(Object\.hasOwn\(__legacySlashlessRedirects, __legacyPath\)\) \{\n\t\treturn Response\.redirect\(new URL\(__legacySlashlessRedirects\[[^\]]+\], request\.url\), 301\);\n\t\}\n\t/;
	if (!legacyOnly.test(entry)) {
		console.error('[inject-legacy-redirects] Legacy block found but could not append trailing-slash redirect.');
		process.exit(1);
	}
	entry = entry.replace(
		legacyOnly,
		`if (Object.hasOwn(__legacySlashlessRedirects, __legacyPath)) {
		return Response.redirect(new URL(__legacySlashlessRedirects[__legacyPath], request.url), 301);
	}
	const __shouldAddTrailingSlash = (pathname) => {
		if (pathname === '/' || pathname.endsWith('/')) return false;
		if (pathname.startsWith('/api') || pathname.startsWith('/_astro/')) return false;
		const last = pathname.split('/').pop() ?? '';
		if (last.includes('.')) return false;
		return true;
	};
	if (__shouldAddTrailingSlash(__legacyPath)) {
		const __dest = new URL(__reqUrl);
		__dest.pathname = \`\${__legacyPath}/\`;
		return Response.redirect(__dest, 301);
	}
	`,
	);
	writeFileSync(entryPath, entry);
	console.log('[inject-legacy-redirects] Appended trailing-slash enforcement to existing worker injection.');
	process.exit(0);
}

entry = entry.replace(marker, marker + '\n' + injection);
writeFileSync(entryPath, entry);
console.log(
	`[inject-legacy-redirects] Injected ${Object.keys(slashless).length} slashless redirect(s) and trailing-slash enforcement into worker handle().`,
);