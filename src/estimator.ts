/**
 * @cometweb/carbon-badge — Client-side SWDM v4 first-load Lite Estimator
 *
 * Measures transfer with Resource Timing, then applies a simplified SWDM v4
 * formula. Does NOT invent a web percentile. DOM size is never used as a
 * carbon score input.
 */

import type { BadgeData, GradeScale, ScoreLetter } from './types';
import { canonicalizeBadgeUrl } from './url';
import {
    FORMULA_ID_SWDM_V4_LITE_FIRST_LOAD_V1,
    FACTOR_SET_ID_SWDM_V4,
    FORMULA_ID_SWDM_V4_LITE_RESOURCE_SIZES_V1,
    SCORE_MODEL_ID_COMETWEB_BANDS_V1,
    GRADE_SCALE_SWD_V4_RATING,
} from './types';

const OPERATIONAL_DC_KWH_PER_GB = 0.055;
const OPERATIONAL_NETWORK_KWH_PER_GB = 0.059;
const OPERATIONAL_USER_KWH_PER_GB = 0.080;
const EMBODIED_DC_KWH_PER_GB = 0.012;
const EMBODIED_NETWORK_KWH_PER_GB = 0.013;
const EMBODIED_USER_KWH_PER_GB = 0.081;
const CI_GLOBAL = 494;
/** SWDM uses decimal GB, not GiB. */
const BYTES_PER_GB = 1_000_000_000;

let resourceTimingBufferOverflowed = false;
let resourceTimingInitialized = false;
let resourceTimingUnavailable = false;
let initialDocumentUrl: string | null = null;

/**
 * Watch for overflow without changing the host page timing budget; a truncated
 * buffer cannot look like a complete measurement (CB-11).
 */
export function initializeResourceTiming(): void {
    if (resourceTimingInitialized) return;
    resourceTimingInitialized = true;
    initialDocumentUrl = typeof location !== 'undefined' ? location.href : null;

    if (typeof performance === 'undefined') {
        resourceTimingUnavailable = true;
        return;
    }

    try {
        // A late embed cannot recover entries discarded before it installed
        // the overflow listener. The browser's default capacity is 250: once
        // already saturated, fail closed even if the host enlarged its buffer.
        if (performance.getEntriesByType?.('resource').length >= 250) {
            resourceTimingBufferOverflowed = true;
        }
        if (typeof performance.addEventListener === 'function') {
            performance.addEventListener('resourcetimingbufferfull', () => {
                resourceTimingBufferOverflowed = true;
            });
        }
    } catch {
        resourceTimingUnavailable = true;
    }
}

/** Test helper. */
export function resetResourceTimingGuard(): void {
    resourceTimingBufferOverflowed = false;
    resourceTimingInitialized = false;
    initialDocumentUrl = null;
    resourceTimingUnavailable = false;
}

export interface EstimateResult {
    data: BadgeData;
    /** Bytes used for the formula (0 when unknown). */
    pageWeightBytes: number;
    /** True when weight is partial. */
    partial: boolean;
    measuredResourceCount: number;
    unknownResourceCount: number;
    /** Count-based Resource Timing entry ratio — not byte coverage. */
    observableResourceRatio: number;
    /** @deprecated Alias of observableResourceRatio. */
    coverageRatio: number;
}

/**
 * Estimate CO₂e for the current page using Resource Timing API.
 */
export function estimateCO2(greenHost: boolean = false): BadgeData {
    return estimateCO2Detailed(greenHost).data;
}

