import { Actor, log } from 'apify';

const API_URL = 'https://api.gleif.org/api/v1/lei-records';

function cleanText(value) {
    if (value === null || value === undefined) return '';
    return String(value).replace(/\s+/g, ' ').trim();
}

function normalizeDate(raw) {
    const s = cleanText(raw);
    return s ? s.slice(0, 10) : 'Unknown';
}

async function fetchJsonWithRetry(url, maxRetries = 3) {
    let lastError = null;
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            const response = await fetch(url, {
                method: 'GET',
                headers: {
                    Accept: 'application/vnd.api+json',
                    'User-Agent': 'b2bdataforge-gleif-kyb-mcp/0.1 (+https://apify.com/b2bdataforge)',
                },
            });
            if (response.status === 429 || response.status >= 500) {
                const waitMs = 1000 * attempt * attempt;
                log.warning(`GLEIF API returned HTTP ${response.status}. Retrying in ${waitMs}ms (${attempt}/${maxRetries}).`);
                await new Promise((r) => setTimeout(r, waitMs));
                continue;
            }
            if (!response.ok) {
                const text = await response.text().catch(() => '');
                throw new Error(`GLEIF API HTTP ${response.status}: ${text.slice(0, 400)}`);
            }
            return await response.json();
        } catch (err) {
            lastError = err;
            if (attempt < maxRetries) {
                await new Promise((r) => setTimeout(r, 800 * attempt));
            }
        }
    }
    throw lastError || new Error('Failed to fetch from GLEIF API after retries.');
}

await Actor.init();

const startedAt = Date.now();
const input = (await Actor.getInput()) || {};

const searchQuery = cleanText(input.searchQuery);
const country = cleanText(input.country).toUpperCase();
const entityStatus = cleanText(input.entityStatus) || 'ACTIVE';
const registrationStatus = cleanText(input.registrationStatus) || 'ALL';
const maxItems = Math.min(Math.max(Number(input.maxItems) || 50, 1), 5000);

log.info('Starting GLEIF LEI KYB extraction.', {
    searchQuery: searchQuery || null,
    country: country || null,
    entityStatus,
    registrationStatus,
    maxItems,
});

let pageNumber = 1;
let totalSaved = 0;
let totalMatching = 0;
let requestsMade = 0;
const seenLeis = new Set();

while (totalSaved < maxItems) {
    const remaining = maxItems - totalSaved;
    const pageSize = Math.min(200, remaining);

    const params = new URLSearchParams();
    params.set('page[size]', String(pageSize));
    params.set('page[number]', String(pageNumber));
    if (searchQuery) params.set('filter[fulltext]', searchQuery);
    if (/^[A-Z]{2}$/.test(country)) params.set('filter[entity.legalAddress.country]', country);
    if (entityStatus === 'ACTIVE' || entityStatus === 'INACTIVE') {
        params.set('filter[entity.status]', entityStatus);
    }
    if (registrationStatus && registrationStatus !== 'ALL') {
        params.set('filter[registration.status]', registrationStatus);
    }

    const requestUrl = `${API_URL}?${params.toString()}`;
    requestsMade += 1;

    const payload = await fetchJsonWithRetry(requestUrl);
    totalMatching = Number(payload?.meta?.pagination?.total || 0);
    const records = Array.isArray(payload?.data) ? payload.data : [];
    if (records.length === 0) break;

    const batch = [];
    for (const rec of records) {
        if (totalSaved + batch.length >= maxItems) break;
        const attrs = rec?.attributes || {};
        const ent = attrs?.entity || {};
        const reg = attrs?.registration || {};
        const legalAddr = ent?.legalAddress || {};
        const hqAddr = ent?.headquartersAddress || {};

        const lei = cleanText(attrs.lei || rec?.id);
        if (!lei || seenLeis.has(lei)) continue;
        seenLeis.add(lei);

        const addrCountry = cleanText(legalAddr.country || hqAddr.country).toUpperCase() || 'N/A';
        const addrCity = cleanText(hqAddr.city || legalAddr.city) || 'Not specified';

        batch.push({
            lei,
            legalName: cleanText(ent?.legalName?.name) || 'Unknown Entity',
            entityStatus: cleanText(ent.status) || 'ACTIVE',
            registrationStatus: cleanText(reg.status) || 'ISSUED',
            jurisdiction: cleanText(ent.jurisdiction) || addrCountry,
            country: addrCountry,
            city: addrCity,
            lastUpdateDate: normalizeDate(reg.lastUpdateDate),
            gleifUrl: `https://search.gleif.org/#/record/${encodeURIComponent(lei)}`,
            category: cleanText(ent.category) || null,
            legalFormCode: cleanText(ent?.legalForm?.id) || null,
            registeredAs: cleanText(ent.registeredAs) || null,
            registrationAuthorityId: cleanText(ent?.registeredAt?.id) || null,
            legalAddressLine: Array.isArray(legalAddr.addressLines) ? cleanText(legalAddr.addressLines.join(', ')) || null : null,
            hqAddressLine: Array.isArray(hqAddr.addressLines) ? cleanText(hqAddr.addressLines.join(', ')) || null : null,
            postalCode: cleanText(hqAddr.postalCode || legalAddr.postalCode) || null,
            initialRegistrationDate: normalizeDate(reg.initialRegistrationDate),
            nextRenewalDate: normalizeDate(reg.nextRenewalDate),
            corroborationLevel: cleanText(reg.corroborationLevel) || null,
            scrapedAt: new Date().toISOString(),
        });
    }

    if (batch.length > 0) {
        await Actor.pushData(batch);
        totalSaved += batch.length;
    }

    const lastPage = Number(payload?.meta?.pagination?.lastPage || 0);
    if (records.length < pageSize || (lastPage > 0 && pageNumber >= lastPage)) break;
    pageNumber += 1;
}

const metrics = {
    itemsSaved: totalSaved,
    totalMatchingRecords: totalMatching,
    requestsMade,
    durationMs: Date.now() - startedAt,
    filtersApplied: {
        searchQuery: searchQuery || null,
        country: country || null,
        entityStatus,
        registrationStatus,
    },
};

await Actor.setValue('RUN_METRICS', metrics);
log.info('GLEIF LEI KYB extraction completed.', metrics);

await Actor.exit();
