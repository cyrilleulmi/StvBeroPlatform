# 20 · Login

Status legend: see [README](../../README.md#requirement-status).

Members sign in with a code that comes by e-mail, without a password (E-254, closes O-01). Account and person stay separate (PTF-09); the account is created at the first login.

## Requirements

| ID | Requirement | Status |
|---|---|---|
| LGN-01 | On «Anmelden» (`/anmelden`) a member enters her e-mail address. Addresses are compared without spaces before and after and without case. Only an address that a person has in the app can sign in; there is no self-registration. | Decided (E-254) |
| LGN-02 | «Code senden» sends a six-digit code by e-mail. It is valid for 10 minutes and works once. A new code («Neuen Code senden») replaces the earlier ones of the address. | Decided (E-254), Assumption (10 minutes, six digits) |
| LGN-03 | The member types the code (spaces and dashes are ignored). A wrong, expired, used or replaced code is refused with «Der Code stimmt nicht oder ist abgelaufen. Fordere einen neuen an.» at the field (422, rule LGN-03). After 5 wrong entries the code is used up. Only the hash of the code is stored. | Decided (E-254), Assumption (5 attempts) |
| LGN-04 | Asking for a code answers the same whether somebody has the address or not; only who has it gets an e-mail. At most 5 codes per address and hour and 20 requests per network address and 15 minutes; beyond that «Zu viele Versuche» (429, rule LGN-04). The e-mail goes out without the answer waiting for it. | Decided (E-254), Assumption (the numbers) |
| LGN-05 | The e-mail is German and short: the code in the subject («123456 ist dein Code für STV Bero») and large in the text, a button «Anmelden» that opens `/anmelden?email=…&code=…` and signs in at once, and a line for who did not ask for it. The page takes the code out of the address bar. The code exists so that the login also works in the installed app (PWA), where a link from the mail app opens the browser instead. | Decided (E-254), Assumption (wording) |
| LGN-06 | A person who signs in for the first time gets her account then. A person without an e-mail address cannot sign in; a coach or admin enters it (PTF-11). | Decided (E-254) |
| LGN-07 | If several people share the address (a family, E-134), the code is followed by «Wer meldet sich an?» with their names; the chosen one signs in. The code stays valid until then. | Decided (E-254) |
| LGN-08 | The session lives in the cookie `stv_session` (HttpOnly, SameSite=Lax, Secure outside of dev and test). The database stores only the SHA-256 of the token, so a token read from the database signs nobody in (F-08, criterion 3). | Decided (E-256) |
| LGN-09 | A session ends after 90 days without use and after one year at the latest; then the member signs in again. Logging out ends it at once. The cookie lasts one year, so the app stays signed in after the browser is closed. | Decided (E-256), Assumption (the durations, O-33) |
| LGN-10 | Coaches and admins see on the team page (`/teams/:id`) who has never signed in: greyed out, with «Noch nie angemeldet» under the name, and «Keine E-Mail-Adresse» when there is none to sign in with. Above the sections: «N Personen haben sich noch nie angemeldet.» Players do not see it (the API leaves it out). Every member is listed from the start, also before her first login. | Decided (E-255) |
| LGN-11 | In dev, test and the hosted test environments (preview) no e-mail with a code leaves the app: it is recorded, `GET /api/test/login-mails` returns it, and `/anmelden` shows its code in a box «Testmodus» with «Code einsetzen». `/dev-login` stays and links to the login with a code. In production the e-mail goes over SMTP with the configuration of the notifications (`STV_SMTP_HOST`, `STV_MAIL_FROM`, [08-notifications.md](08-notifications.md)), for now through Resend (E-257). Login codes count toward the daily limit of the provider (BEN-24). | Decided (E-254) |

## Later

- Passkeys (fingerprint, face) as a second, faster way, first for admins and coaches.
- One account for several people (parents for children, PTF-09): today the choice of LGN-07 signs in one person each time.
