# Later OTP and SMS integration

Live delivery is **Not verified**. Keep guest settings for this acceptance round. Code lives in `lib/sms.ts` and `modules/complaints/`. See [routes and limits](07-API-DOCUMENTATION.md).

## Configure an isolated test target

1. Choose Twilio Verify with `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_VERIFY_SERVICE_SID`, or set `SMS_WEBHOOK_URL` and `SMS_WEBHOOK_TOKEN`. Complete Twilio Verify settings take precedence. Use [server secrets](06-ENVIRONMENT-VARIABLES.md).
2. For status SMS add `TWILIO_MESSAGING_SERVICE_SID` to the account credentials or configure the webhook fallback. The webhook receives bearer-authenticated JSON POST requests. OTP payloads contain `phone`, `type` (`otp`), `code` and `expiresInMinutes`. Status payloads contain `phone`, `type` (`status`), `reference`, `status` and `message`.
3. For Indian DLT registration, sender IDs and approved message templates, confirm with the provider. Agree consent, delivery reporting and cost controls with the owner.
4. Resolve the [legacy guest and link risks](11-KNOWN-ISSUES.md) before enabling messages on existing data. Set `CITIZEN_OTP_REQUIRED=true` explicitly and restart or redeploy. Only trimmed lowercase `false` selects guest mode. Missing configuration requires OTP and a missing provider blocks code requests.

## Verify before release

- Test correct, incorrect, expired and reused codes, provider timeout, resend limits and mismatched phones. Check that unmatched references do not reveal whether a case exists.
- Webhook citizen challenges carry a five-minute signed expiry. Twilio citizen verification delegates validity to Verify. Case challenges expire after five minutes. Test the 12-hour citizen cookie, 15-minute case cookie and logout clearing both.
- Verify submission requires the signed-in number. Confirm list isolation, cross-number refusal and the agreed policy for old and newly issued private links.
- For consented test cases check `in_progress`, `resolved` and `closed` notifications. Confirm spam closure and guest mode suppress sends. Check `notifications` for sent or failed outcomes. A claim is unique per case and status, including failed attempts. Reconcile unclear delivery with the provider before retrying.
- Test switching back to guest mode in isolation. Confirm no messages leave the app and obtain separate owner approval for rollout.
