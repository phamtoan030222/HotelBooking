# SA: Architecture & Database Design — Hotel PMS

> Role: Solution Architect | Date: 2026-06-23 | Status: Approved by PO

---

## PO Decisions (confirmed)

| OQ | Quyết định |
|---|---|
| OQ-1 | Chuyển phòng được phép ra ngoài booking gốc → cần tìm phòng trống, tính lại giá |
| OQ-2 | Có flow hủy Booking trong MVP |
| OQ-3 | OCR: **FPT.AI eKYC API** (provider phổ biến, hỗ trợ CCCD + Hộ chiếu VN) |
| OQ-4 | Mẫu biểu phường: dùng mẫu tự thiết kế, PO cung cấp sau |
| OQ-5 | Phân quyền: **RECEPTIONIST** + **MANAGER** từ MVP |
| OQ-6 | Tích hợp **VNPay** (thanh toán online) trong MVP |
| OQ-7 | Chỉ Vietnam UTC+7, lưu UTC trong DB |

---

## 1. System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        React SPA                            │
│  (Ant Design, React Query, React Router, TypeScript)        │
└───────────────────────┬─────────────────────────────────────┘
                        │ HTTPS / REST + JWT
                        ▼
┌─────────────────────────────────────────────────────────────┐
│              Spring Boot 3.x API Server                     │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────────┐   │
│  │ booking  │ │staygroup │ │ payment  │ │   report     │   │
│  │  module  │ │  module  │ │  module  │ │   module     │   │
│  └──────────┘ └──────────┘ └──────────┘ └──────────────┘   │
│  ┌──────────┐ ┌──────────┐ ┌──────────────────────────┐    │
│  │  guest   │ │   room   │ │      common              │    │
│  │  module  │ │  module  │ │ (audit, security, config) │    │
│  └──────────┘ └──────────┘ └──────────────────────────┘    │
└───────────────┬───────────────┬───────────────┬─────────────┘
                │               │               │
                ▼               ▼               ▼
        ┌──────────┐    ┌──────────┐    ┌──────────────┐
        │PostgreSQL│    │FPT.AI OCR│    │ VNPay Gateway│
        │  16.x    │    │   API    │    │     API      │
        └──────────┘    └──────────┘    └──────────────┘
```

### Package structure (Backend)
```
com.hotel/
├── booking/
│   ├── Booking.java              (Entity)
│   ├── BookingStatus.java        (Enum)
│   ├── BookingRepository.java    (JPA)
│   ├── BookingService.java       (Business logic)
│   ├── BookingController.java    (REST)
│   ├── dto/
│   │   ├── CreateBookingRequest.java
│   │   ├── BookingResponse.java
│   │   └── BookingSummaryResponse.java
│   └── event/
│       └── BookingCreatedEvent.java
├── staygroup/
│   ├── StayGroup.java
│   ├── StayGroupStatus.java
│   ├── GuestRoomAssignment.java
│   ├── RoomTransferHistory.java
│   ├── StayGroupService.java
│   └── StayGroupController.java
├── guest/
│   ├── Guest.java
│   ├── DocType.java
│   ├── GuestService.java
│   └── ocr/
│       ├── OcrService.java       (interface)
│       └── FptAiOcrAdapter.java  (implementation)
├── room/
│   ├── Room.java
│   ├── RoomStatus.java
│   ├── RoomType.java
│   ├── RoomService.java
│   └── RoomAvailabilityService.java
├── service/                      (Dịch vụ phát sinh)
│   ├── StayService.java
│   └── StayServiceRecord.java
├── payment/
│   ├── Payment.java
│   ├── Debt.java
│   ├── PaymentMethod.java
│   ├── PaymentService.java
│   └── vnpay/
│       └── VnpayAdapter.java
├── report/
│   ├── ReportService.java
│   ├── excel/ExcelExporter.java
│   └── pdf/PdfExporter.java
└── common/
    ├── audit/AuditLog.java
    ├── security/
    │   ├── JwtUtil.java
    │   ├── SecurityConfig.java
    │   └── UserRole.java         (RECEPTIONIST, MANAGER)
    ├── exception/
    │   ├── BusinessException.java
    │   └── ErrorCode.java
    └── config/
        └── ApplicationConfig.java
