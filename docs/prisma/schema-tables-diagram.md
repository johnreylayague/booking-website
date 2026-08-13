# Prisma Schema — Tables Diagram

Your schema has **18 tables** in 3 groups: booking domain, auth (better-auth), and RBAC.

**Booking domain**

```
sport_type                     venue
├─ id (PK, int)                ├─ id (PK, int)
├─ uuid (uniq)                 ├─ uuid (uniq)
├─ name (uniq)                 ├─ name
└─ description?                ├─ address
      │                        ├─ location (idx)
      │                        ├─ coordinates? (json)
      │                        └─ createdAt / updatedAt
      │                              │
      └──────────┐      ┌────────────┘
                 ▼      ▼
              court
              ├─ id (PK, int) / uuid
              ├─ venueId ──► venue.id      (CASCADE)
              ├─ sportTypeId ──► sport_type.id
              ├─ name, description?
              ├─ images / amenities / rules (json)
              ├─ pricePerHour Decimal(12,2) (idx)
              ├─ rating Decimal(3,2), reviewCount
              ├─ location (idx), coordinates? (json)
              └─ createdAt / updatedAt
                 │
    ┌────────────┼────────────┬─────────────┐
    ▼            ▼            ▼             ▼
operating_hours  blocked_slot  review      booking
├─ courtId       ├─ courtId    ├─ courtId  ├─ id (PK, uuid str)
├─ dayOfWeek     ├─ date       ├─ userId ──┤ ├─ referenceNumber (uniq)
├─ openTime      ├─ time       ├─ rating   ├─ userId ──► user.id
├─ closeTime     ├─ reason?    │  Dec(2,1) ├─ courtId ──► court.id
├─ closed        └─ createdAt  ├─ comment  ├─ date / startTime / endTime
└─ uniq(courtId,               └─ createdAt├─ duration (default 1)
        dayOfWeek)                         ├─ subtotal / convenienceFee / total
                                           ├─ status  BookingStatus
                                           ├─ paymentMethod? PaymentMethod
                                           └─ idx(courtId, date)
```

**Auth (better-auth)**

```
user  (id String PK)
├─ name, email (uniq), emailVerified Bool, image?
├─ createdAt / updatedAt
└─ relations ─┬─► session   (token uniq, expiresAt, ip, userAgent)   CASCADE
              ├─► account   (providerId, accessToken, refreshToken…) CASCADE
              ├─► profile   (1:1)                                    CASCADE
              ├─► review    (1:N)
              ├─► booking   (1:N)
              ├─► auth_user_group (1:N)
              └─► auth_user_role  (1:N)

profile (1:1 with user)
├─ userId (uniq) ──► user.id
├─ fullName, email (uniq), phoneNumber?, password?
├─ emailVerified?, image?
└─ profileStatus  ProfileStatus (ACTIVE | SUSPENDED)

verification  (standalone: identifier, value, expiresAt)
```

**RBAC (group → role → permission)**

```
user ──┬─ auth_user_group ─── auth_group ─── auth_group_role ──┐
       │   uniq(userId,        (slug uniq,     uniq(groupId,   │
       │        groupId)        name uniq)          roleId)    │
       │                                                       ▼
       └─ auth_user_role ────────────────────────────────► auth_role
             uniq(userId, roleId)                          (slug uniq,
                                                            name uniq)
                                                                │
                                                    auth_role_permission
                                                    uniq(roleId, permissionId)
                                                                │
                                                                ▼
                                                        auth_permission
                                                        ├─ resource
                                                        ├─ action
                                                        └─ key (uniq)
                                                           "users.view"
```

**Enums**

```
ProfileStatus  : ACTIVE | SUSPENDED
BookingStatus  : CONFIRMED | CANCELLED | COMPLETED | REFUNDED
PaymentMethod  : GCASH | MAYA | CARD
```

In plain English: a venue holds many courts, each court belongs to one sport type and carries its schedule (operating hours), blackout times (blocked slots), reviews, and bookings. A user is the better-auth identity, with a separate profile table for app-side details, and permissions reach the user two ways — through groups (user → group → role → permission) or directly (user → role → permission).
