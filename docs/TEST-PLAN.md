# Test Plan — Hotel PMS

> Role: QA / Test Engineer | Date: 2026-06-23 | Status: Draft

---

## 1. Phạm vi test

| Epic | US | Priority |
|---|---|---|
| Booking | US-01 → US-04 | Must test |
| Check-in | US-05 → US-11 | Must test |
| During Stay | US-12 → US-14 | Must test |
| Check-out & Payment | US-15 → US-19 | Must test |
| Reporting | US-20 → US-22 | Should test |

---

## 2. Chiến lược phân tầng

```
           ┌────────────────────┐
           │    E2E Tests       │  ← Playwright: Happy path + critical flows
           │   (few, slow)      │
           ├────────────────────┤
           │ Integration Tests  │  ← Spring Boot Test + Testcontainers
           │ (moderate, medium) │     API layer → DB (thật)
           ├────────────────────┤
           │   Unit Tests       │  ← JUnit5 + Mockito / Vitest
           │  (many, fast)      │     Service layer logic thuần
           └────────────────────┘
```

### Coverage target
| Layer | Tool | Target |
|---|---|---|
| Unit (Backend Service) | JUnit 5 + Mockito | ≥ 80% line coverage |
| Integration (Backend API) | Spring Boot Test + Testcontainers | Tất cả happy path + critical errors |
| Unit (Frontend) | Vitest + RTL | ≥ 70% component coverage |
| E2E | Playwright | 5 critical flows |

---

## 3. Unit Test Cases — Backend Service Layer

### 3.1 RoomAvailabilityService

```
TC-U01: Phòng trống khi không có booking conflict
  Given: room status = AVAILABLE, no overlapping bookings
  When:  isAvailable(roomId, checkIn, checkOut)
  Then:  returns true

TC-U02: Phòng bị chiếm khi booking trùng ngày (check_in < existing.check_out AND check_out > existing.check_in)
  Given: room có booking [2026-07-01, 2026-07-05]
  When:  isAvailable(roomId, 2026-07-03, 2026-07-07)
  Then:  returns false

TC-U03: Phòng không bị chiếm khi booking kề nhau (check_out = next.check_in)
  Given: room có booking [2026-07-01, 2026-07-05]
  When:  isAvailable(roomId, 2026-07-05, 2026-07-08)
  Then:  returns true    ← ngày đi cũ = ngày đến mới, không conflict

TC-U04: Phòng status = BOOKED → unavailable dù không có booking conflict
  Given: room.status = BOOKED
  When:  isAvailable(...)
  Then:  returns false

TC-U05: Phòng status = OCCUPIED → unavailable
  Given: room.status = OCCUPIED
  When:  isAvailable(...)
  Then:  returns false

TC-U06: Phòng status = WAITING_CLEANING → unavailable
  Given: room.status = WAITING_CLEANING
  When:  isAvailable(...)
  Then:  returns false
```

### 3.2 BookingService

```
TC-U07: Tạo booking thành công → phòng chuyển sang BOOKED
  Given: 2 phòng AVAILABLE, dates hợp lệ
  When:  createBooking(request)
  Then:  booking.status = BOOKED, rooms.status = BOOKED, booking_code != null

TC-U08: Tạo booking thất bại khi check_out <= check_in
  When:  createBooking với check_out = check_in
  Then:  throws BusinessException(INVALID_DATE_RANGE)

TC-U09: Tạo booking thất bại khi phòng đã bị đặt
  Given: room.status = BOOKED
  When:  createBooking với room đó
  Then:  throws BusinessException(ROOM_NOT_AVAILABLE)

TC-U10: Hủy booking → phòng trở về AVAILABLE
  Given: booking.status = BOOKED, rooms.status = BOOKED
  When:  cancelBooking(bookingId, reason)
  Then:  booking.status = CANCELLED, rooms.status = AVAILABLE
```

### 3.3 StayGroupService

