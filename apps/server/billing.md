# Billing setup

The access model has three paths:

- A school pays outside the app. An operator creates an access code after confirming the school's purchase, and students can enter that code during registration or later.
- Individual students pay 1,000 RWF for one calendar month through MTN MoMo or Airtel Money. They approve every monthly renewal on their phone; the app does not charge automatically.
- Guest access is local/offline and does not include online experiment saving.

School codes currently have unlimited student use and no automatic expiry. Deactivating a code removes its school access from all students using it. Code administration requires the server-only `SCHOOL_ADMIN_API_KEY`:

```http
POST /api/billing/admin/school-codes
X-School-Admin-Key: <SCHOOL_ADMIN_API_KEY>
Content-Type: application/json

{"schoolName":"Example Secondary School"}
```

The response contains the generated code. Give it to the school securely; it is not recoverable from the API after creation. Deactivate a code with `POST /api/billing/admin/school-codes/<id>/deactivate` and the same header.

For persistent billing and access records, configure Supabase, set `STORAGE=supabase`, and run `supabase/schema.sql`. The in-memory store is for development only.

Provider credentials must remain on the API server. The sample environment values use the providers' test environments; production collection requires approved merchant accounts, production credentials, and end-to-end testing with each provider. Do not treat a payment request as successful until the provider status endpoint confirms it.