export function estimateCO2Detailed(greenHost: boolean = false): EstimateResult {
    initializeResourceTiming();
    const measured = measurePageWeight();
    const resourceSizeModel = measured.hasCachedEntries;
    const pageWeightBytes = resourceSizeModel ? measured.resourceSizeBytes : measured.bytes;
    const href = typeof location !== 'undefined' ? location.href : '';
    const documentIdentity = (url: string): string => {
        try { const parsed = new URL(url); parsed.hash = ''; return parsed.href; } catch { return url; }
    };
    let documentUrlChanged = Boolean(initialDocumentUrl && documentIdentity(href) !== documentIdentity(initialDocumentUrl));
    if (measured.navigationUrl && href) {
        documentUrlChanged ||= documentIdentity(measured.navigationUrl) !== documentIdentity(href);
    }
    const partial = measured.partial || resourceTimingUnavailable || resourceTimingBufferOverflowed || documentUrlChanged;
    const pageWeightKb = pageWeightBytes > 0 ? pageWeightBytes / 1024 : null;
    const dataTransferGb = pageWeightBytes / BYTES_PER_GB;

    // Local mode cannot independently verify green hosting. Self-declared
    // `green-host="true"` must not improve a public letter grade.
    void greenHost;
    const greenHostingFactor = 0;

    const operationalKwhPerGb =
        OPERATIONAL_DC_KWH_PER_GB * (1 - greenHostingFactor) +
        OPERATIONAL_NETWORK_KWH_PER_GB +
        OPERATIONAL_USER_KWH_PER_GB;
    const embodiedKwhPerGb =
        EMBODIED_DC_KWH_PER_GB +
        EMBODIED_NETWORK_KWH_PER_GB +
        EMBODIED_USER_KWH_PER_GB;

    const visibleCo2 = pageWeightBytes > 0 && measured.measuredResourceCount > 0
        ? dataTransferGb * (operationalKwhPerGb + embodiedKwhPerGb) * CI_GLOBAL : null;
    const totalCo2 = !partial && measured.unknownResourceCount === 0 ? visibleCo2 : null;
    const score = totalCo2 === null ? null : swdV4Rating(totalCo2);
    // Hidden third-party sizes only push the true value up, so the visible part
    // is an honest floor. Stale URLs and truncated timing histories get no floor.
    const co2LowerBound = totalCo2 === null && measured.unknownResourceCount > 0 &&
        !documentUrlChanged && !resourceTimingBufferOverflowed ? visibleCo2 : null;

    const data: BadgeData = {
        url: canonicalizeBadgeUrl(href) || '',
        publicId: null,
        co2Grams:
            totalCo2,
        score,
        cleanerThan: null,
        pageWeightKb: pageWeightKb === null ? null : Math.round(pageWeightKb),
        pageWeightKiB: pageWeightKb,
        pageWeightKB: pageWeightBytes > 0 ? pageWeightBytes / 1_000 : null,
        factorSetId: FACTOR_SET_ID_SWDM_V4,
        measurementWindowStartMs: 0,
        measurementWindowEndMs: typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : undefined,
        greenHost: null,
        originMatched: null,
        timestamp: Date.now(),
        status:
            documentUrlChanged ? 'stale' : totalCo2 === null
                ? partial && measured.measuredResourceCount > 0
                    ? 'partial'
                    : 'unknown'
                : 'ready',
        source: 'estimate',
        formulaId:
            totalCo2 === null ? null : resourceSizeModel ? FORMULA_ID_SWDM_V4_LITE_RESOURCE_SIZES_V1 : FORMULA_ID_SWDM_V4_LITE_FIRST_LOAD_V1,
        scoreModelId:
            totalCo2 === null ? null : SCORE_MODEL_ID_COMETWEB_BANDS_V1,
        gradeScale: totalCo2 === null ? null : GRADE_SCALE_SWD_V4_RATING,
        measurementMethod:
            totalCo2 === null ? null : resourceSizeModel ? 'resource_timing_resource_sizes' : 'resource_timing_lite',
        measuredAt: totalCo2 === null ? null : new Date().toISOString(),
        validUntil: null,
        evidenceUrl: null,
        reasonCode: resourceTimingUnavailable ? 'timing-unavailable'
            : documentUrlChanged ? 'document-url-changed'
            : resourceTimingBufferOverflowed ? 'timing-buffer-overflow'
            : measured.unknownResourceCount > 0 ? 'unobservable-resource'
            : totalCo2 === null ? 'timing-unavailable' : undefined,
        measurementScope: resourceSizeModel ? 'document-observed-resource-sizes' : 'document-first-load',
        networkTransferBytes: measured.bytes,
        modelledResourceBytes: pageWeightBytes,
        encodedBodyBytes: measured.encodedBodyBytes,
        cachedBodyBytes: measured.cachedBodyBytes,
        // Timing entries cannot bound unfinished or later lazy transfers.
        transferUpperBoundBytes: null,
        estimatePartial: partial || totalCo2 === null,
        measuredResourceCount: measured.measuredResourceCount,
        unknownResourceCount: measured.unknownResourceCount,
        observableResourceRatio: measured.observableResourceRatio,
        coverageRatio: measured.observableResourceRatio,
        co2LowerBoundGrams: co2LowerBound,
    };

    return {
        data,
        pageWeightBytes,
        partial,
        measuredResourceCount: measured.measuredResourceCount,
        unknownResourceCount: measured.unknownResourceCount,
        observableResourceRatio: measured.observableResourceRatio,
        coverageRatio: measured.observableResourceRatio,
    };
}

interface WeightMeasure {
    navigationUrl?: string;
    bytes: number;
    resourceSizeBytes: number;
    hasCachedEntries: boolean;
    encodedBodyBytes: number;
    cachedBodyBytes: number;
    partial: boolean;
    measuredResourceCount: number;
    unknownResourceCount: number;
    observableResourceRatio: number;
}

/**
 * Measure total page weight using Performance Resource Timing API.
 * No DOM-size fallback — unavailable timing yields N/D, not a fabricated grade.
 */