```
TC-U11: Tạo StayGroup từ booking hợp lệ
  Given: booking.status = BOOKED, chưa có StayGroup
  When:  createStayGroup(bookingId)
  Then:  stayGroup.status = NOT_CHECKED_IN, stayGroup.check_in = booking.check_in

TC-U12: Tạo StayGroup thất bại nếu đã tồn tại
  Given: booking đã có StayGroup
  When:  createStayGroup(bookingId)
  Then:  throws BusinessException(STAY_GROUP_ALREADY_EXISTS)

TC-U13: Check-in thất bại khi có khách thiếu thông tin
  Given: StayGroup có 3 khách, 1 khách thiếu ngày sinh
  When:  checkIn(stayGroupId)
  Then:  throws BusinessException(GUEST_INFO_INCOMPLETE), stayGroup vẫn NOT_CHECKED_IN

TC-U14: Check-in thất bại khi có khách chưa phân phòng
  Given: StayGroup có 3 khách, 1 khách chưa có assignment
  When:  checkIn(stayGroupId)
  Then:  throws BusinessException(GUEST_NOT_ASSIGNED)

TC-U15: Check-in thành công → trạng thái cập nhật đúng
  Given: StayGroup hợp lệ (tất cả khách đủ info + phân phòng)
  When:  checkIn(stayGroupId)
  Then:  stayGroup.status = STAYING, tất cả phòng.status = OCCUPIED, audit_log được ghi

TC-U16: Check-out thất bại khi status ≠ STAYING
  Given: stayGroup.status = NOT_CHECKED_IN
  When:  checkOut(stayGroupId)
  Then:  throws BusinessException(INVALID_STATUS_TRANSITION)

TC-U17: Check-out thành công → chuyển sang WAITING_PAYMENT
  Given: stayGroup.status = STAYING
  When:  checkOut(stayGroupId)
  Then:  stayGroup.status = WAITING_PAYMENT, phòng vẫn OCCUPIED (chưa dọn)
```

### 3.4 GuestService

```
TC-U18: Lookup guest tìm thấy theo (doc_type, doc_number)
  Given: guest tồn tại với CCCD 001234567890
  When:  lookupByDocument(CCCD, 001234567890)
  Then:  returns guest

TC-U19: Lookup guest không tìm thấy → 404 / Optional.empty()
  When:  lookupByDocument(CCCD, 999999999999)
  Then:  returns Optional.empty()

TC-U20: Tạo guest mới thành công
  When:  createGuest(validRequest)
  Then:  guest được lưu, id được gán

TC-U21: Tạo guest thất bại khi trùng (doc_type, doc_number)
  Given: guest đã tồn tại
  When:  createGuest với cùng doc_type + doc_number
  Then:  throws BusinessException(DUPLICATE_GUEST_DOCUMENT)
```

### 3.5 GuestRoomAssignmentService

```
TC-U22: Phân phòng thành công
  Given: phòng trong booking, room.max_guests = 2, current_count = 1
  When:  assignGuest(stayGroupId, guestId, roomId)
  Then:  assignment được tạo

TC-U23: Phân phòng thất bại khi vượt max_guests
  Given: room.max_guests = 2, current_count = 2
  When:  assignGuest(...)
  Then:  throws BusinessException(ROOM_CAPACITY_EXCEEDED)

TC-U24: Phân phòng thất bại khi phòng không thuộc booking (trước check-in)
  Given: room không có trong booking_rooms
  When:  assignGuest(...)
  Then:  throws BusinessException(ROOM_NOT_IN_BOOKING)
         -- Note: sau check-in, US-13 cho phép chuyển ra ngoài booking

TC-U25: Chuyển phòng sau check-in → phòng ngoài booking được phép
  Given: stayGroup.status = STAYING, to_room.status = AVAILABLE
  When:  transferRoom(stayGroupId, guestId, toRoomId, reason)
  Then:  assignment cập nhật, history được ghi, không check booking constraint
```

