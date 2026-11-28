# AABE 2036 Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Default-Deny Baseline**: Every path not explicitly matched is denied (`allow read, write: if false`).
2. **Identity Integrity & Verified Email**: All authenticated writes require `request.auth != null` and `request.auth.token.email_verified == true`. Every owner/uid field in incoming data (`uid`, `ownerUid`) must strictly match `request.auth.uid` and remain immutable after creation.
3. **PII Isolation (Split Collection)**: Email addresses live exclusively in `/users/{userId}/private/info`, never in public collections, and are readable/writable only by `request.auth.uid == userId`.
4. **Master Gate Relational Sync**: `/businesses/{businessId}/mapPins/{pinId}` documents cannot be created, updated, read, or deleted unless the parent `/businesses/{businessId}` document exists and its `ownerUid == request.auth.uid`.
5. **Path Variable & Payload Size Hardening**: All document IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), and every string/coordinate is strictly bounded (`name <= 120`, `title <= 100`, `note <= 240`, `lat` in `[-90, 90]`, `lng` in `[-180, 180]`).
6. **Temporal Integrity & Terminal State Locking**: `createdAt` and `updatedAt` must equal `request.time`. Once a `BusinessWorkspace` transitions to `status == 'archived'`, no further mutations are permitted.
7. **Query-Side Enforcement**: `allow list` on `/businesses` enforces `resource.data.ownerUid == request.auth.uid` without `get()` calls.

## 2. The "Dirty Dozen" Payloads (Expected: `PERMISSION_DENIED`)
1. **Identity Spoofing on Business Create**: Authenticated as `userA`, write `/businesses/biz_1` with `ownerUid: "userB"`.
2. **Unverified Email Write**: Authenticated with `email_verified: false`, write `/users/userA/private/info`.
3. **Shadow / Ghost Field Injection**: Write `/businesses/biz_1` with valid fields plus `isVerified: true`.
4. **PII Cross-User Read**: Authenticated as `userB`, `get(/users/userA/private/info)`.
5. **Blanket List Query Scraping**: Authenticated as `userB`, list `/businesses` without filtering `where('ownerUid', '==', 'userB')`.
6. **Orphaned MapPin Creation**: Create `/businesses/nonexistent_biz/mapPins/pin_1` where parent workspace does not exist.
7. **Cross-Owner MapPin Hijack**: Authenticated as `userB`, create `/businesses/biz_owned_by_A/mapPins/pin_1`.
8. **ID Poisoning Attack**: Create `/businesses/bad$id..1500chars` violating `isValidId()`.
9. **Client Timestamp Forgery**: Create `/businesses/biz_1` with `createdAt` set to a past client timestamp (`!= request.time`).
10. **Immutable Owner Mutation**: Update `/businesses/biz_1` attempting to change `ownerUid` or `createdAt`.
11. **Terminal State Bypass**: Update `/businesses/biz_archived` (where `existing().status == 'archived'`) back to `status: 'active'`.
12. **Coordinate / String Overflow Poisoning**: Create `/businesses/biz_1/mapPins/pin_1` with `lat: 999` or a 5,000-character `note`.
