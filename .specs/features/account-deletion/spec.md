# Account deletion and privacy link (App Store 5.1.1)

**Status: requested by the owner on 2026-12-14.** Backend: `account-deletion` in the private repository (`POST /auth/mobile/delete-account`).

- ACDEL-01 WHEN the student opens Perfil THEN the app SHALL offer "Excluir minha conta" and "Política de privacidade".
- ACDEL-02 WHEN the student opens the deletion form THEN the app SHALL say what is erased, that it cannot be undone, and ask for the password.
- ACDEL-03 WHEN the student submits THEN the app SHALL ask for a confirmation and send nothing before it.
- ACDEL-04 WHEN the server confirms THEN the app SHALL erase the drafts, queue and stored responses, end the session and say the account was erased.
- ACDEL-05 IF the server refuses or does not answer THEN the app SHALL keep the session and the local data and say why (wrong password, too many attempts, unconfirmed, failure).
- ACDEL-06 WHILE offline the app SHALL block the submit.
- ACDEL-07 WHEN the student taps "Política de privacidade" THEN the app SHALL open the public page of the same server.

Guideline: App Store Review 5.1.1(i) (privacy link in the app) and 5.1.1(v) (account deletion).