### 3.6 PaymentService

```
TC-U26: Tính tổng hóa đơn đúng
  Given: 2 phòng (500k/đêm + 800k/đêm), 3 đêm, dịch vụ 200k
  When:  calculateInvoice(stayGroupId)
  Then:  total = (500k + 800k) × 3 + 200k = 4,100,000 VNĐ

TC-U27: Thanh toán đủ → PAID + phòng WAITING_CLEANING
  Given: invoice.total = 1,000,000, payment.amount = 1,000,000
  When:  recordPayment(stayGroupId, 1000000, CASH)
  Then:  stayGroup.status = PAID, rooms.status = WAITING_CLEANING

TC-U28: Thanh toán thiếu → tạo Debt
  Given: invoice.total = 1,000,000, payment.amount = 700,000
  When:  recordPayment(stayGroupId, 700000, CASH)
  Then:  stayGroup.status = WAITING_PAYMENT, debt.amount = 300,000

TC-U29: Không tạo trùng Debt cho cùng stayGroup
  Given: đã có Debt active cho stayGroup
  When:  createDebt(stayGroupId, ...)
  Then:  throws BusinessException(DEBT_ALREADY_EXISTS)

TC-U30: Dịch vụ đã thanh toán không được sửa
  Given: service.is_paid = true
  When:  updateService(serviceId, ...)
  Then:  throws BusinessException(SERVICE_ALREADY_PAID)
```

---

## 4. Integration Test Cases — API Layer

> Dùng: `@SpringBootTest(webEnvironment = RANDOM_PORT)` + Testcontainers PostgreSQL + MockMvc/RestAssured

### 4.1 Happy Path: Full Booking → Check-in Flow

```
IT-01: POST /bookings → 201, booking_code được tạo
IT-02: POST /bookings/{id}/stay-group → 201
IT-03: POST /stay-groups/{id}/guests (thêm 2 khách) → 201
IT-04: POST /guests/ocr (mock FPT.AI) → 200, fields được điền
IT-05: GET  /guests/lookup?doc_type=CCCD&doc_number=xxx → 200 nếu tồn tại
IT-06: POST /stay-groups/{id}/assignments (phân phòng) → 201
IT-07: POST /stay-groups/{id}/check-in → 200, status = STAYING
```

### 4.2 Happy Path: Check-out → Payment Flow

```
IT-08: POST /stay-groups/{id}/check-out → 200, status = WAITING_PAYMENT
IT-09: GET  /stay-groups/{id}/invoice → 200, amounts chính xác
IT-10: POST /stay-groups/{id}/payments → 200, status = PAID
IT-11: GET  /rooms/{id} → status = WAITING_CLEANING
IT-12: PATCH /rooms/{id}/status {status: AVAILABLE} [MANAGER] → 200
```

### 4.3 Error Cases

```
IT-13: POST /bookings với check_out < check_in → 400, errorCode = INVALID_DATE_RANGE
IT-14: POST /bookings với phòng đã BOOKED → 409, errorCode = ROOM_NOT_AVAILABLE
IT-15: POST /stay-groups/{id}/check-in khi còn khách thiếu thông tin → 422
IT-16: POST /stay-groups/{id}/assignments vượt max_guests → 422
IT-17: POST /guests với doc_number trùng → 409, errorCode = DUPLICATE_GUEST_DOCUMENT
IT-18: PATCH /rooms/{id}/status bởi RECEPTIONIST → 403 Forbidden
IT-19: GET /api/v1/bookings (no token) → 401 Unauthorized
IT-20: POST /stay-groups/{id}/check-in khi status = STAYING → 422 (đã check-in rồi)
```

### 4.4 Concurrency Test

