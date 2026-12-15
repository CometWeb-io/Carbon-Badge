/**
 * @cometweb/carbon-badge
 *
 * Lightweight web component estimating CO₂e for a first document load.
 * Powered by CometWeb & a documented SWDM v4 first-load lite approximation.
 *
 * Usage:
 *   <script type="module" src="/vendor/cometweb-carbon-badge.esm.js"></script>
 *   <cometweb-carbon-badge theme="dark"></cometweb-carbon-badge>
 *
 * Or via npm:
 *   import { registerCarbonBadge } from '@cometweb/carbon-badge';
 *   registerCarbonBadge();
 */

export { CometWebCarbonBadge, registerCarbonBadge } from './badge';
export { parseApiResponse } from './api-response';
export { estimateCO2, estimateCO2Detailed, co2ToScore, swdV4Rating, initializeResourceTiming } from './estimator';
export {
    canonicalizeBadgeUrl,
    normalizeBadgeData,
} from './normalize';
export type { HttpEnvelope } from './api-client';
export {
    DEFAULT_API_URL,
    DEFAULT_API_ORIGIN,
    validateApiUrl,
    calculateRetryDelay,
    fetchSingleFlight,
} from './api-client';
export {
    BADGE_VERSION,
    FACTOR_SET_ID_SWDM_V4,
    SCORE_MODEL_ID_COMETWEB_BANDS_V1,
    GRADE_SCALE_SWD_V4_RATING,
    FORMULA_ID_SWDM_V4_LITE_FIRST_LOAD_V1,
    FORMULA_ID_SWDM_V4_LITE_RESOURCE_SIZES_V1,
} from './types';
export type {
    BadgeData,
    ScoreLetter,
    GradeScale,
    BadgeTheme,
    BadgeMode,
    MeasurementStatus,
    MeasurementSource,
    RetrievalSource,
    APIResponse,
} from './types';

import { registerCarbonBadge } from './badge';

// Auto-register in browsers only — safe for SSR / Node imports (CB-03).
registerCarbonBadge();
