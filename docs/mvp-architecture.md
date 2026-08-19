# MVP Architecture - Pickup Sports Platform

## 1. Product Scope

The first production loop is:

1. Player joins a group.
2. Player signs up for the next game.
3. Admin confirms attendance.
4. Admin creates balanced teams.
5. Matches are played and scored.
6. MMR and XP are awarded from auditable ledgers.
7. Players vote for awards.
8. Player cards, leaderboards, streaks, FORM, attributes, and OVR update.

Basketball is the first sport, but the data model is built around organizations, groups, sports, and configurable sport rules.

## 2. System Architecture

Target stack:

- Next.js App Router, React, TypeScript.
- Tailwind CSS and shadcn/ui for mobile-first UI.
- PostgreSQL.
- Prisma ORM.
- Server-side auth using email/password, argon2id or bcrypt password hashing, secure HTTP-only session cookies.
- Docker Compose for Next.js, PostgreSQL, and a future Nginx edge.

Runtime shape:

```text
Internet
  -> Nginx / reverse proxy
  -> Next.js server routes and server actions
  -> Prisma
  -> PostgreSQL
```

Core backend rules:

- Never trust `organizationId`, `groupId`, `userId`, or `playerProfileId` from the client without server-side membership checks.
- All data access starts from the authenticated user and active membership.
- Business logic lives in `src/domain`, not React components.
- XP, MMR, FORM, OVR, and attributes are separate concepts and separate calculations.
- Auditable events use append-only history or ledger tables where correctness matters.

## 3. Authorization Model

Roles:

- `OWNER`: full organization control.
- `ADMIN`: event, attendance, teams, matches, results, and player management.
- `PLAYER`: profile, signup, stats, voting, rankings.

Membership levels:

- `OrganizationMembership` grants tenant-level access.
- `GroupMembership` grants access to a specific sports group.
- `PlayerProfile` is the sports identity within one group.

Required service checks:

- `requireUser()`: validates session cookie.
- `requireOrganizationMembership(userId, organizationId)`.
- `requireGroupMembership(userId, groupId)`.
- `requireGroupRole(userId, groupId, ["OWNER", "ADMIN"])`.
- `getAuthorizedPlayerProfile(userId, groupId)`.

Tenant isolation rule:

```text
client supplies groupId
  -> server loads group with organization
  -> server verifies current user has ACTIVE organization membership
  -> server verifies current user has ACTIVE group membership
  -> only then query event/player/match data scoped by that group
```

## 4. Database Schema

The concrete Prisma schema is in `prisma/schema.prisma`.

Main aggregates:

- Identity: `User`, `Session`.
- Tenancy: `Organization`, `OrganizationMembership`, `Group`, `GroupMembership`, `InviteToken`.
- Sports setup: `Sport`, `Season`.
- Profiles: `PlayerProfile`, `PlayerSelfAssessment`, `PlayerAttributes`.
- Scheduling: `Event`, `Attendance`, `AttendanceHistory`.
- Gameplay: `Team`, `TeamMember`, `Match`, `MatchParticipant`.
- Rating: `RatingHistory`.
- Gamification: `XpRule`, `XpTransaction`, `LevelConfig`, `Achievement`, `PlayerAchievement`.
- Voting: `VoteSession`, `VoteChoice`, `VoteResult`.
- PWA/future notifications: `PushSubscription`.
- Audit: `AuditLog`.

Important constraints:

- One user can have many organization memberships, group memberships, and player profiles.
- `PlayerProfile` is unique per `(userId, groupId)`.
- `InviteToken.tokenHash` stores only a hash, never the raw token.
- `VoteChoice` is unique per `(voteSessionId, category, voterProfileId)`.
- `XpTransaction.idempotencyKey` prevents duplicate awards.
- `RatingHistory` is append-only per `(playerProfileId, matchId)`.
- `VOTE_CAST` awards `+1 XP` once per player, vote session, and category for casting a valid vote.

## 5. Project Directory Structure

