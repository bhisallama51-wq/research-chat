# AcademiaFeed Security Specification

## Data Invariants
1. A post must have a verified author.
2. Only the Owner role can modify system settings or delete any content.
3. Users cannot elevate their own roles (role is immutable for clients).
4. System logs are primarily for the owner to monitor AI behavior.

## The Dirty Dozen Payloads (Rejection Targets)
1. Creating a post with a fake authorId.
2. Updating a user profile to set `role: 'owner'`.
3. Creating a post with a 1MB title (resource exhaustion).
4. Reading system logs as a standard 'topper' user.
5. Deleting someone else's research paper.
6. Creating a post without being email-verified.
7. Spoofing a SystemLog source from a client.
8. Updating the core `disciplines` list of a Forum as a non-owner.
9. Rapid-fire post creation (simulated rate limit via client-side check + rules validation).
10. Injecting malicious scripts into post content (Markdown sanitization handled by renderer).
11. Reading PII of other scholars (users split collection logic).
12. Modifying the `timestamp` of a post to the past.

## Test Matrix
| Feature | Owner | Professor | Topper | Guest |
|---------|-------|-----------|--------|-------|
| Create Post | ✅ | ✅ | ✅ | ❌ |
| Delete Any Post | ✅ | ❌ | ❌ | ❌ |
| Read Logs | ✅ | ❌ | ❌ | ❌ |
| Set Role | ❌ | ❌ | ❌ | ❌ |
