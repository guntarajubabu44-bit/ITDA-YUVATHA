# Exotel voice routing

The Exotel integration is disabled until credentials and routing settings are configured. Never
commit real credentials or webhook tokens.

## Configure the service

Set these variables in the server deployment:

- `EXOTEL_API_KEY`, `EXOTEL_API_TOKEN`, `EXOTEL_ACCOUNT_SID`
- `EXOTEL_CALLER_ID` (an Exotel company number)
- `EXOTEL_APP_URL` (an Exotel flow that plays an eligibility voice notice)
- `EXOTEL_API_BASE_URL` (`https://api.in.exotel.com` for the Mumbai cluster, or the account's
  correct regional API base URL)
- `EXOTEL_WEBHOOK_BASE_URL` (the public HTTPS origin of the API)
- `EXOTEL_WEBHOOK_TOKEN` (a randomly generated secret of at least 32 characters)
- `EXOTEL_BACKUP_PHONE` (the number to receive calls when the matched ITDA has no available admin,
  or the caller cannot be matched)

In the Exotel flow's Connect applet, set the dynamic URL to
`https://<api-host>/api/exotel/voice/connect?token=<EXOTEL_WEBHOOK_TOKEN>`. The endpoint reserves
one available admin in the matched student's ITDA. If that admin does not answer, Exotel requests
the next available admin; once candidates are exhausted it routes to the backup number. Incoming
call status is recorded from the Connect applet's `DialCallStatus` callback. Add a Passthru applet
after Connect to call the callback URL below with `CallSid` and the final `DialCallStatus`; Connect's
dynamic URL records each failed staff attempt and selects the next route.

Configure the `EXOTEL_APP_URL` flow to play the eligibility notice when an outgoing eligibility
call is answered. Configure its call status callback to
`https://<api-host>/api/exotel/voice/callback?token=<EXOTEL_WEBHOOK_TOKEN>`.

## Staff and student preferences

ITDA admins use **Call routing** in the admin portal to mark themselves available or unavailable.
An active call reserves that admin until Exotel reports a final status. Reservations expire after
65 minutes, slightly beyond the one-hour maximum conversation time.

Students can opt in to SMS, WhatsApp, and automated voice calls from their notification settings.
Eligibility notifications are triggered when certificate review changes the student's overall
certificate eligibility from not-eligible to eligible. SMS and WhatsApp additionally require their
existing provider credentials and approved templates.

The ITDA call log shows calls matched to that ITDA and masks phone numbers. Unmatched calls are
still recorded and routed to the configured backup number.
