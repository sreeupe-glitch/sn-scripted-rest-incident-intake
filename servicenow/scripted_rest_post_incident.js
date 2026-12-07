/**
 * Scripted REST API resource: POST /api/x_portfolio/incident_intake/v1/incidents
 * Requires authentication; grant the integration user a role scoped to this API only.
 *
 * Representative portfolio code for a personal developer instance.
 * Depends on Script Include IncidentPayloadValidator (src/IncidentPayloadValidator.js).
 *
 * Behaviour:
 *  - 400 with field-level errors when validation fails (nothing is written)
 *  - 200 with the existing incident when the same source_system + external_id was already received (idempotent)
 *  - 201 with the new incident number otherwise
 */
(function process(/*RESTAPIRequest*/ request, /*RESTAPIResponse*/ response) {
    var body;
    try {
        body = request.body.data;
    } catch (e) {
        response.setStatus(400);
        return { error: 'Body is not valid JSON' };
    }

    var result = IncidentPayloadValidator.validate(body);
    if (!result.valid) {
        response.setStatus(400);
        return { error: 'Validation failed', details: result.errors };
    }

    var fields = IncidentPayloadValidator.toIncidentFields(result.record);

    // Idempotency: one incident per source_system + external_id
    var existing = new GlideRecord('incident');
    existing.addQuery('correlation_id', fields.correlation_id);
    existing.setLimit(1);
    existing.query();
    if (existing.next()) {
        response.setStatus(200);
        return { number: existing.getValue('number'), sys_id: existing.getUniqueValue(), duplicate: true };
    }

    var caller = new GlideRecord('sys_user');
    caller.addActiveQuery();
    caller.addQuery('email', result.record.caller_email);
    caller.setLimit(1);
    caller.query();

    var inc = new GlideRecord('incident');
    inc.initialize();
    for (var f in fields) {
        if (fields.hasOwnProperty(f)) { inc.setValue(f, fields[f]); }
    }
    if (caller.next()) {
        inc.setValue('caller_id', caller.getUniqueValue());
    } else {
        inc.work_notes = 'Caller email not matched to an active user; review needed.';
    }
    var sysId = inc.insert();
    if (!sysId) {
        gs.error('incident_intake: insert failed for ' + fields.correlation_id);
        response.setStatus(500);
        return { error: 'Incident could not be created' };
    }
    response.setStatus(201);
    return { number: inc.getValue('number'), sys_id: sysId, duplicate: false };
})(request, response);
