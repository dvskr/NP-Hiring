export interface SendFailure {
    readonly name?: string | null;
    readonly statusCode?: number | null;
    readonly message?: string | null;
}

export const PRE_SEND_FAILURE = 'pre_send_failure';
export const PROVIDER_PAUSED = 'provider_paused';
export const PROVIDER_UNAVAILABLE = 'provider_unavailable';

export const CHOKEPOINT_REFUSAL_NAMES: ReadonlySet<string> = new Set([
    'fixture_domain',
    'outbound_paused',
    'marketing_opted_out',
    PRE_SEND_FAILURE,
    PROVIDER_PAUSED,
]);

const PROVIDER_REFUSAL_NAMES: ReadonlySet<string> = new Set([
    'validation_error',
    'missing_required_field',
    'invalid_parameter',
    'invalid_from_address',
    'invalid_idempotency_key',
    'invalid_access',
    'invalid_region',
    'invalid_scope',
    'invalid_attachment',
    'invalid_api_key',
    'missing_api_key',
    'restricted_api_key',
    'suspended_api_key',
    'rate_limit_exceeded',
    'daily_quota_exceeded',
    'monthly_quota_exceeded',
    'not_found',
    'method_not_allowed',
    'security_error',
]);

const IDEMPOTENCY_CONFLICT_NAMES: ReadonlySet<string> = new Set([
    'concurrent_idempotent_requests',
    'invalid_idempotent_request',
]);

export function provesNothingWasSent(error: SendFailure | null | undefined): boolean {
    if (!error) return false;
    const name = error.name ?? '';
    if (CHOKEPOINT_REFUSAL_NAMES.has(name)) return true;
    if (typeof error.statusCode === 'number') {
        if (error.statusCode === 408 || error.statusCode === 409) return false;
        return error.statusCode >= 400 && error.statusCode < 500;
    }
    return PROVIDER_REFUSAL_NAMES.has(name);
}

export function providerHoldsTheRequest(error: SendFailure | null | undefined): boolean {
    if (!error) return false;
    if (error.statusCode === 409) return true;
    return IDEMPOTENCY_CONFLICT_NAMES.has(error.name ?? '');
}
