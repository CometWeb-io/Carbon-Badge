// @ts-expect-error The pinned CO2.js package does not publish TypeScript declarations.
import { co2 } from '@tgwf/co2';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseApiResponse } from '../api-response';
import { co2ToScore, estimateCO2Detailed, resetResourceTimingGuard, swdV4Rating } from '../estimator';
import { normalizeBadgeData } from '../normalize';
import { buildBadgeMarkup, mountBadge } from '../render';
import { getStyles } from '../styles';
import type { APIResponse, BadgeData } from '../types';
import { GRADE_SCALE_SWD_V4_RATING, SCORE_MODEL_ID_COMETWEB_BANDS_V1 } from '../types';
import fixture from './fixtures/swdm-v4-co2js-0.19.0.json';

afterEach(() => { vi.unstubAllGlobals(); resetResourceTimingGuard(); });

const reference = new co2({ model: 'swd', version: 4, rating: true });
const referenceRating = (grams: number): string => reference.model.ratingScale(grams);
const URL_ = 'https://example.com/';

describe('swdV4Rating', () => {
    it.each([
        [0, 'A+'], [0.040, 'A+'], [0.0401, 'A'], [0.079, 'A'], [0.0791, 'B'],
        [0.145, 'B'], [0.1451, 'C'], [0.209, 'C'], [0.2091, 'D'], [0.278, 'D'],
        [0.2781, 'E'], [0.359, 'E'], [0.36, 'F'], [148.2, 'F'],
    ] as const)('grades %f g as %s with inclusive thresholds', (grams, letter) => {
        expect(swdV4Rating(grams)).toBe(letter);
        expect(referenceRating(grams)).toBe(letter);
    });

    it.each([[0.0999, 'A+'], [0.36, 'B'], [0.9999, 'D'], [1, 'F'], [148.2, 'F']] as const)('keeps the former bands for co2ToScore(%f) = %s, without E', (grams, letter) => {
        expect(co2ToScore(grams)).toBe(letter);
    });

    it.each([Number.NaN, Number.POSITIVE_INFINITY, -0.001])('rejects %f', value => {
        expect(() => swdV4Rating(value)).toThrow(RangeError);
    });
});

describe('local estimate on the SWD v4 scale', () => {
    it.each(fixture.cases)('grades $bytes bytes like CO2.js 0.19.0', ({ bytes, grams }) => {
        vi.stubGlobal('performance', { getEntriesByType: (type: string) => type === 'navigation' ? [{ transferSize: bytes }] : [] });
        const expected = reference.perByte(bytes, false) as { total: number; rating: string };
        expect(expected.total).toBeCloseTo(grams, 12);
        const data = estimateCO2Detailed().data;
        expect(data.co2Grams).toBeCloseTo(expected.total, 12);
        expect(data.score).toBe(expected.rating);
        expect(data.gradeScale).toBe(GRADE_SCALE_SWD_V4_RATING);
    });

    it('does not let a self-declared green host lower the local grams', () => {
        vi.stubGlobal('performance', { getEntriesByType: (type: string) => type === 'navigation' ? [{ transferSize: 1_000_000 }] : [] });
        expect(estimateCO2Detailed(true).data.co2Grams).toBeCloseTo(0.1482, 12);
    });
});

const swdPayload = (overrides: Partial<APIResponse> = {}): APIResponse => ({
    url: URL_,
    status: 'ready',
    measurement_source: 'cometweb_scan',
    co2_grams: 0.3,
    score: 'E',
    grade: 'E',
    grade_scale: 'swd_v4_rating',
    formula_version: 'swd_v4_co2js_0_19',
    score_model_id: SCORE_MODEL_ID_COMETWEB_BANDS_V1,
    ...overrides,
});

