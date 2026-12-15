/**
 * @cometweb/carbon-badge — Type definitions
 */

/** Public measurement lifecycle for Honest Operator UI. */
export type MeasurementStatus =
    | 'ready'
    | 'partial'
    | 'stale'
    | 'unknown'
    | 'revoked';

/** How the CO₂ figure was produced — never includes cache/retrieval. */
export type MeasurementSource =
    | 'api'
    | 'estimate'
    | 'cometweb_scan'
    | 'published_snapshot'
    | 'http_estimate';

/** How the payload was obtained for this render. */
export type RetrievalSource = 'network' | 'cache' | 'local';

export interface BadgeData {
    url: string;
    publicId: string | null;
    /** Finite CO₂e grams when measured; null when unknown / N/D. */
    co2Grams: number | null;
    /** Letter only when co2Grams is a finite measurement. */
    score: ScoreLetter | null;
    /** Percentile vs cohort when API supplies a real benchmark; else null. */
    cleanerThan: number | null;
    /** @deprecated Binary KiB, rounded for backward compatibility. */
    pageWeightKb: number | null;
    pageWeightKiB?: number | null;
    pageWeightKB?: number | null;
    factorSetId?: string | null;
    /** Elapsed document time in ms, not wall-clock dates. */
    measurementWindowStartMs?: number;
    measurementWindowEndMs?: number;
    greenHost: boolean | null;
    /** Request-time placement signal, not evidence of domain ownership. */
    originMatched: boolean | null;
    timestamp: number;
    status: MeasurementStatus;
    /** Set only when a measurement exists; null on N/D / error. */
    source: MeasurementSource | null;
    formulaId: string | null;
    /**
     * Compatibility model id. `carbon-badge-bands-v1` is still sent by the API
     * next to `grade_scale`; on its own it means the former CometWeb bands.
     */
    scoreModelId: string | null;
    /**
     * Scale the letter was graded on. `swd_v4_rating` is the SWD v4 digital
     * carbon rating; absent or null means the former `carbon-badge-bands-v1` bands.
     */
    gradeScale?: GradeScale | null;
    measurementMethod: string | null;
    measuredAt: string | null;
    validUntil: string | null;
    evidenceUrl: string | null;
    /** Stable diagnostic code; N/D does not erase the measurement lifecycle. */
    reasonCode?: string;
    measurementScope?: 'document-first-load' | 'document-observed-resource-sizes';
    /** Formula input: observed transfer or known resource sizes, depending on scope. */
    modelledResourceBytes?: number;
    /** Bytes from completed, visible timing entries; not total session transfer. */
    networkTransferBytes?: number;
    encodedBodyBytes?: number;
    cachedBodyBytes?: number;
    /** Always null for local observations: unfinished/lazy requests are invisible. */
    transferUpperBoundBytes?: number | null;
    /** True when local estimate is partial or unavailable. */
    estimatePartial?: boolean;
    measuredResourceCount?: number;
    unknownResourceCount?: number;
    observableResourceRatio?: number;
    /**
     * CO₂e from the visible resources only, when other resource sizes are hidden.
     * The real value is higher; it is shown as "at least" and never gets a letter.
     */
    co2LowerBoundGrams?: number | null;
    /** @deprecated Alias of observableResourceRatio. */
    coverageRatio?: number;
}

export type ScoreLetter = 'A+' | 'A' | 'B' | 'C' | 'D' | 'E' | 'F';

/** Letter scales the widget understands. */
export type GradeScale = typeof GRADE_SCALE_SWD_V4_RATING;

export type BadgeTheme = 'dark' | 'light';

export type BadgeMode = 'snapshot' | 'api' | 'estimate';

export interface CacheEntry {
    data: BadgeData;
    ts: number;
    expiresAt: number;
    schema: number;
}

export interface CacheKeyParts {
    canonicalUrl: string;
    snapshotId: string | null;
    mode: BadgeMode;
    apiUrl: string;
    greenHost: boolean;
}

export interface APIResponse {
    public_id?: string;
    url?: string;
    co2_grams?: number | null;
    score?: string | null;
    /** Server letter; equal to `score` on current API responses. */
    grade?: string | null;
    /** Scale of `score` / `grade`, e.g. `swd_v4_rating`. Absent on older responses. */
    grade_scale?: string | null;
    cleaner_than?: number | null;
    page_weight_kb?: number | null;
    green_host?: boolean | null;
    eco_badge_eligible?: boolean;
    eco_badge_threshold_grams?: number;
    verified?: boolean;
    verification_reason?: string;
    cached?: boolean;
    ttl?: number;
    factor_set_id?: string | null;
    formula_id?: string | null;
    formula_version?: string | null;
    measurement_method?: string | null;
    measurement_source?: string | null;
    measured_at?: string | null;
    scan_measured_at?: string | null;
    valid_until?: string | null;
    evidence_url?: string | null;
    status?: MeasurementStatus | string;
    benchmark?: number | null;
    score_model_id?: string | null;
    stale_reason?: string | null;
}

export const BADGE_CACHE_SCHEMA = 9;
export const BADGE_VERSION = '2.1.0';
export const FACTOR_SET_ID_SWDM_V4 = 'swdm-v4-global-494-v1';
export const FORMULA_ID_SWDM_V4_LITE_FIRST_LOAD_V1 = 'swdm-v4-lite-first-load-v1';
export const FORMULA_ID_TRANSFER_V2 = 'cometweb_scan_transfer_v2';
export const SCORE_MODEL_ID_COMETWEB_BANDS_V1 = 'carbon-badge-bands-v1';
/** SWD v4 digital carbon rating (CO2.js `SWDMV4_RATINGS`, compared with `<=`). */
export const GRADE_SCALE_SWD_V4_RATING = 'swd_v4_rating';

export const FORMULA_ID_SWDM_V4_LITE_RESOURCE_SIZES_V1 = 'swdm-v4-lite-resource-sizes-v1';
