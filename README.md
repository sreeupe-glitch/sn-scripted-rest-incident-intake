# sn-scripted-rest-incident-intake

Scripted REST API that lets an upstream system create incidents with strict payload validation and idempotency.

> **Representative portfolio project.** Written independently on a personal developer instance using synthetic data. It is not, and does not contain, code, data, configuration or documents from any employer, client or vendor.

## Business problem
When another platform opens incidents through the generic Table API, bad payloads land straight in the incident table and retries create duplicates. This Scripted REST resource validates the payload first, rejects bad requests with field-level errors, and returns the existing incident when the same external ID is sent twice.

## What this demonstrates
Scripted REST API design, input validation, idempotent integration patterns, API documentation, error handling.

## Tech stack
ServiceNow (Script Includes, GlideRecord/GlideAggregate, Flow Designer / IntegrationHub, Scripted REST where relevant), JavaScript (ES5 for platform compatibility), Node.js 20+ built-in test runner, GitHub Actions.

## Architecture
```mermaid
sequenceDiagram
  participant Up as Upstream system
  participant API as Scripted REST resource
  participant V as IncidentPayloadValidator
  participant I as incident table
  Up->>API: POST /incidents (JSON)
  API->>V: validate(body)
  alt invalid
    API-->>Up: 400 + field errors
  else valid
    API->>I: lookup correlation_id
    alt exists
      API-->>Up: 200 existing number
    else new
      API->>I: insert
      API-->>Up: 201 INC number
    end
  end
```

## Repository layout
| Path | What it is |
|---|---|
| `src/IncidentPayloadValidator.js` | Validation and field mapping (ES5). Paste into a Script Include. |
| `servicenow/scripted_rest_post_incident.js` | Scripted REST API resource script (POST). |
| `docs/openapi.yaml` | OpenAPI 3 contract for consumers. |
| `data/sample_payloads.json` | Synthetic valid and invalid payloads. |
| `test/validator.test.js` | 7 unit tests. |

## Run locally
```bash
git clone https://github.com/sreeupe-glitch/sn-scripted-rest-incident-intake.git
cd sn-scripted-rest-incident-intake
npm test        # no dependencies to install
npm run check   # syntax check, including the ServiceNow scripts
```

## Use on a ServiceNow developer instance
1. Create a scoped app (or use Studio) on a personal developer instance.
2. Create a Script Include from the file in `src/`, keeping the same name.
3. Add the script(s) in `servicenow/` as described in each file's header.
4. Try it with the synthetic data in `data/`.

## Sample output
```json
HTTP 400
{ "error": "Validation failed",
  "details": [ { "field": "caller_email", "message": "Invalid format" },
               { "field": "impact", "message": "Must be one of 1, 2, 3" } ] }
```

## Security considerations
- Authentication required; the integration account should hold a role limited to this API.
- Unknown fields are rejected (allow-list), control characters stripped, lengths enforced.
- Idempotency on `source_system:external_id` prevents duplicate incidents on retries.
- No instance URL, user or password in the repo; the OpenAPI file uses a placeholder host.

## Limitations and next steps
- Caller lookup by email only.
- No rate limiting beyond the platform's own REST rate-limit rules.
- Next: Postman collection and an ATF REST test step.

## License
MIT. See [LICENSE](LICENSE).
