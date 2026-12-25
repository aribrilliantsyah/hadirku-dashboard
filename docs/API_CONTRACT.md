# Hadirku Dashboard — Backend API Contract

Dokumen ini merangkum seluruh endpoint, payload, query parameter, dan struktur kode yang dipakai frontend agar tim backend dapat langsung mencocokkan API tanpa perlu membaca file UI `.svelte` satu per satu.

## Struktur Kode Integrasi Backend

Seluruh komunikasi ke backend dipusatkan di `src/lib/`:

- `src/lib/api/endpoints.ts` — Daftar seluruh path endpoint API (`/api/v2/...`).
- `src/lib/api/client.ts` — HTTP client (header `Authorization: Bearer <token>`, upload `FormData`, download binary, dan sakelar mock).
- `src/lib/api/errors.ts` — Mapping error code server `{ "message": "<code>" }` ke pesan UI Bahasa Indonesia.
- `src/lib/types/*.ts` — Kontrak TypeScript Request DTO & Response model per domain (`auth`, `user`, `attendance`, `submission`, `office`, `report`, `common`).
- `src/lib/services/*.service.ts` — Fungsi pemanggilan API per modul domain.
- `src/lib/dummy/` — Data & mock API lokal untuk preview; dapat dimatikan sepenuhnya via `VITE_ENABLE_DEMO_MOCK=false`.

## Konfigurasi & Autentikasi

- **Base URL**: `${VITE_API_URL}/api/v2` (default dev proxy: `API_PROXY=http://127.0.0.1:8080`).
- **Header Auth**: `Authorization: Bearer <access_token>` (disimpan di `localStorage` key `hadirku.token`).
- **Response Error**: HTTP 4xx/5xx mengembalikan JSON `{ "message": "<error_code>" }` sesuai daftar di `src/lib/api/errors.ts`.
- **Response Paginasi**: `{ "items": T[], "total": number }` dengan query `limit`, `offset`, `q`, `sort`, serta filter spesifik endpoint.

## Daftar Endpoint

### 1. Auth & Akun (`auth.service.ts`)
| Method | Path | Payload / Query | Response |
| --- | --- | --- | --- |
| `POST` | `/auth/login` | `{ username, password }` | `{ access_token }` |
| `POST` | `/auth/logout` | — | `204 No Content` |
| `GET` | `/me` | — | `Me` |
| `PUT` | `/me/password` | `{ current_password, new_password }` | `204 No Content` |

### 2. Presensi, Rekap & Cuti (`attendance.service.ts`)
| Method | Path | Payload / Query | Response |
| --- | --- | --- | --- |
| `GET` | `/attendance/today` | — | `{ attendance: Attendance \| null }` |
| `POST` | `/attendance/check-in` | `{ mode: "wfo" \| "wfh", latitude, longitude }` | `Attendance` |
| `POST` | `/attendance/check-out` | `{ latitude, longitude }` | `Attendance` |
| `GET` | `/attendance/monitor` | `?date=&state=&q=&sort=&limit=&offset=` | `Page<MonitorRow> & { counts: StateCounts }` |
| `GET` | `/recap` | `?month=YYYY-MM` | `Recap` |
| `GET` | `/leave-balance` | — | `{ year, remaining }` |
| `GET` | `/leave-balances` | `?year=&limit=&offset=` | `Page<EmployeeBalance>` |

### 3. Pengajuan & Persetujuan (`submission.service.ts`)
| Method | Path | Payload / Query | Response |
| --- | --- | --- | --- |
| `GET` | `/submissions` | `?scope=mine\|filed&kind=&status=&from=&to=&q=&sort=&limit=&offset=` | `Page<NamedSubmission>` |
| `POST` | `/submissions` | `{ kind, work_date, reason, attachment?, absence_type_id?, user_id? }` | `NamedSubmission` |
| `GET` | `/submissions/{id}/approvals` | — | `ApprovalStep[]` |
| `POST` | `/submissions/{id}/decision` | `{ status: "approved" \| "rejected" \| "cancelled" }` | `NamedSubmission` |
| `POST` | `/overtime/start` | — | `NamedSubmission` |
| `POST` | `/overtime/{id}/end` | — | `NamedSubmission` |
| `GET` | `/approvals` | `?kind=&q=&sort=&limit=&offset=` | `Page<PendingApproval>` |
| `GET` | `/approvals/decided` | `?kind=&decision=&q=&limit=&offset=` | `Page<DecidedApproval>` |

### 4. Tim (`team.service.ts`)
| Method | Path | Payload / Query | Response |
| --- | --- | --- | --- |
| `GET` | `/team` | `?state=&q=&sort=&limit=&offset=` | `Page<TeamMember> & { counts: StateCounts }` |

### 5. Pengguna & Struktur Atasan (`user.service.ts`)
| Method | Path | Payload / Query | Response |
| --- | --- | --- | --- |
| `GET` | `/users` | `?active=&role=&supervisor_id=&q=&sort=&limit=&offset=` | `Page<UserListItem>` |
| `GET` | `/users/hierarchy` | — | `HierarchyNode[]` |
| `GET` | `/users/{id}` | — | `Profile` |
| `POST` | `/users` | `CreateUserPayload` | `UserListItem` |
| `PUT` | `/users/{id}` | `UpdateUserPayload` | `UserListItem` |
| `DELETE` | `/users/{id}/device` | — | `204 No Content` |
| `PUT` | `/users/{id}/password` | `{ new_password }` | `204 No Content` |

### 6. Pengaturan Kantor (`office.service.ts`)
| Method | Path | Payload / Query | Response |
| --- | --- | --- | --- |
| `GET` | `/office` | — | `Office` |
| `PUT` | `/office` | `Office` | `Office` |
| `GET` | `/absence-types` | — | `AbsenceType[]` |
| `POST` | `/absence-types` | `{ name, cut_annual_leave }` | `AbsenceType` |
| `PUT` | `/absence-types/{id}` | `{ name, cut_annual_leave, active }` | `AbsenceType` |
| `GET` | `/holidays` | `?year=&limit=&offset=` | `Page<Holiday>` |
| `PUT` | `/holidays/{YYYY-MM-DD}` | `{ name }` | `Holiday` |
| `DELETE` | `/holidays/{YYYY-MM-DD}` | — | `204 No Content` |

### 7. Laporan & Berkas (`report.service.ts`, `file.service.ts`)
| Method | Path | Payload / Query | Response |
| --- | --- | --- | --- |
| `GET` | `/reports` | `?start_date=&end_date=&year=&q=&limit=&offset=` | `Page<Report>` |
| `POST` | `/reports` | `{ month: "YYYY-MM", title }` | `{ id: number }` |
| `GET` | `/reports/{id}` | — | `ReportSnapshot` |
| `GET` | `/reports/{id}/export` | — | Binary Excel (`.xlsx`) |
| `POST` | `/uploads` | `multipart/form-data` field `file` | `{ id: string }` |
| `GET` | `/uploads/{id}` | — | Binary file |
