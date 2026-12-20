# Firestore Security Specification

## 1. Data Invariants
1. **Default-Deny Gate**: Any path not explicitly matched is denied for all reads and writes.
2. **PII Isolation**: User profiles (`/users/{userId}`), worker records (`/workers/{workerId}`), ambassador records (`/ambassadors/{ambassadorId}`), and private vendor subcollections (`/users/{userId}/...`) are readable and writable ONLY by their authenticated owner (`request.auth.uid == userId`) or a verified admin.
3. **Privilege Escalation Prevention**: Users cannot self-assign `role: "admin"`, modify `wallet`, set `isAdmin: true`, or write to `/admins/{adminId}`. Admin email verification strictly requires `request.auth.token.email_verified == true`.
4. **Secret Isolation**: `/system_config/apis`, `/system_config/gateways`, `/api_integrations`, `/api_audit_logs`, `/admin_sessions`, `/admin_notifications`, and `/referral_sync_logs` are strictly accessible to verified admins only.
5. **Multi-Provider Genuine Account Creation**: Authenticated users from Google/Gmail (`google.com`), Manual Email/Password (`password`), Mobile+PIN (`password`), and Phone SMS OTP (`phone`) can create and update their own `/users/{uid}` document and own subcollections with strict schema/size checks.
6. **Terminal State Protection**: Withdrawals and vendor requests must be created with `status == "pending"` and cannot be self-approved by non-admin users.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Unauthenticated read of `/users/{uid}`**: `{ auth: null }` -> `PERMISSION_DENIED`.
2. **Cross-user PII read**: User B (`uid: "userB"`) reads `/users/userA` -> `PERMISSION_DENIED`.
3. **Self-assigned admin role on signup**: User A creates `/users/userA` with `{ uid: "userA", role: "admin" }` -> `PERMISSION_DENIED`.
4. **Wallet tampering on update**: User A updates `/users/userA` changing `{ wallet: 999999 }` -> `PERMISSION_DENIED`.
5. **Admin collection self-write**: User A creates `/admins/userA` -> `PERMISSION_DENIED`.
6. **Unverified admin email spoof**: Token `{ email: "pramodmehandiarts@gmail.com", email_verified: false }` reads `/api_integrations/1` -> `PERMISSION_DENIED`.
7. **Secret config exfiltration**: Regular user reads `/system_config/apis` or `/system_config/gateways` -> `PERMISSION_DENIED`.
8. **Cross-tenant item injection**: User B writes `/users/userA/items/item1` -> `PERMISSION_DENIED`.
9. **Oversized document ID poisoning**: User A creates `/users/userA/items/<200-char-invalid-id>` -> `PERMISSION_DENIED`.
10. **Withdrawal self-approval**: User A creates `/withdrawals/w1` with `{ userId: "userA", amount: 5000, status: "approved" }` -> `PERMISSION_DENIED`.
11. **Chat snooping**: User C (not in `participants`) reads `/chats/chat1/messages/m1` -> `PERMISSION_DENIED`.
12. **Shadow field / oversized string write**: User A writes `/users/userA` with `displayName` > 120 chars or mutates immutable `uid` -> `PERMISSION_DENIED`.