```text
.
├── prisma/
│   ├── schema.prisma
│   └── seed.ts
├── src/
│   ├── app/
│   │   ├── (auth)/
│   │   │   ├── login/
│   │   │   └── register/
│   │   ├── app/
│   │   │   ├── page.tsx
│   │   │   ├── join/[inviteToken]/
│   │   │   ├── games/
│   │   │   ├── games/[eventId]/
│   │   │   ├── rankings/
│   │   │   ├── players/
│   │   │   ├── players/[playerId]/
│   │   │   └── profile/
│   │   └── api/
│   │       ├── auth/
│   │       ├── events/
│   │       ├── attendance/
│   │       ├── teams/
│   │       ├── matches/
│   │       ├── voting/
│   │       └── invites/
│   ├── components/
│   │   ├── app-shell/
│   │   ├── navigation/
│   │   └── ui/
│   ├── features/
│   │   ├── dashboard/
│   │   ├── events/
│   │   ├── player-card/
│   │   ├── rankings/
│   │   └── voting/
│   ├── domain/
│   │   ├── achievements/
│   │   ├── attendance/
│   │   ├── authorization/
│   │   ├── rating/
│   │   ├── stats/
│   │   ├── teams/
│   │   ├── voting/
│   │   └── xp/
│   ├── db/
│   │   └── prisma.ts
│   └── lib/
│       ├── auth/
│       ├── env.ts
│       ├── rate-limit.ts
│       └── validation.ts
├── tests/
│   ├── attendance/
│   ├── authorization/
│   ├── rating/
│   ├── teams/
│   ├── voting/
│   └── xp/
├── public/
│   ├── manifest.webmanifest
│   └── icons/
├── Dockerfile
├── docker-compose.yml
├── .env.example
└── README.md
```

## 6. Screens and Routes

Auth/onboarding:

- `/register`: create account.
- `/login`: login.
- `/app/onboarding`: choose create group or join group.
- `/app/join/[inviteToken]`: validate invite and create memberships/profile.

Player app:

- `/app`: dashboard with next game as the primary card.
- `/app/games`: upcoming and previous events.
- `/app/games/[eventId]`: signup, player list, waitlist, teams, matches, voting summary.
- `/app/rankings`: MMR, XP, attendance, wins, win rate, MVP, defender, team player.
- `/app/players`: group player directory.
- `/app/players/[playerId]`: public-in-group player card.
- `/app/profile`: own profile editor and own stats.

Admin routes:

- `/app/admin/events/new`: create one-off or recurring event.
- `/app/games/[eventId]/admin`: check-in, close/open signup, balance teams, record results, finalize voting.
- `/app/admin/invites`: create and revoke invite links.
- `/app/admin/group`: group settings.

API/server-action surface:

- Auth: register, login, logout.
- Invites: create, revoke, accept.
- Events: create, update status, list next/previous.
- Attendance: set status, check in.
- Teams: balance, create, move player.
- Matches: create, start, finish, record result.
- Voting: open session, cast/change vote, close/finalize.
- Rankings/stats: read-only computed endpoints.

## 7. MMR Algorithm v1

Use an ELO-inspired team rating calculation.

Inputs:

- Match participants.
- Team assignment.
- Score result.
- Each player's rating before the match.

Team rating:

```text
teamRating = average(player.currentMmr for players in team)
```

Expected score:

```text
expectedA = 1 / (1 + 10 ^ ((teamRatingB - teamRatingA) / 400))
expectedB = 1 - expectedA
```

Actual score:

```text
win  = 1
draw = 0.5
loss = 0
```

Delta:

```text
baseDelta = K * (actual - expected)
```

Recommended MVP constants:

- `K = 24` for normal matches.
- `K = 16` when score margin is very small or match is short.
- Optional margin multiplier capped at `1.25`.

Player update:

```text
playerDelta = round(baseDelta * participationWeight)
ratingAfter = ratingBefore + playerDelta
```

For MVP, `participationWeight = 1` because box-score/minutes tracking is out of scope.

Transactional behavior:

1. Lock or transactionally read match and participants.
2. Ensure match is `FINISHED` and has not already produced rating history.
3. Insert one `RatingHistory` row per participant.
4. Update `PlayerProfile.currentMmr`.
5. Write `AuditLog`.

Important: XP is never an input to MMR.

## 8. Team Balancer v1

Goal: minimize average team power difference for 2 or 3 teams.

Eligible players:

- `Attendance.checkedIn = true`.
- `Attendance.registeredStatus = GOING`.
- Must belong to the event group.

Player power:

```text
ratingScore = normalize(currentMmr, groupMinMmr, groupMaxMmr) * 100
heightScore = normalize(heightCm, groupMinHeight, groupMaxHeight) * 100
positionScore = position coverage contribution
selfAssessmentScore = small style diversity bonus

power = ratingScore * 0.78
      + positionScore * 0.12
      + heightScore * 0.07
      + selfAssessmentScore * 0.03
```