function measurePageWeight(): WeightMeasure {
    const unavailable = (): WeightMeasure => ({
        bytes: 0,
        resourceSizeBytes: 0,
        hasCachedEntries: false,
        encodedBodyBytes: 0,
        cachedBodyBytes: 0,
        partial: true,
        measuredResourceCount: 0,
        unknownResourceCount: 0,
        observableResourceRatio: 0,
    });

    try {
        if (
            typeof performance === 'undefined' ||
            !performance.getEntriesByType
        ) {
            return unavailable();
        }

        const resources = performance.getEntriesByType(
            'resource',
        ) as PerformanceResourceTiming[];
        const navigation = performance.getEntriesByType(
            'navigation',
        ) as PerformanceNavigationTiming[];

        let total = 0;
        let resourceSizeBytes = 0;
        let encodedBodyBytes = 0;
        let cachedBodyBytes = 0;
        let measuredResourceCount = 0;
        let unknownResourceCount = navigation.length === 0 ? 1 : 0;
        const entries = [...navigation.slice(0, 1), ...resources];
        const cachedEntry = (entry: PerformanceResourceTiming & { deliveryType?: string }) => entry.deliveryType === 'cache' ||
            entry.encodedBodySize > 0 && (entry.transferSize < entry.encodedBodySize || entry.transferSize === 300);
        const hasCachedEntries = entries.some(cachedEntry);

        for (const entry of entries) {
            const bytes = entry.transferSize;
            const encoded = entry.encodedBodySize;
            if (Number.isFinite(bytes) && bytes >= 0 && (encoded === undefined && !hasCachedEntries || Number.isFinite(encoded) && encoded >= 0) && (bytes > 0 || Number.isFinite(encoded) && encoded > 0)) {
                total += bytes;
                // Keep reported transfer sizes separate. Cached bodies contribute their
                // known encoded size; headers that were never observed are not guessed.
                resourceSizeBytes += Math.max(bytes, Number.isFinite(encoded) && encoded >= 0 ? encoded : 0);
                if (Number.isFinite(encoded) && encoded >= 0) {
                    encodedBodyBytes += encoded;
                    if (cachedEntry(entry)) cachedBodyBytes += encoded;
                }
                measuredResourceCount++;
            } else {
                unknownResourceCount++;
            }
        }

        if (Number.isFinite(total) && Number.isFinite(encodedBodyBytes) && Number.isFinite(resourceSizeBytes) && measuredResourceCount > 0) {
            const entryCount = measuredResourceCount + unknownResourceCount;
            return {
                navigationUrl: navigation[0]?.name,
                bytes: total,
                resourceSizeBytes,
                hasCachedEntries,
                encodedBodyBytes,
                cachedBodyBytes,
                partial:
                    unknownResourceCount > 0 || resourceTimingBufferOverflowed,
                measuredResourceCount,
                unknownResourceCount,
                observableResourceRatio:
                    entryCount > 0 ? measuredResourceCount / entryCount : 0,
            };
        }
    } catch {
        // The unavailable result carries the actionable diagnostic into the UI.
    }

    return unavailable();
}

const LETTERS: ScoreLetter[] = ['A+', 'A', 'B', 'C', 'D', 'E', 'F'];
/** Former CometWeb bands (`carbon-badge-bands-v1`), upper bounds exclusive; the repeated 1 skips E. */
const BANDS_V1 = [0.1, 0.2, 0.4, 0.7, 1, 1, Infinity];
/** SWD v4 digital carbon rating (CO2.js 0.19 `SWDMV4_RATINGS`), upper bounds inclusive. */
const SWD_V4 = [0.040, 0.079, 0.145, 0.209, 0.278, 0.359, Infinity];

function letterFor(co2Grams: number, swd: boolean): ScoreLetter {
    if (!Number.isFinite(co2Grams) || co2Grams < 0) {
        throw new RangeError(
            'co2Grams must be a finite non-negative number',
        );
    }
    const bounds = swd ? SWD_V4 : BANDS_V1;
    let i = 0;
    while (swd ? co2Grams > bounds[i] : co2Grams >= bounds[i]) i++;
    return LETTERS[i];
}

/**
 * Former CometWeb letter bands (`carbon-badge-bands-v1`, strict `<`):
 * A+ < 0.10, A < 0.20, B < 0.40, C < 0.70, D < 1.00, else F.
 * Used only for API responses that do not name a `grade_scale`.
 * Local estimates and current API responses use {@link swdV4Rating}.
 */
export function co2ToScore(co2Grams: number): ScoreLetter {
    return letterFor(co2Grams, false);
}

/**
 * Map CO₂e grams to the SWD v4 digital carbon rating: A+ ≤ 0.040, A ≤ 0.079,
 * B ≤ 0.145, C ≤ 0.209, D ≤ 0.278, E ≤ 0.359, else F (CO2.js `outputRating`).
 */
export function swdV4Rating(co2Grams: number): ScoreLetter {
    return letterFor(co2Grams, true);
}

/** Letter for grams on the given scale; no scale means the former bands. */
export function scoreForScale(co2Grams: number, scale: GradeScale | null | undefined): ScoreLetter {
    return letterFor(co2Grams, scale === GRADE_SCALE_SWD_V4_RATING);
}

export function isScoreLetter(value: unknown): value is ScoreLetter {
    return LETTERS.includes(value as ScoreLetter);
}
