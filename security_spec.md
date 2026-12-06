# Frameward Security Specification

## 1. Data Invariants
1. **Strict Ownership & PII Isolation**: Every user document (`private/profile`, `private/taste_sync`, `watchlist/{titleId}`, `interactions/{titleId}`, `platforms/{platformId}`) is strictly scoped to `request.auth.uid == userId` with `request.auth.token.email_verified == true`.
2. **Identity Integrity**: The `uid` field inside every document must equal `request.auth.uid` on create and remain immutable on update.
3. **Path-Field Consistency**: For `watchlist/{titleId}`, `interactions/{titleId}`, and `platforms/{platformId}`, the document ID must match the embedded `titleId` or `platformId` and pass `isValidId()`.
4. **Temporal Integrity**: `createdAt`/`addedAt`/`connectedAt` must equal `request.time` on create and remain immutable on update; `updatedAt` must equal `request.time` on create and update.
5. **Bounded Payloads & Total Array Guarding**: All strings have explicit `.size()` bounds and `watchedEpisodeKeys` is capped at `<= 200` elements with first-element string verification.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated read on `/users/u1/private/profile` -> `PERMISSION_DENIED`
2. Cross-user read on `/users/u2/watchlist/m1` by `u1` -> `PERMISSION_DENIED`
3. Unverified email (`email_verified: false`) writing `/users/u1/watchlist/m1` -> `PERMISSION_DENIED`
4. Shadow field injection (`isAdmin: true`) in `/users/u1/private/profile` -> `PERMISSION_DENIED`
5. Identity spoofing (`uid: "u2"`) writing `/users/u1/interactions/m1` -> `PERMISSION_DENIED`
6. Path ID poisoning (`titleId: "bad/id/../../"`) on `/users/u1/watchlist/...` -> `PERMISSION_DENIED`
7. Client-forged `createdAt` timestamp on profile create -> `PERMISSION_DENIED`
8. Mutating immutable `addedAt` or `uid` during watchlist update -> `PERMISSION_DENIED`
9. Invalid enum `reaction: "super_like"` in `/users/u1/interactions/m1` -> `PERMISSION_DENIED`
10. Oversized `notes` (>500 chars) in `/users/u1/watchlist/m1` -> `PERMISSION_DENIED`
11. Unbounded `watchedEpisodeKeys` (>200 items) or non-string element `[123]` -> `PERMISSION_DENIED`
12. Querying another user's `/users/u2/watchlist` collection (`list`) -> `PERMISSION_DENIED`
