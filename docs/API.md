# What the station needs from the API

All answers use the backend's envelope: `{ "status": true, "data": … }` on success,
`{ "error": "…" }` on failure. The session travels in the cookie the login sets (and, if the
login answers a `token`, as `Authorization: Bearer`).

## Existing endpoints (used by the panel too)

### `POST /auth/login`

Body: the panel's. The 8-digit PIN of the door staff goes as `password` (it is also what the
panel sends when the account is activated):

```json
{ "email": "pgomez@sanmartin.edu.pe", "password": "24681012" }
```

Answer: the same `data` as the panel's login, with `school`:

```json
{
  "expiresAt": "2026-11-21T15:03:38.833Z",
  "user": {
    "id": "…", "email": "pgomez@sanmartin.edu.pe", "name": "Pedro Gómez",
    "roleId": "…", "role": "DOOR_STAFF", "schoolId": "…",
    "school": { "id": "…", "name": "Colegio San Martín", "slug": "sanmartin" },
    "status": 1, "lastLoginAt": "…"
  }
}
```

- `401`: wrong email or PIN. `403`: the account cannot open a station.
- The station only opens for the role `DOOR_STAFF` and an account with a school. Any
  other account is signed out again (`POST /auth/logout`).

### `GET /stations?schoolId=…&status=1&page=1&pageSize=100`

The school's stations, to choose which one this device is: `data: [{ id, name, code, … }]`.

## Proposed endpoints (station only)

### `GET /stations/{stationId}/roster`

The staff the station recognizes, with their shift (same shape as `GET /shifts`) and their work
periods of the last day (to decide entry or exit, also offline):

```json
[
  {
    "id": "…", "fullName": "Juan Ríos", "firstName": "Juan",
    "shift": {
      "name": "Mañana docentes", "type": "FIXED", "startTime": "07:30", "endTime": "13:30",
      "includesBreak": false, "breakStart": null, "breakEnd": null,
      "breakDeductionMin": 0, "graceMin": 10, "countOvertime": true
    },
    "periods": [{ "entryAt": "2026-11-22T12:24:00Z", "exitAt": null, "autoClosed": false }]
  }
]
```

`shift: null` means no shift assigned: the station does not punch that person.

### `POST /stations/{stationId}/punches`

One punch. The station sends them in order and retries after a failure, so `id` (made by the
station) must make the call idempotent.

```json
{
  "id": "6f1c…", "personId": "…", "type": "EXIT", "at": "2026-11-22T18:41:00Z",
  "lateMin": 0, "workedMin": 377, "overtimeMin": 0,
  "autoClosed": false, "authorizedBy": null
}
```

- `type`: `ENTRY` or `EXIT`.
- `autoClosed: true`: an exit the station closed 16 hours after the entry.
- `authorizedBy`: the door staff member who forced the exit with their PIN.

### `POST /stations/pin-checks`

Checks a door staff PIN on the server (never on the screen). Body `{ "pin": "24681012" }`.

- Right PIN: `data: { "id": "…", "fullName": "Pedro Gómez" }`.
- Wrong PIN: `403` or `422`. The station locks after 3 wrong PINs for 5 minutes; the server should
  apply its own limit too.

## Proposed endpoints: students (phase 2)

### `GET /stations/{stationId}/directory`

Everything the station needs to let students in and out, also without internet: the students,
the guardians with an approved face, who may pick up whom, and today's movements.

```json
{
  "students": [
    {
      "id": "…", "fullName": "Mateo Quispe", "classroom": "3.° B", "dni": "73452101",
      "badgeCode": "SM-2026-0347", "canLeaveAlone": false,
      "movements": [{ "kind": "ENTRY", "at": "2026-10-07T12:40:00Z", "by": "BADGE" }]
    }
  ],
  "guardians": [{ "id": "…", "fullName": "Jorge Quispe", "relationship": "papá" }],
  "authorizations": [
    { "guardianId": "…", "studentId": "…", "dniVerified": true, "allowedWeekdays": null }
  ]
}
```

- `badgeCode`: the random code of the badge's QR (no personal data). A reprinted badge gets a new
  one and the old one stops working.
- `movements`: only today's (Lima). `by`: `BADGE`, `DNI`, `GUARDIAN_FACE`, `PICKUP_CODE`, `STAFF`.
- `dniVerified: false`: the guardian's first pickup; the door staff checks the DNI once.
- `allowedWeekdays`: a judicial restriction, the only weekdays allowed (0 = Sunday … 6 =
  Saturday). `null`: no restriction.

### `POST /stations/{stationId}/movements`

One entry or exit of a student. Sent in order and retried like the punches, so `id` (made by the
station) must make it idempotent. The server tells the guardians.

```json
{
  "id": "…", "studentId": "…", "type": "EXIT", "at": "2026-10-07T18:30:00Z",
  "by": "PICKUP_CODE", "guardianId": null, "code": "482913", "authorizedBy": "Pedro Gómez"
}
```

- `guardianId`: who picked up (`GUARDIAN_FACE`) or dropped off (an `ENTRY` right after the
  guardian's face).
- `code`: the pickup code used; the server marks it as used.
- `authorizedBy`: the door staff who authorized it with their PIN. With `GUARDIAN_FACE`, it means
  the guardian's DNI was checked: the server sets `dniVerified`.

### `GET /pickup-codes/{code}`

Checks a one-time pickup code (6 digits) that a parent generated in the app.

```json
{
  "code": "482913", "studentId": "…", "pickerName": "Silvia Paredes",
  "pickerDniLast4": "5521", "generatedBy": "Ana Torres", "generatedAt": "2026-10-07T18:00:00Z"
}
```

- Unknown, used or expired: `404` (or `410`). The station locks the code entry after 3 wrong
  codes for 5 minutes.

### `POST /stations/{stationId}/restriction-alerts`

A guardian with a judicial restriction tried to pick up on a day not allowed. The server tells the
school's administrators at once. Body `{ "guardianId": "…", "studentId": "…", "at": "…" }`.