```
IT-21: 2 requests đồng thời đặt cùng 1 phòng cuối → 1 thành công, 1 nhận 409
  Setup: 1 phòng duy nhất còn AVAILABLE
  Action: CompletableFuture.allOf(createBooking1, createBooking2).join()
  Assert: chỉ 1 booking được tạo, phòng status = BOOKED
```

### 4.5 Reporting API

```
IT-22: GET /reports/overnight?date=2026-07-03 → chỉ trả khách ở đêm đó
IT-23: GET /reports/overnight/export?date=2026-07-03&format=pdf → 200, Content-Type = application/pdf
IT-24: GET /reports/overnight/export?date=2026-07-03&format=excel → 200, Content-Type = application/vnd.openxmlformats...
```

---

## 5. E2E Test Cases — Playwright

> Chạy trên browser thật (Chromium), test toàn bộ flow từ UI

### E2E-01: Booking Flow (US-01 → US-04)
```
1. Login với tài khoản lễ tân
2. Mở form "Đặt phòng"
3. Nhập: check_in = ngày mai, check_out = ngày kia, num_guests = 2, room_type = DOUBLE
4. Click "Tìm phòng"
5. Assert: danh sách phòng hiển thị, có phòng DOUBLE
6. Click "Xem chi tiết" → modal hiển thị giá, max_guests
7. Click "Chọn phòng" → thêm vào giỏ
8. Nhập đại diện khách: Nguyễn Văn A, SĐT: 0901234567
9. Click "Xác nhận đặt phòng"
10. Assert: trang xác nhận hiển thị booking_code, status = Đã đặt
```

### E2E-02: Check-in Flow (US-05 → US-11)
```
1. Từ booking đã tạo, click "Tạo đoàn lưu trú"
2. Assert: StayGroup tạo thành công, status = Chưa check-in
3. Click "Thêm khách" → form nhập thông tin
4. Nhập: Họ tên, Ngày sinh, CCCD, Số CCCD
5. Click "Thêm khách thứ 2" → nhập tương tự
6. Phân phòng: kéo/chọn từng khách → chọn phòng
7. Click "Xác nhận Check-in"
8. Assert: status = Đang lưu trú, phòng hiển thị = Đang sử dụng
```

### E2E-03: Quét CCCD (US-07)
```
1. Trong form thêm khách, click "Quét CCCD"
2. Upload ảnh CCCD test
3. Assert: Họ tên, Ngày sinh, Số CCCD được điền tự động trong < 3s
4. Sửa 1 field → assert field được sửa, các field khác giữ nguyên
5. Click "Xác nhận" → khách được thêm
```

### E2E-04: Check-out & Thanh toán (US-15 → US-17)
```
1. Từ StayGroup đang lưu trú, thêm 1 dịch vụ: "Minibar" × 2 × 50,000đ
2. Click "Check-out"
3. Assert: status = Chờ thanh toán, không cho thêm khách nữa
4. Click "Xem hóa đơn"
5. Assert: tiền phòng + dịch vụ = đúng công thức
6. Click "Thanh toán" → chọn Tiền mặt, nhập số tiền đúng
7. Assert: status = Đã thanh toán, phòng = Chờ dọn
```

### E2E-05: Xuất báo cáo (US-22)
```
1. Vào menu "Báo cáo lưu trú"
2. Chọn ngày có khách đang ở
3. Assert: danh sách hiển thị đúng khách
4. Click "Xuất Excel"
5. Assert: file được download, tên file đúng format
6. Click "Xuất PDF"
7. Assert: file PDF được download
```

---

## 6. Validation Test Cases (Frontend)

### VT-01: Form đặt phòng (US-01)
| Input | Expected |
|---|---|
| check_out = check_in | Lỗi: "Ngày đi phải sau ngày đến" |
| check_out < check_in | Lỗi: "Ngày đi phải sau ngày đến" |
| num_guests = 0 | Lỗi: "Số khách phải lớn hơn 0" |
| num_guests = -1 | Lỗi: "Số khách phải lớn hơn 0" |
| num_guests = "abc" | Lỗi: "Số khách không hợp lệ" |
| Tất cả hợp lệ | Form submit được |

