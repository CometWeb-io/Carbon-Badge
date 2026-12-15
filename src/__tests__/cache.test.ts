/**
 * Tests for localStorage caching layer (cache.ts) — schema v9
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
    getCached,
    getFreshCached,
    isCacheValid,
    setCache,
    clearExpired,
    buildCacheKey,
    resetCleanupFlag,
    __CACHE_INDEX_KEY,
} from '../cache';
import type { BadgeData } from '../types';
import { BADGE_CACHE_SCHEMA } from '../types';

const mockData: BadgeData = {
    url: 'https://example.com',
    publicId: null,
    co2Grams: 0.23,
    score: 'B',
    cleanerThan: 72,
    pageWeightKb: 480,
    greenHost: false,
    originMatched: null,
    timestamp: Date.now(),
    status: 'ready',
    source: 'api',
    formulaId: 'cometweb_scan_transfer_v2',
    scoreModelId: 'carbon-badge-bands-v1',
    measurementMethod: 'http_simple',
    measuredAt: null,
    validUntil: null,
    evidenceUrl: null,
};

const key = buildCacheKey({
    canonicalUrl: 'https://example.com',
    snapshotId: null,
    mode: 'api',
    apiUrl: 'https://app.cometweb.io/api',
    greenHost: false,
});

function makeLocalStorageMock() {
    let store: Record<string, string> = {};
    return {
        getItem: (k: string) => store[k] ?? null,
        setItem: (k: string, v: string) => {
            store[k] = v;
        },
        removeItem: (k: string) => {
            delete store[k];
        },
        clear: () => {
            store = {};
        },
        get length() {
            return Object.keys(store).length;
        },
        key: (i: number) => Object.keys(store)[i] ?? null,
    };
}

beforeEach(() => {
    resetCleanupFlag();
    vi.stubGlobal('localStorage', makeLocalStorageMock());
});

describe('buildCacheKey', () => {
    it('uses the owned cometweb namespace', () => {
        expect(key.startsWith('cometweb:carbon-badge:v9:')).toBe(true);
    });

    it('does not reuse a v6 entry with a formerly mislabeled scan source', () => {
        const oldKey = key.replace(':v9:', ':v8:');
        localStorage.setItem(oldKey, JSON.stringify({
            data: { ...mockData, source: 'published_snapshot' },
            ts: Date.now(),
            expiresAt: Date.now() + 60_000,
            schema: 6,
        }));

        expect(getFreshCached(key)).toBeNull();
        clearExpired();
        expect(localStorage.getItem(oldKey)).toBeNull();
    });

    it('changes when mode or green-host changes', () => {
        const a = buildCacheKey({
            canonicalUrl: 'https://example.com',
            snapshotId: null,
            mode: 'api',
            apiUrl: 'https://app.cometweb.io/api',
            greenHost: false,
        });
        const b = buildCacheKey({
            canonicalUrl: 'https://example.com',
            snapshotId: null,
            mode: 'estimate',
            apiUrl: 'https://app.cometweb.io/api',
            greenHost: false,
        });
        expect(a).not.toBe(b);
    });
});

describe('setCache / getCached', () => {
    it('stores and retrieves data for a key', () => {
        setCache(key, mockData, 720);
        expect(getCached(key)).toEqual(mockData);
    });

    it('omits proof URLs from non-published storage without changing the network result', () => {
        const data = { ...mockData, evidenceUrl: 'https://cometweb.io/carbon-badge/abcdef' };
        setCache(key, data, 720);
        expect(JSON.parse(localStorage.getItem(key)!).data).toEqual({ ...data, evidenceUrl: null });
        expect(getFreshCached(key)).toMatchObject({ co2Grams: 0.23, score: 'B', evidenceUrl: null });
        expect(data.evidenceUrl).toBe('https://cometweb.io/carbon-badge/abcdef');
    });

    it('tracks keys in the owned index', () => {
        setCache(key, mockData, 720);
        const index = JSON.parse(localStorage.getItem(__CACHE_INDEX_KEY)!);
        expect(index).toContain(key);
    });

    it('returns null for a key not in cache', () => {
        expect(getCached('cometweb:carbon-badge:v4:missing')).toBeNull();
    });

    it('returns null when localStorage contains malformed JSON', () => {
        localStorage.setItem(key, 'not-json{');
        expect(getCached(key)).toBeNull();
    });

    it('strips verified from host-controlled cache entries', () => {
        setCache(key, { ...mockData, originMatched: true }, 720);
        expect(getCached(key)?.originMatched).toBe(null);
        expect(getFreshCached(key)?.originMatched).toBe(null);
    });

    it('does not store or reuse a published snapshot whose consent may be revoked', () => {
        const published = { ...mockData, source: 'published_snapshot' as const };
        setCache(key, published, 720);
        expect(localStorage.getItem(key)).toBeNull();

        localStorage.setItem(key, JSON.stringify({
            data: published,
            ts: Date.now(),
            expiresAt: Date.now() + 60_000,
            schema: BADGE_CACHE_SCHEMA,
        }));
        localStorage.setItem(__CACHE_INDEX_KEY, JSON.stringify([key]));
        expect(getCached(key)).toBeNull();
        expect(isCacheValid(key)).toBe(false);
        expect(getFreshCached(key)).toBeNull();
        expect(localStorage.getItem(key)).toBeNull();
    });

    it('getFreshCached returns null for expired entries and removes them', () => {
        localStorage.setItem(
            key,
            JSON.stringify({
                data: mockData,
                ts: Date.now() - 25 * 60 * 60 * 1000,
                schema: BADGE_CACHE_SCHEMA,
                expiresAt: Date.now() - 1,
            }),
        );
        localStorage.setItem(__CACHE_INDEX_KEY, JSON.stringify([key]));
        expect(getFreshCached(key)).toBeNull();
        expect(localStorage.getItem(key)).toBeNull();
    });
});

describe('isCacheValid', () => {
    it('returns true for a fresh entry within TTL', () => {
        setCache(key, mockData, 720);
        expect(isCacheValid(key)).toBe(true);
    });

    it('returns false for an expired entry', () => {
        localStorage.setItem(
            key,
            JSON.stringify({
                data: mockData,
                ts: Date.now() - 25 * 60 * 60 * 1000,
                schema: BADGE_CACHE_SCHEMA,
                expiresAt: Date.now() - 1,
            }),
        );
        expect(isCacheValid(key)).toBe(false);
    });

    it('rejects revoked entries even when their deadline is fresh', () => {
        setCache(key, { ...mockData, status: 'revoked' }, 720);
        expect(isCacheValid(key)).toBe(false);
    });

    it('honours a shorter caller maxAgeMinutes against an existing entry', () => {
        setCache(key, mockData, 720);
        expect(isCacheValid(key, 5)).toBe(true);
        const entry = JSON.parse(localStorage.getItem(key)!);
        entry.ts = Date.now() - 10 * 60_000;
        entry.expiresAt = Date.now() + 11 * 60 * 60_000;
        localStorage.setItem(key, JSON.stringify(entry));
        expect(isCacheValid(key, 5)).toBe(false);
    });
});

describe('clearExpired', () => {
    it('removes expired entries via the index without requiring a full scan', () => {
        setCache(key, mockData, 720);
        localStorage.setItem(
            key,
            JSON.stringify({
                data: mockData,
                ts: Date.now() - 25 * 60 * 60 * 1000,
                schema: BADGE_CACHE_SCHEMA,
                expiresAt: Date.now() - 1,
            }),
        );
        // Poison the store with an unrelated host key — cleanup must not depend on
        // walking every key for current-schema eviction.
        localStorage.setItem('host-app:big', 'x'.repeat(100));
        clearExpired();
        expect(localStorage.getItem(key)).toBeNull();
        expect(localStorage.getItem('host-app:big')).toBe('x'.repeat(100));
        expect(JSON.parse(localStorage.getItem(__CACHE_INDEX_KEY)!)).toEqual([]);
    });

    it('keeps fresh entries', () => {
        setCache(key, mockData, 720);
        clearExpired();
        expect(getCached(key)).toEqual(mockData);
    });

    it.each(['cometweb:carbon-badge:v4:', 'cometweb:carbon-badge:v5:', 'cometweb:carbon-badge:v6:', 'cometweb:carbon-badge:v7:', 'cometweb:carbon-badge:v8:'])('removes owned obsolete schema %s without touching host storage', prefix => {
        localStorage.setItem(prefix + 'legacy', 'old payload');
        localStorage.setItem('host-app-key', 'keep-me');
        clearExpired();
        expect(localStorage.getItem(prefix + 'legacy')).toBeNull();
        expect(localStorage.getItem('host-app-key')).toBe('keep-me');
    });

    it('removes owned legacy v2/v3 keys only', () => {
        localStorage.setItem(
            'cwb:v2:legacy',
            JSON.stringify({ data: mockData, ts: Date.now() }),
        );
        localStorage.setItem('cwb:host-app-key', 'keep-me');
        clearExpired();
        expect(localStorage.getItem('cwb:v2:legacy')).toBeNull();
        expect(localStorage.getItem('cwb:host-app-key')).toBe('keep-me');
    });

    it('does not touch keys without the owned prefix', () => {
        localStorage.setItem('other:key', 'untouched');
        clearExpired();
        expect(localStorage.getItem('other:key')).toBe('untouched');
    });

    it('uses each entry deadline instead of the mounting badge TTL', () => {
        localStorage.setItem(
            key,
            JSON.stringify({
                data: mockData,
                ts: Date.now(),
                expiresAt: Date.now() + 60 * 60 * 1000,
                schema: BADGE_CACHE_SCHEMA,
            }),
        );
        // Index must know about the key (setCache normally registers it).
        localStorage.setItem(__CACHE_INDEX_KEY, JSON.stringify([key]));
        clearExpired();
        expect(localStorage.getItem(key)).not.toBeNull();
        expect(isCacheValid(key)).toBe(true);
    });

    it('caps cache lifetime at server validUntil', () => {
        const data = {
            ...mockData,
            validUntil: new Date(Date.now() + 60_000).toISOString(),
        };
        setCache(key, data, 720);
        const entry = JSON.parse(localStorage.getItem(key)!);
        expect(entry.expiresAt).toBeLessThanOrEqual(Date.now() + 60_000);
    });
});