Rules:

- XP is not used.
- MMR dominates.
- Position coverage should avoid putting all ball handlers or all bigs on one team when possible.
- Height is a minor balancing input, especially for basketball.
- Self assessment is only a weak diversity hint, not an objective skill score.

Algorithm:

1. Calculate power and metadata for each checked-in player.
2. Sort players by descending power.
3. Seed teams in snake order for 2 or 3 teams.
4. Run local search swaps:
   - Try pairwise swaps between teams.
   - Keep a swap when it improves balance score.
   - Stop after no improvement or a small iteration cap.
5. Return teams, team power, average power difference, and balance score.

Balance score:

```text
diff = max(teamAveragePower) - min(teamAveragePower)
balanceScore = clamp(100 - diff, 0, 100)
```

Manual admin moves:

- Admin can move a player between teams.
- Recalculate team powers immediately.
- Write `AuditLog` for each move.

## 9. Business Logic Modules

Pure or mostly pure functions:

- `domain/rating/calculateRating.ts`
- `domain/xp/awardXp.ts`
- `domain/xp/calculateLevel.ts`
- `domain/attendance/setAttendanceStatus.ts`
- `domain/attendance/promoteWaitlist.ts`
- `domain/teams/balanceTeams.ts`
- `domain/voting/validateVote.ts`
- `domain/voting/finalizeVoting.ts`
- `domain/xp/awardVoteCastXp.ts`
- `domain/stats/calculateAttributes.ts`
- `domain/stats/calculateForm.ts`
- `domain/stats/calculateOverallRating.ts`
- `domain/achievements/evaluateAchievements.ts`

The database-facing service layer should wrap these in transactions.

## 10. PWA Plan

Initial PWA assets:

- `public/manifest.webmanifest`.
- App icons in `public/icons`.
- `theme_color`, `background_color`, `display: "standalone"`.
- Mobile viewport metadata.

Future push architecture:

- `PushSubscription` table already exists.
- Add notification preferences later.
- Trigger notifications from event reminders, waitlist promotion, voting opened, and next game created.

## 11. Seed Plan

Development seed should create:

- Organization: `Basket Marklowice`.
- Sport: `BASKETBALL`, `teamSize = 5`, `scoreUnit = POINTS`.
- One active basketball group.
- 12 users with profiles, positions, heights, and varied MMR.
- One owner/admin user.
- One current season.
- Several finished events with attendance, check-ins, teams, matches, rating history, XP transactions, votes, and achievements.
- One upcoming open event so the dashboard is never empty.

## 12. Tests

Minimum unit tests:

- Rating: favorite win, underdog win, draw, idempotent match finalization.
- XP: ledger insert, idempotency key, level calculation.
- Attendance: max players, waitlist placement, automatic promotion.
- Voting: one vote per category, no self vote, nominee must be participant, changing vote before close.
- Teams: 2-team and 3-team balancing, XP ignored.
- Authorization: user cannot read or mutate another organization/group without membership.

Recommended stack:

- Vitest for domain unit tests.
- Prisma integration tests against a disposable PostgreSQL database for tenant isolation and transaction behavior.

## 13. Open Questions and Risks

- Role scope: the spec defines OWNER/ADMIN/PLAYER, but does not say whether admin rights are organization-wide or group-specific. The schema supports both; MVP should enforce group role first and fall back to organization owner/admin where appropriate.
- Recurring events: storing `recurrenceRule` is enough for MVP, but generation policy needs a decision: pre-generate the next N events or create occurrences lazily.
- Voting tie-breaks: the spec does not define ties. MVP should either allow multiple winners or use a deterministic tie-break. Recommendation: no winner on exact tie until admin resolves.
- MMR for uneven teams: pickup games may have uneven attendance. MVP should support uneven team sizes but show a warning when sizes differ by more than one.
- Player deletion: historical MMR, XP, match, and vote data should survive account deletion by anonymizing users rather than deleting player history.
- Waitlist fairness: timestamp order is clear, but admin overrides should be auditable.
- OVR precision: OVR should be labeled experimental and recalculated, not edited. It should not influence team balancing in v1.
- CSRF model: if using same-site HTTP-only cookies with server actions/forms, still validate mutations with origin checks and CSRF tokens for classic POST routes.
- Push notifications: iOS support depends on installed PWA behavior and user permission; architecture should not promise delivery before implementation.
