# Menuslip Firestore Security Specification

## 1. Data Invariants
1. Every document in `/caterers/{catererId}` must have a valid slug ID (`^[a-z0-9-]+$`) matching its `slug` field.
2. Public end buyers (`request.auth == null`) may only perform single-document `get` on published caterers (`isPublished == true`). Public `list`, `create`, `update`, and `delete` are strictly denied.
3. Only verified superadmins (`request.auth != null && request.auth.token.email_verified == true` and bootstrapped email or `/admins/{uid}` entry) may list, create, update, or delete catering businesses.
4. Every string field enforces strict `.size()` bounds; every array (`gallery`, `packages`, `dishes`, `addOns`) enforces strict maximum length bounds and element type checking.
5. `ownerId`, `createdAt`, and `slug` are immutable after document creation; `createdAt` and `updatedAt` must equal `request.time`.
6. `/admins/{adminUid}` is never readable or writable by non-admin users.

## 2. Dirty Dozen Adversarial Payloads
1. **Unauthenticated Write**: Create `/caterers/fake-caterer` without auth -> `PERMISSION_DENIED`.
2. **Unverified Admin Spoof**: Write with admin email where `email_verified == false` -> `PERMISSION_DENIED`.
3. **Public Collection Scraping**: `list` query on `/caterers` without admin auth -> `PERMISSION_DENIED`.
4. **Unpublished Draft Leak**: `get` on `/caterers/draft-biz` where `isPublished == false` without admin auth -> `PERMISSION_DENIED`.
5. **Shadow / Ghost Field Injection**: Admin create/update including extra field `isSuperVerified: true` -> `PERMISSION_DENIED`.
6. **ID Poisoning**: Create `/caterers/` with 200-char or invalid punctuation ID -> `PERMISSION_DENIED`.
7. **Slug Mismatch**: Create `/caterers/royal-spice` with `slug: "other-slug"` -> `PERMISSION_DENIED`.
8. **Invalid Operating Mode**: Update `operatingMode: "Z"` -> `PERMISSION_DENIED`.
9. **Array Flooding**: Update `dishes` with 200 items (> 150 cap) -> `PERMISSION_DENIED`.
10. **Immutable Field Tampering**: Update changing `createdAt`, `ownerId`, or `slug` -> `PERMISSION_DENIED`.
11. **Client Timestamp Spoofing**: Create/update with client-forged `updatedAt` != `request.time` -> `PERMISSION_DENIED`.
12. **Privilege Escalation on `/admins`**: Non-admin creating `/admins/{selfUid}` with `role: "superadmin"` -> `PERMISSION_DENIED`.
