/**
 * IncidentPayloadValidator
 *
 * Representative portfolio project (clean-room, synthetic data). Not production code from any employer or client.
 *
 * Validates and normalizes an inbound "create incident" payload from an upstream
 * system before anything is written to the incident table. ES5, so the same file works as a
 * ServiceNow Script Include and in Node tests.
 */
var IncidentPayloadValidator = (function () {
    'use strict';

    var RULES = {
        source_system: { required: true, type: 'string', maxLength: 40, pattern: /^[a-z0-9_\-]+$/i },
        external_id: { required: true, type: 'string', maxLength: 64 },
        short_description: { required: true, type: 'string', maxLength: 160 },
        description: { required: false, type: 'string', maxLength: 4000 },
        caller_email: { required: true, type: 'string', pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
        impact: { required: true, type: 'number', allowed: [1, 2, 3] },
        urgency: { required: true, type: 'number', allowed: [1, 2, 3] },
        category: { required: false, type: 'string', allowed: ['software', 'hardware', 'network', 'inquiry', 'database'] },
        correlation_ts: { required: false, type: 'string', isoDate: true }
    };

    // Characters that should never reach a text field unescaped.
    var CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g;

    function typeOf(v) { return Array.isArray(v) ? 'array' : (v === null ? 'null' : typeof v); }

    /**
     * @param {*} body parsed request body
     * @returns {{valid:boolean, errors:Array<{field:string,message:string}>, record:Object|null}}
     */
    function validate(body) {
        var errors = [], record = {}, field, rule, v;
        if (typeOf(body) !== 'object') {
            return { valid: false, errors: [{ field: '(body)', message: 'Body must be a JSON object' }], record: null };
        }
        for (field in body) {
            if (body.hasOwnProperty(field) && !RULES.hasOwnProperty(field)) {
                errors.push({ field: field, message: 'Unknown field' });
            }
        }
        for (field in RULES) {
            if (!RULES.hasOwnProperty(field)) { continue; }
            rule = RULES[field];
            v = body[field];
            if (v === undefined || v === null || v === '') {
                if (rule.required) { errors.push({ field: field, message: 'Required' }); }
                continue;
            }
            if (rule.type === 'number' && typeof v === 'string' && /^\d+$/.test(v)) { v = parseInt(v, 10); }
            if (typeOf(v) !== rule.type) { errors.push({ field: field, message: 'Expected ' + rule.type }); continue; }
            if (rule.type === 'string') {
                v = v.replace(CONTROL_CHARS, '').trim();
                if (rule.maxLength && v.length > rule.maxLength) { errors.push({ field: field, message: 'Longer than ' + rule.maxLength }); continue; }
                if (rule.pattern && !rule.pattern.test(v)) { errors.push({ field: field, message: 'Invalid format' }); continue; }
                if (rule.isoDate && isNaN(Date.parse(v))) { errors.push({ field: field, message: 'Not an ISO-8601 date' }); continue; }
            }
            if (rule.allowed && rule.allowed.indexOf(v) === -1) { errors.push({ field: field, message: 'Must be one of ' + rule.allowed.join(', ') }); continue; }
            record[field] = v;
        }
        return { valid: errors.length === 0, errors: errors, record: errors.length ? null : record };
    }

    /** Maps a validated payload to incident field values. */
    function toIncidentFields(record) {
        return {
            short_description: record.short_description,
            description: record.description || '',
            impact: String(record.impact),
            urgency: String(record.urgency),
            category: record.category || 'inquiry',
            contact_type: 'integration',
            correlation_id: record.source_system + ':' + record.external_id,
            correlation_display: record.source_system
        };
    }

    return { validate: validate, toIncidentFields: toIncidentFields, RULES: RULES };
})();

if (typeof module !== 'undefined' && module.exports) { module.exports = IncidentPayloadValidator; }