describe('server letter', () => {
    it('uses the server letter when the server names the SWD v4 scale', () => {
        const data = parseApiResponse(swdPayload(), { requestedUrl: URL_ });
        expect(co2ToScore(0.3)).toBe('B');
        expect(data).toMatchObject({ score: 'E', gradeScale: GRADE_SCALE_SWD_V4_RATING, formulaId: 'swd_v4_co2js_0_19' });
    });

    it('prefers the server letter over its own grading of the grams', () => {
        const data = parseApiResponse(swdPayload({ co2_grams: 0.05, score: 'C', grade: 'C' }), { requestedUrl: URL_ });
        expect(data?.score).toBe('C');
    });

    it('grades the grams on the SWD v4 scale when the server letter is missing or malformed', () => {
        expect(parseApiResponse(swdPayload({ score: null, grade: null }), { requestedUrl: URL_ })?.score).toBe('E');
        expect(parseApiResponse(swdPayload({ score: 'Z', grade: '<b>' }), { requestedUrl: URL_ })?.score).toBe('E');
    });

    it('keeps the former bands for a response without grade_scale', () => {
        const data = parseApiResponse({ url: URL_, status: 'ready', co2_grams: 0.3, score: 'A+' }, { requestedUrl: URL_ });
        expect(data).toMatchObject({ score: 'B', gradeScale: null, scoreModelId: SCORE_MODEL_ID_COMETWEB_BANDS_V1 });
    });

    it('refuses an unknown grade_scale', () => {
        expect(parseApiResponse(swdPayload({ grade_scale: 'future-scale' }), { requestedUrl: URL_ })).toBeNull();
        expect(parseApiResponse(swdPayload({ grade_scale: 42 as never }), { requestedUrl: URL_ })).toBeNull();
    });

    it('gives no letter to a stale published snapshot from an earlier formula', () => {
        const data = parseApiResponse({
            url: URL_, public_id: 'abcdef', status: 'stale', co2_grams: null, score: null, grade: null,
            grade_scale: 'swd_v4_rating', measurement_source: 'published_snapshot', stale_reason: 'formula_superseded',
            formula_id: 'cometweb_v3', formula_version: 'cometweb_v3', measurement_method: 'cometweb_scan_transfer_v2',
            score_model_id: SCORE_MODEL_ID_COMETWEB_BANDS_V1,
            measured_at: new Date(Date.now() - 60_000).toISOString(), valid_until: new Date(Date.now() + 60_000).toISOString(),
        }, { requestedUrl: URL_, requestedSnapshotId: 'abcdef' });
        expect(data).toMatchObject({ status: 'stale', score: null, co2Grams: null });
    });

    it('accepts a published snapshot payload in the current server shape', () => {
        const data = parseApiResponse(swdPayload({
            public_id: 'abcdef', measurement_source: 'published_snapshot', co2_grams: 0.07, score: 'A', grade: 'A',
            formula_id: 'swd_v4_co2js_0_19', measurement_method: 'cometweb_scan_transfer_v2',
            measured_at: new Date(Date.now() - 60_000).toISOString(), valid_until: new Date(Date.now() + 60_000).toISOString(),
            evidence_url: 'https://cometweb.io/carbon-badge/abcdef',
        }), { requestedUrl: URL_, requestedSnapshotId: 'abcdef' });
        expect(data).toMatchObject({ score: 'A', status: 'ready', source: 'published_snapshot' });
        const root = document.createElement('div');
        expect(mountBadge(root, data!, 'light', { trust: { allowPublished: true } }).published).toBe(true);
        expect(root.querySelector('.cw-grade')?.textContent).toBe('A');
    });

    it('keeps a server SWD v4 letter through normalization and re-grades everything else', () => {
        const server = parseApiResponse(swdPayload({ co2_grams: 0.05, score: 'C', grade: 'C' }), { requestedUrl: URL_ })!;
        expect(normalizeBadgeData(server)?.score).toBe('C');
        expect(normalizeBadgeData({ ...server, gradeScale: null })?.score).toBe('A+');
        expect(normalizeBadgeData({ ...server, gradeScale: 'future-scale' as never })?.score).toBeNull();
        expect(normalizeBadgeData({ ...server, source: 'estimate' })?.score).toBe('A');
    });
});

describe('E letter rendering', () => {
    const data: BadgeData = {
        url: URL_, publicId: null, co2Grams: 0.3, score: 'E', cleanerThan: null, pageWeightKb: null,
        greenHost: null, originMatched: null, timestamp: 1, status: 'ready', source: 'cometweb_scan',
        formulaId: 'swd_v4_co2js_0_19', scoreModelId: SCORE_MODEL_ID_COMETWEB_BANDS_V1,
        gradeScale: GRADE_SCALE_SWD_V4_RATING, measurementMethod: null, measuredAt: null, validUntil: null, evidenceUrl: null,
    };

    it('renders E with its own grade class', () => {
        const root = document.createElement('div');
        mountBadge(root, data, 'light');
        const grade = root.querySelector('.cw-grade');
        expect(grade?.textContent).toBe('E');
        expect(grade?.classList.contains('grade-e')).toBe(true);
        expect(root.querySelector('[role="status"]')?.getAttribute('aria-label')).toContain(' E');
        const markup = buildBadgeMarkup(data, 'dark').markup;
        expect(markup).toContain('grade-e');
    });

    it('styles E in light and dark themes without a one-sided border', () => {
        const rule = /\.grade-e \{[^}]*\}/g;
        expect(getStyles('light').match(rule)).toHaveLength(1);
        const rules = getStyles('dark').match(rule) ?? [];
        expect(rules).toHaveLength(2);
        for (const rule of rules) {
            expect(rule).toMatch(/background: #[0-9a-f]{6}; color: #[0-9a-f]{6};/);
            expect(rule).not.toMatch(/border-(left|right|top|bottom)/);
        }
    });
});