```

---

## 2. Database Schema (PostgreSQL)

### Naming convention
- Table: `snake_case`, plural
- PK: `id` (UUID)
- FK: `{entity}_id`
- Timestamps: `created_at`, `updated_at` (UTC, `TIMESTAMPTZ`)
- Soft delete: `deleted_at` (nullable) — chỉ cho entity cần giữ lịch sử

---

### 2.1 users (nhân viên)

```sql
CREATE TABLE users (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username    VARCHAR(50)  NOT NULL UNIQUE,
    password    VARCHAR(255) NOT NULL,           -- bcrypt hashed
    full_name   VARCHAR(100) NOT NULL,
    role        VARCHAR(20)  NOT NULL,           -- RECEPTIONIST | MANAGER
    is_active   BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
```

---

### 2.2 room_types (loại phòng)

```sql
CREATE TABLE room_types (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code            VARCHAR(20)  NOT NULL UNIQUE,   -- SINGLE, DOUBLE, SUITE...
    name            VARCHAR(100) NOT NULL,
    description     TEXT,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
```

---

### 2.3 rooms (phòng)

```sql
CREATE TABLE rooms (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_number     VARCHAR(10)      NOT NULL UNIQUE,
    room_type_id    UUID             NOT NULL REFERENCES room_types(id),
    price_per_night NUMERIC(12, 0)   NOT NULL,      -- VNĐ, no decimals
    max_guests      SMALLINT         NOT NULL CHECK (max_guests > 0),
    status          VARCHAR(20)      NOT NULL DEFAULT 'AVAILABLE',
                    -- AVAILABLE | BOOKED | OCCUPIED | WAITING_CLEANING
    floor           SMALLINT,
    description     TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT rooms_status_check CHECK (
        status IN ('AVAILABLE','BOOKED','OCCUPIED','WAITING_CLEANING')
    )
);

CREATE INDEX idx_rooms_status ON rooms(status);
CREATE INDEX idx_rooms_type   ON rooms(room_type_id);
```

---

### 2.4 guests (khách lưu trú)

```sql
CREATE TABLE guests (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name       VARCHAR(100) NOT NULL,
    date_of_birth   DATE         NOT NULL,
    doc_type        VARCHAR(20)  NOT NULL,          -- CCCD | HO_CHIEU
    doc_number      VARCHAR(50)  NOT NULL,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT guests_doc_unique UNIQUE (doc_type, doc_number),
    CONSTRAINT guests_doc_type_check CHECK (doc_type IN ('CCCD', 'HO_CHIEU'))
);

CREATE INDEX idx_guests_doc ON guests(doc_type, doc_number);
```

---

### 2.5 bookings

```sql
CREATE TABLE bookings (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_code        VARCHAR(20)      NOT NULL UNIQUE,    -- BK-20260623-001
    representative_name VARCHAR(100)     NOT NULL,
    representative_phone VARCHAR(20),
    check_in            DATE             NOT NULL,
    check_out           DATE             NOT NULL,
    status              VARCHAR(20)      NOT NULL DEFAULT 'BOOKED',
                        -- BOOKED | CANCELLED
    deposit_amount      NUMERIC(12, 0),                      -- nullable
    cancel_reason       TEXT,
    cancelled_at        TIMESTAMPTZ,
    created_by          UUID             NOT NULL REFERENCES users(id),
    created_at          TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ      NOT NULL DEFAULT NOW(),

    CONSTRAINT bookings_dates_check CHECK (check_out > check_in),
    CONSTRAINT bookings_status_check CHECK (status IN ('BOOKED','CANCELLED'))
);

CREATE INDEX idx_bookings_status    ON bookings(status);
CREATE INDEX idx_bookings_checkin   ON bookings(check_in);
CREATE INDEX idx_bookings_code      ON bookings(booking_code);
```

---

### 2.6 booking_rooms (phòng trong booking)

```sql
CREATE TABLE booking_rooms (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id  UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    room_id     UUID NOT NULL REFERENCES rooms(id),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT booking_rooms_unique UNIQUE (booking_id, room_id)
);

CREATE INDEX idx_booking_rooms_booking ON booking_rooms(booking_id);
CREATE INDEX idx_booking_rooms_room    ON booking_rooms(room_id);
```

---

### 2.7 stay_groups (đoàn lưu trú)

```sql
CREATE TABLE stay_groups (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id  UUID        NOT NULL UNIQUE REFERENCES bookings(id),   -- 1-1
    check_in    DATE        NOT NULL,
    check_out   DATE        NOT NULL,
    status      VARCHAR(20) NOT NULL DEFAULT 'NOT_CHECKED_IN',
                -- NOT_CHECKED_IN | STAYING | WAITING_PAYMENT | PAID
    checked_in_at   TIMESTAMPTZ,
    checked_out_at  TIMESTAMPTZ,
    paid_at         TIMESTAMPTZ,
    created_by      UUID        NOT NULL REFERENCES users(id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT stay_groups_dates_check CHECK (check_out > check_in),
    CONSTRAINT stay_groups_status_check CHECK (
        status IN ('NOT_CHECKED_IN','STAYING','WAITING_PAYMENT','PAID')
    )
);

CREATE INDEX idx_stay_groups_status   ON stay_groups(status);
CREATE INDEX idx_stay_groups_booking  ON stay_groups(booking_id);
```

---

### 2.8 stay_group_guests (khách trong đoàn)

```sql
CREATE TABLE stay_group_guests (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    stay_group_id   UUID NOT NULL REFERENCES stay_groups(id),
    guest_id        UUID NOT NULL REFERENCES guests(id),
    added_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    added_by        UUID NOT NULL REFERENCES users(id),

    CONSTRAINT stay_group_guests_unique UNIQUE (stay_group_id, guest_id)
);

CREATE INDEX idx_sgg_stay_group ON stay_group_guests(stay_group_id);
CREATE INDEX idx_sgg_guest      ON stay_group_guests(guest_id);
```

---

### 2.9 guest_room_assignments (phân phòng)

```sql
CREATE TABLE guest_room_assignments (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    stay_group_id   UUID NOT NULL REFERENCES stay_groups(id),
    guest_id        UUID NOT NULL REFERENCES guests(id),
    room_id         UUID NOT NULL REFERENCES rooms(id),
    assigned_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    assigned_by     UUID NOT NULL REFERENCES users(id),

    CONSTRAINT gra_guest_stay_unique UNIQUE (stay_group_id, guest_id)
    -- 1 khách chỉ có 1 phòng tại 1 thời điểm trong 1 đoàn
);

CREATE INDEX idx_gra_stay_group ON guest_room_assignments(stay_group_id);
CREATE INDEX idx_gra_room       ON guest_room_assignments(room_id);
```

---

### 2.10 room_transfer_history (lịch sử chuyển phòng)

```sql
CREATE TABLE room_transfer_history (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    stay_group_id   UUID NOT NULL REFERENCES stay_groups(id),
    guest_id        UUID NOT NULL REFERENCES guests(id),
    from_room_id    UUID NOT NULL REFERENCES rooms(id),
    to_room_id      UUID NOT NULL REFERENCES rooms(id),
    transferred_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    transferred_by  UUID NOT NULL REFERENCES users(id),
    reason          TEXT
);

CREATE INDEX idx_rth_stay_group ON room_transfer_history(stay_group_id);
```

---

### 2.11 stay_services (dịch vụ phát sinh)

```sql
CREATE TABLE stay_services (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    stay_group_id   UUID             NOT NULL REFERENCES stay_groups(id),
    room_id         UUID             REFERENCES rooms(id),  -- nullable: gán phòng hoặc toàn đoàn
    service_name    VARCHAR(100)     NOT NULL,
    quantity        SMALLINT         NOT NULL CHECK (quantity > 0),
    unit_price      NUMERIC(12, 0)   NOT NULL CHECK (unit_price >= 0),
    total_price     NUMERIC(14, 0)   GENERATED ALWAYS AS (quantity * unit_price) STORED,
    is_paid         BOOLEAN          NOT NULL DEFAULT FALSE,
    created_by      UUID             NOT NULL REFERENCES users(id),
    created_at      TIMESTAMPTZ      NOT NULL DEFAULT NOW()
    -- Không có updated_at vì immutable sau khi is_paid = true
);

CREATE INDEX idx_stay_services_group ON stay_services(stay_group_id);
```

---

### 2.12 payments (thanh toán)

```sql
CREATE TABLE payments (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    stay_group_id   UUID             NOT NULL REFERENCES stay_groups(id),
    amount          NUMERIC(14, 0)   NOT NULL CHECK (amount > 0),
    method          VARCHAR(20)      NOT NULL,
                    -- CASH | BANK_TRANSFER | VNPAY
    reference_code  VARCHAR(100),               -- mã giao dịch VNPay/ngân hàng
    vnpay_data      JSONB,                      -- raw callback từ VNPay
    paid_at         TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    recorded_by     UUID             NOT NULL REFERENCES users(id),

    CONSTRAINT payments_method_check CHECK (
        method IN ('CASH','BANK_TRANSFER','VNPAY')
    )
);

CREATE INDEX idx_payments_stay_group ON payments(stay_group_id);
```

---

### 2.13 debts (công nợ)

```sql
CREATE TABLE debts (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    stay_group_id       UUID             NOT NULL UNIQUE REFERENCES stay_groups(id),
    amount              NUMERIC(14, 0)   NOT NULL CHECK (amount > 0),
    responsible_person  VARCHAR(100)     NOT NULL,
    due_date            DATE             NOT NULL,
    note                TEXT,
    status              VARCHAR(10)      NOT NULL DEFAULT 'UNPAID',
                        -- UNPAID | PAID
    created_by          UUID             NOT NULL REFERENCES users(id),
    created_at          TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    paid_at             TIMESTAMPTZ,

    CONSTRAINT debts_status_check CHECK (status IN ('UNPAID','PAID'))
);
-- UNIQUE trên stay_group_id: không tạo 2 debt cho cùng 1 lưu trú
```

---

### 2.14 audit_logs (nhật ký hệ thống)

```sql
CREATE TABLE audit_logs (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_type      VARCHAR(50)  NOT NULL,
                    -- CHECK_IN | CHECK_OUT | GUEST_ADDED | ROOM_TRANSFER
                    -- PAYMENT | BOOKING_CREATED | BOOKING_CANCELLED | ...
    entity_type     VARCHAR(50)  NOT NULL,   -- stay_group | booking | guest | room
    entity_id       UUID         NOT NULL,
    performed_by    UUID         NOT NULL REFERENCES users(id),
    performed_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    metadata        JSONB                    -- extra context (old_value, new_value...)
);

CREATE INDEX idx_audit_entity   ON audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_event    ON audit_logs(event_type);
CREATE INDEX idx_audit_time     ON audit_logs(performed_at DESC);
```

---

### 2.15 ERD Summary (quan hệ chính)

```
users ──────────────────────────────────────────────────────────────────┐
  │                                                                      │
room_types ──< rooms                                                     │
                │                                                        │
                └──< booking_rooms >──┐                                  │
                                      │                                  │
bookings ─────────────────────────────┘                                  │
  │  (created_by → users)                                                │
  │                                                                      │
  └──1:1── stay_groups                                                   │
               │  (created_by → users)                                   │
               ├──< stay_group_guests >──── guests                       │
               │        (added_by → users)                               │
               ├──< guest_room_assignments >── rooms                     │
               │        (assigned_by → users)                            │
               ├──< room_transfer_history                                │
               ├──< stay_services                                        │
               ├──< payments                                             │
               └──1:0..1── debts                                         │
                                                                         │
audit_logs (performed_by → users) ───────────────────────────────────────┘
```

---

## 3. API Design (REST)

### Base URL: `/api/v1`
### Auth: `Bearer {JWT}` header trên tất cả endpoints (trừ `/auth/**`)

---

### 3.1 Auth
```
POST   /api/v1/auth/login          → {token, expiresAt, user}
POST   /api/v1/auth/refresh        → {token}
```

---

### 3.2 Rooms
```
GET    /api/v1/rooms/available     → List<RoomSummary>
       Query: check_in, check_out, room_type?, num_guests?

GET    /api/v1/rooms/{id}          → RoomDetail
PATCH  /api/v1/rooms/{id}/status   → RoomDetail   [MANAGER only]
       Body: {status: "AVAILABLE"}
```

---

### 3.3 Bookings
```
POST   /api/v1/bookings            → BookingResponse
       Body: {representative_name, representative_phone, check_in, check_out, room_ids[]}

GET    /api/v1/bookings/{id}       → BookingResponse
GET    /api/v1/bookings?status=&page=&size=  → Page<BookingSummary>

PATCH  /api/v1/bookings/{id}/cancel → BookingResponse
       Body: {cancel_reason}
```

---

### 3.4 Stay Groups
```
POST   /api/v1/bookings/{bookingId}/stay-group → StayGroupResponse
GET    /api/v1/stay-groups/{id}                → StayGroupDetail
POST   /api/v1/stay-groups/{id}/check-in       → StayGroupResponse
POST   /api/v1/stay-groups/{id}/check-out      → StayGroupResponse
```

---

### 3.5 Guests
```
GET    /api/v1/guests/lookup?doc_type=&doc_number=  → GuestResponse | 404
POST   /api/v1/guests                               → GuestResponse
POST   /api/v1/guests/ocr                           → OcrResult
       Body: multipart/form-data {image, doc_type}
```

---

### 3.6 Stay Group — Guests & Room Assignments
```
POST   /api/v1/stay-groups/{id}/guests              → StayGroupGuestResponse
       Body: {guest_id}

POST   /api/v1/stay-groups/{id}/assignments         → AssignmentResponse
       Body: {guest_id, room_id}

PUT    /api/v1/stay-groups/{id}/assignments/{guestId} → AssignmentResponse
       Body: {room_id}   -- đổi phòng (trước hoặc sau check-in)

POST   /api/v1/stay-groups/{id}/transfers           → TransferResponse
       Body: {guest_id, to_room_id, reason}   -- chuyển phòng trong kỳ lưu trú
```

---

### 3.7 Stay Services (Dịch vụ phát sinh)
```
POST   /api/v1/stay-groups/{id}/services            → ServiceResponse
       Body: {service_name, quantity, unit_price, room_id?}

GET    /api/v1/stay-groups/{id}/services            → List<ServiceResponse>
```

---

### 3.8 Payments & Invoice
```
GET    /api/v1/stay-groups/{id}/invoice             → InvoiceResponse
       (tổng hợp chi phí, tạm thời hoặc chính thức)

POST   /api/v1/stay-groups/{id}/payments            → PaymentResponse
       Body: {amount, method, reference_code?}

POST   /api/v1/stay-groups/{id}/debts               → DebtResponse
       Body: {amount, responsible_person, due_date, note?}

POST   /api/v1/payments/vnpay/create                → {payment_url}
POST   /api/v1/payments/vnpay/callback              → 200 OK  (VNPay webhook)

GET    /api/v1/debts?status=UNPAID&page=&size=      → Page<DebtSummary>
PATCH  /api/v1/debts/{id}/pay                       → DebtResponse
```

---

### 3.9 Reports
```
GET    /api/v1/reports/overnight?date=&room_id?=&stay_group_id?=  → List<OvernightGuest>
GET    /api/v1/reports/overnight/export?date=&format=pdf|excel     → file download
```

---

## 4. Concurrency Strategy

### Vấn đề: Race condition khi 2 lễ tân đặt cùng 1 phòng

**Giải pháp: Pessimistic Locking + DB Constraint**

```java
// RoomAvailabilityService.java
@Transactional
public void assertRoomsAvailable(List<UUID> roomIds, LocalDate checkIn, LocalDate checkOut) {
    // SELECT ... FOR UPDATE SKIP LOCKED — lock rooms for duration of transaction
    List<Room> rooms = roomRepository.findByIdsForUpdate(roomIds);
    rooms.forEach(room -> {
        boolean conflict = bookingRoomRepository.existsConflict(room.getId(), checkIn, checkOut);
        if (conflict || room.getStatus() != RoomStatus.AVAILABLE) {
            throw new BusinessException(ErrorCode.ROOM_NOT_AVAILABLE, room.getRoomNumber());
        }
    });
}
```

```sql
-- Repository query
SELECT r.* FROM rooms r WHERE r.id = ANY(:roomIds) FOR UPDATE SKIP LOCKED;
```

---

## 5. Booking Code Generation

Format: `BK-{YYYYMMDD}-{SEQ:04d}`
- Example: `BK-20260623-0042`
- Sequence: PostgreSQL sequence per day hoặc global counter

```sql
CREATE SEQUENCE booking_seq START 1;
-- booking_code = 'BK-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || LPAD(NEXTVAL('booking_seq')::TEXT, 4, '0')
```

---

## 6. Flyway Migration Plan

```
V1__create_users.sql
V2__create_room_types_rooms.sql
V3__create_guests.sql
V4__create_bookings_booking_rooms.sql
V5__create_stay_groups.sql
V6__create_stay_group_guests_assignments.sql
V7__create_room_transfer_history.sql
V8__create_stay_services.sql
V9__create_payments_debts.sql
V10__create_audit_logs.sql
V11__seed_room_types.sql
V12__seed_test_rooms.sql     -- dev/test only
```

---

## 7. Security Design

### JWT Structure
```json
{
  "sub": "user-uuid",
  "username": "le_tan_01",
  "role": "RECEPTIONIST",
  "iat": 1719100000,
  "exp": 1719186400   // 24h
}
```

### Role-based Access
| Endpoint group | RECEPTIONIST | MANAGER |
|---|---|---|
| Booking CRUD | ✓ | ✓ |
| Check-in / Check-out | ✓ | ✓ |
| Payment | ✓ | ✓ |
| Room status change (manual) | ✗ | ✓ |
| Report export | ✓ | ✓ |
| User management | ✗ | ✓ |
| Room/RoomType config | ✗ | ✓ |

### Password: BCrypt (strength 12)
### CORS: chỉ allow frontend origin được config (không wildcard)

---

## 8. Environment Config

```yaml
# application.yml
spring:
  datasource:
    url: jdbc:postgresql://localhost:5432/hotel_db
    username: ${DB_USERNAME}
    password: ${DB_PASSWORD}
  jpa:
    hibernate:
      ddl-auto: validate   # Flyway quản lý schema, không để update/create
    properties:
      hibernate:
        dialect: org.hibernate.dialect.PostgreSQLDialect
  flyway:
    enabled: true
    locations: classpath:db/migration

hotel:
  jwt:
    secret: ${JWT_SECRET}
    expiration-ms: 86400000   # 24h
  ocr:
    fptai:
      api-key: ${FPTAI_API_KEY}
      url: https://api.fpt.ai/vision/idr/vnm
  vnpay:
    tmn-code: ${VNPAY_TMN_CODE}
    hash-secret: ${VNPAY_HASH_SECRET}
    url: https://pay.vnpay.vn/vpcpay.html
    return-url: ${FRONTEND_URL}/payment/result
  timezone: Asia/Ho_Chi_Minh
```

---

## 9. Docker Compose

```yaml
version: '3.9'
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: hotel_db
      POSTGRES_USER: hotel_user
      POSTGRES_PASSWORD: hotel_pass
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data

  backend:
    build: ./backend
    environment:
      DB_USERNAME: hotel_user
      DB_PASSWORD: hotel_pass
      JWT_SECRET: change-me-in-production
      FPTAI_API_KEY: ${FPTAI_API_KEY}
      VNPAY_TMN_CODE: ${VNPAY_TMN_CODE}
      VNPAY_HASH_SECRET: ${VNPAY_HASH_SECRET}
    ports:
      - "8080:8080"
    depends_on:
      - postgres

  frontend:
    build: ./frontend
    ports:
      - "3000:3000"
    environment:
      VITE_API_BASE_URL: http://localhost:8080/api/v1

volumes:
  postgres_data:
```