### VT-02: Phân phòng (US-10)
| Scenario | Expected |
|---|---|
| Phòng có max=2, đã có 2 khách, thêm khách 3 | Lỗi inline: "Phòng đầy" |
| Phòng có max=2, đã có 1 khách, thêm khách 2 | Thành công |

---

## 7. Security Test Cases

### SEC-01: JWT
| Scenario | Expected |
|---|---|
| Request không có Authorization header | 401 |
| Token hết hạn | 401 + message "Token expired" |
| Token bị tamper (sai signature) | 401 |
| Token hợp lệ nhưng role không đủ | 403 |

### SEC-02: Input Validation (backend)
| Input | Expected |
|---|---|
| SQL injection trong booking_code | 400, không crash |
| XSS payload trong guest.full_name | Stored as-is, escaped khi render |
| num_guests = MAX_INT | 400 (vượt business constraint) |

---

## 8. Test Data Strategy

### Seed data (cho dev/test)
```sql
-- Loại phòng
INSERT INTO room_types VALUES (gen_random_uuid(), 'SINGLE', 'Phòng đơn', null);
INSERT INTO room_types VALUES (gen_random_uuid(), 'DOUBLE', 'Phòng đôi', null);
INSERT INTO room_types VALUES (gen_random_uuid(), 'SUITE',  'Phòng Suite', null);

-- Phòng mẫu (10 phòng)
INSERT INTO rooms (room_number, room_type_id, price_per_night, max_guests, status)
VALUES
  ('101', <SINGLE_ID>, 500000, 1, 'AVAILABLE'),
  ('102', <SINGLE_ID>, 500000, 1, 'AVAILABLE'),
  ('201', <DOUBLE_ID>, 800000, 2, 'AVAILABLE'),
  ('202', <DOUBLE_ID>, 800000, 2, 'AVAILABLE'),
  ('301', <SUITE_ID>,  2000000, 4, 'AVAILABLE');

-- User mẫu
INSERT INTO users (username, password, full_name, role)
VALUES
  ('le_tan_01', '$2a$12$...', 'Nguyễn Thị Lan', 'RECEPTIONIST'),
  ('quan_ly_01', '$2a$12$...', 'Trần Văn Minh', 'MANAGER');
```

### Test isolation
- Integration test: dùng `@Transactional` + rollback sau mỗi test
- Hoặc: Testcontainers reset DB state giữa các test class

---

## 9. Non-functional Test Cases

### Performance (NFT)
```
NFT-01: GET /rooms/available với 200 phòng → response < 1s
NFT-02: POST /bookings → response < 500ms
NFT-03: 10 concurrent users đặt phòng → không deadlock, không data corruption
```

### Report export (NFT)
```
NFT-04: Xuất Excel với 500 khách → download trong < 5s
NFT-05: Xuất PDF với 500 khách → download trong < 10s
```

---

## 10. CI/CD Test Gate

```yaml
# .github/workflows hoặc Jenkinsfile
stages:
  - unit-test:      mvn test -Dgroups=unit        # < 30s
  - integration-test: mvn test -Dgroups=integration  # < 3min (with Testcontainers)
  - e2e-test:       npm run test:e2e               # < 5min

# Gate: tất cả phải pass trước khi merge vào main
# Coverage gate: JaCoCo ≥ 80% cho service layer
```

---

## 11. Bug Classification

| Severity | Mô tả | SLA fix |
|---|---|---|
| Critical | Overbooking, mất data, không đăng nhập được | Hotfix ngay |
| High | Tính tiền sai, check-in/out sai trạng thái | Fix trong sprint |
| Medium | UI lỗi không ảnh hưởng chức năng chính | Backlog |
| Low | Typo, spacing, màu sắc | Nice to have |
