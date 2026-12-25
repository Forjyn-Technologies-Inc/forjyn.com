/** Canonical public site origin (no trailing slash). */
export const siteOrigin = 'https://forjyn.com';

export const defaultSeo = {
	title: 'Forjyn Deal Flow for Startups & Investors',
	description:
		'Forjyn is an intelligent deal flow platform connecting startups, investors, and ecosystem partners for discovery, due diligence, and fundraising.',
	themeColor: '#0B1020',
	/** Prefer PNG for social crawlers that do not handle SVG well. */
	ogImagePath: '/web-app-manifest-512x512.png',
	ogImageAlt: 'Forjyn Technologies logo',
	ogImageWidth: 512,
	ogImageHeight: 512,
	twitterHandle: undefined as string | undefined,
	/** E-E-A-T / freshness signals (ISO date). */
	authorName: 'Forjyn Technologies',
	authorCredentials:
		'Forjyn Technologies Inc. provides software and information-management tools for startups, investors, and ecosystem partners.',
	datePublished: '2026-07-23',
	dateModified: '2026-07-23',
} as const;

/** Build an absolute URL from a site path. */
export function absoluteUrl(path = '/'): string {
	if (path.startsWith('http://') || path.startsWith('https://')) {
		return path;
	}
	const normalized = path.startsWith('/') ? path : `/${path}`;
	return `${siteOrigin}${normalized}`;
}

/** Parse display dates from legal frontmatter (e.g. "July 27, 2026") to ISO YYYY-MM-DD. */
export function parseDisplayDateToIso(display: string): string | undefined {
	const parsed = Date.parse(display);
	if (Number.isNaN(parsed)) return undefined;
	return new Date(parsed).toISOString().slice(0, 10);
}

export function toCanonicalPath(pathname: string): string {
	if (pathname === '/' || pathname === '') return '/';
	const withLeading = pathname.startsWith('/') ? pathname : `/${pathname}`;
	const withoutTrailing = withLeading.replace(/\/+$/, '');
	const lastSegment = withoutTrailing.split('/').pop() ?? '';
	if (lastSegment.includes('.')) {
		return withoutTrailing === '' ? '/' : withoutTrailing;
	}
	return withoutTrailing === '' ? '/' : `${withoutTrailing}/`;
}

export const organizationJsonLd = {
	'@context': 'https://schema.org',
	'@type': 'Organization',
	name: 'Forjyn Technologies Inc.',
	url: siteOrigin,
	logo: absoluteUrl('/web-app-manifest-192x192.png'),
	email: 'info@forjyn.com',
	sameAs: ['https://www.linkedin.com/company/forjyn'] as const,
	description: defaultSeo.description,
} as const;

export const websiteJsonLd = {
	'@context': 'https://schema.org',
	'@type': 'WebSite',
	name: 'Forjyn Technologies',
	url: siteOrigin,
	description: defaultSeo.description,
	publisher: {
		'@type': 'Organization',
		name: 'Forjyn Technologies Inc.',
		url: siteOrigin,
	},
} as const;

/** Build WebPage JSON-LD with author + freshness for E-E-A-T / AI parsers. */
export function buildWebPageJsonLd(input: {
	name: string;
	description: string;
	url: string;
	datePublished?: string;
	dateModified?: string;
}) {
	const datePublished = input.datePublished ?? defaultSeo.datePublished;
	const dateModified = input.dateModified ?? defaultSeo.dateModified;
	return {
		'@context': 'https://schema.org',
		'@type': 'WebPage',
		name: input.name,
		description: input.description,
		url: input.url,
		inLanguage: 'en-CA',
		isPartOf: {
			'@type': 'WebSite',
			name: 'Forjyn Technologies',
			url: siteOrigin,
		},
		author: {
			'@type': 'Organization',
			name: defaultSeo.authorName,
			url: siteOrigin,
			description: defaultSeo.authorCredentials,
		},
		publisher: {
			'@type': 'Organization',
			name: 'Forjyn Technologies Inc.',
			url: siteOrigin,
			logo: {
				'@type': 'ImageObject',
				url: absoluteUrl('/web-app-manifest-192x192.png'),
			},
		},
		datePublished,
		dateModified,
	} as const;
}

