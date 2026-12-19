# Staff access rollout

Before deploying this change, confirm an independent Django administrator can manage accounts. Keep that access available throughout the migration. The following settings apply to the Firebase API and application portal. Django's separate admin site still requires its own account controls.

1. Review current staff and superuser assignments against authorized team members. Remove obsolete privileges through the existing administrator process. Existing database roles are not automatically deleted.
2. Check each staff member's Firebase UID and verified email in the intended Firebase project. Match the Django username exactly to the UID and the Django email to the verified email. Require is_active and grant is_staff through trusted administration. Normal portal access requires no superuser role.
3. Set FIREBASE_ADMIN_UIDS in the **backend** environment to a comma-separated list of approved UIDs. An empty list denies staff access. ADMIN_EMAILS no longer grants privileges. Configure Firebase Admin credentials with permission to check token revocation. Restart Django after settings changes.
4. Test sign-in with a staff account and with an ordinary account in staging. Verify that staff can review applications, students can read only their own applications, and support contacts appear. Check the existing secondary portal login. Removing a UID also requires restarting all backend workers. Revoke sessions and remove obsolete database roles separately.
5. Review prior Pro grants against payment and points records, including legitimate lifetime plans. Ordinary profile edits no longer change Firebase identity, points or Pro status. There is no automatic change to existing entitlements. No schema migration is needed.

Install both client lockfiles with npm ci. The web update includes Next 16.5.3. Both clients pin a patched gRPC implementation under Firestore and mobile pins shell-quote. Exercise Firebase and mobile builds in staging before release.
