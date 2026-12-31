# ADR 0003: Email delivery and verification

- Date: 2026-12-31
- Status: Accepted

## Context

Sign-up needs verified addresses and password recovery needs email. Sending email must not reveal
whether an address has an account.

## Decision

- All transactional email goes through an `EmailSender` interface. The SMTP implementation talks to
  Mailpit locally. An in-memory implementation is used in tests, which read the emails and follow the links.
- Email verification is required for email and password sign-in in the real server. There is no
  environment switch to turn it off. Only tests disable it, through an explicit option.
- Emails are sent without waiting for the result, so response time does not depend on whether an account
  exists. SMTP failures are logged and never thrown to the caller.
- Password reset requests return the same response for unknown addresses and send nothing.
- Emails contain single-use links with expiry, never passwords or session tokens.

## Consequences

- Production needs a real SMTP or transactional provider with TLS and credentials. This is not configured yet.
- A failed send is only logged. A retry queue arrives with background jobs in a later phase.
- Accounts created before verification existed are unverified and must verify through the emailed link.
