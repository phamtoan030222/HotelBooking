# Dev Tasks Breakdown — Hotel PMS

> Role: Tech Lead / Developer | Date: 2026-06-23
> Ordered by dependency. Each task = 1 focused session.

---

## Sprint 1 — Foundation + Booking (US-01 → US-04)

### INFRA-01: Project Setup
- [ ] Khởi tạo Spring Boot project (Maven, Java 21)
- [ ] Khởi tạo React + Vite + TypeScript project
- [ ] Docker Compose: PostgreSQL + backend + frontend
- [ ] Flyway setup, migration V1-V4
- [ ] Spring Security + JWT base config
- **Verify:** `docker compose up` → backend healthy, DB migrated

### INFRA-02: Auth Module
- [ ] `POST /auth/login` → trả JWT
- [ ] `POST /auth/refresh`
- [ ] Role-based security: RECEPTIONIST / MANAGER
- [ ] Frontend: Login page, JWT storage, axios interceptor
- **Verify:** Login với le_tan_01 → token hoạt động, wrong password → 401

### ROOM-01: Room Management
- [ ] Migration V2: room_types, rooms
- [ ] `RoomController`: GET /rooms/available (US-02), GET /rooms/{id} (US-03)
- [ ] `RoomAvailabilityService` với overlap logic
- [ ] Frontend: Trang tìm phòng trống (form US-01 + danh sách US-02 + modal US-03)
- [ ] Unit test: TC-U01 → TC-U06
- **Verify:** Tìm phòng với các ngày hợp lệ → danh sách đúng

### BOOKING-01: Create Booking (US-04)
- [ ] Migration V4: bookings, booking_rooms
- [ ] `BookingService.createBooking()` với pessimistic lock
- [ ] Booking code generation
- [ ] `POST /bookings` endpoint
- [ ] Frontend: Chọn phòng → form đại diện → xác nhận → màn hình thành công
- [ ] Unit test: TC-U07 → TC-U10
- [ ] Integration test: IT-01, IT-13, IT-14, IT-21
- **Verify:** Tạo booking → phòng chuyển BOOKED, booking_code hiển thị

### BOOKING-02: Cancel Booking (OQ-2)
- [ ] `PATCH /bookings/{id}/cancel`
- [ ] Logic: booking BOOKED → CANCELLED, phòng → AVAILABLE
- [ ] Frontend: Nút hủy trên trang chi tiết booking (MANAGER only)
- **Verify:** Hủy booking → phòng trở về AVAILABLE

---

## Sprint 2 — Check-in Flow (US-05 → US-11)

### STAYGROUP-01: Create Stay Group (US-05)
- [ ] Migration V5: stay_groups
- [ ] `POST /bookings/{id}/stay-group`
- [ ] Unique constraint enforcement
- [ ] Frontend: Nút "Tạo đoàn lưu trú" từ trang booking detail
- [ ] Unit test: TC-U11, TC-U12
- **Verify:** Tạo StayGroup → status = NOT_CHECKED_IN; tạo lần 2 → lỗi

### GUEST-01: Guest Management (US-06, US-08)
- [ ] Migration V3: guests
- [ ] `GET /guests/lookup?doc_type=&doc_number=`
- [ ] `POST /guests`
- [ ] `POST /stay-groups/{id}/guests` (thêm khách vào đoàn)
- [ ] Frontend: Form thêm khách (inline trong trang StayGroup), duplicate detection UI
- [ ] Unit test: TC-U18 → TC-U21
- [ ] Integration test: IT-05, IT-17
- **Verify:** Thêm khách trùng CCCD → hỏi dùng lại / từ chối tạo mới

### GUEST-02: OCR Integration (US-07)
- [ ] `OcrService` interface + `FptAiOcrAdapter`
- [ ] `POST /guests/ocr` (multipart/form-data)
- [ ] Mock FPT.AI trong integration test
- [ ] Frontend: Camera/upload component → auto-fill form
- [ ] E2E test: E2E-03
- **Verify:** Upload ảnh CCCD test → fields được điền < 3s

### ASSIGNMENT-01: Room Assignment (US-09, US-10)
- [ ] Migration V6: guest_room_assignments
- [ ] `POST /stay-groups/{id}/assignments`
- [ ] `PUT /stay-groups/{id}/assignments/{guestId}` (đổi phòng trước check-in)
- [ ] Capacity check (max_guests)
- [ ] Frontend: UI kéo-thả hoặc dropdown phân phòng
- [ ] Unit test: TC-U22 → TC-U25
- [ ] Integration test: IT-06, IT-16
- **Verify:** Vượt max_guests → lỗi rõ ràng; phân phòng hợp lệ → lưu OK

### CHECKIN-01: Check-in (US-11)
- [ ] `POST /stay-groups/{id}/check-in`
- [ ] Validation: tất cả khách đủ info + phân phòng
- [ ] State transition: StayGroup → STAYING, Rooms → OCCUPIED
- [ ] Audit log: CHECK_IN event
- [ ] Frontend: Precondition checklist UI, nút enabled khi đủ điều kiện
- [ ] Unit test: TC-U13 → TC-U15
- [ ] Integration test: IT-07, IT-15
- [ ] E2E test: E2E-01, E2E-02
- **Verify:** Check-in thiếu khách → danh sách lỗi; đủ điều kiện → STAYING

---

## Sprint 3 — During Stay + Check-out (US-12 → US-16)

### STAYGROUP-02: Add Guest During Stay (US-12)
- [ ] Extend `POST /stay-groups/{id}/guests` để handle status = STAYING
- [ ] Yêu cầu phân phòng ngay
- [ ] Audit log: GUEST_ADDED
- [ ] Frontend: Nút "Thêm khách" visible khi status = STAYING
- **Verify:** Thêm khách khi STAYING → thành công; khi WAITING_PAYMENT → block

### STAYGROUP-03: Room Transfer (US-13)
- [ ] Migration V7: room_transfer_history
- [ ] `POST /stay-groups/{id}/transfers`
- [ ] Logic: phòng đích bất kỳ (ngoài booking gốc OK), kiểm tra capacity
- [ ] Audit log: ROOM_TRANSFER
- [ ] Frontend: Modal chuyển phòng với danh sách phòng trống
- **Verify:** Chuyển sang phòng đầy → block; chuyển OK → history ghi nhận

### SERVICE-01: Stay Services (US-14)
- [ ] Migration V8: stay_services
- [ ] `POST /stay-groups/{id}/services`
- [ ] `GET /stay-groups/{id}/services`
- [ ] Immutable after is_paid = true
- [ ] Frontend: Danh sách dịch vụ với badge "Đã thanh toán"
- [ ] Unit test: TC-U30
- **Verify:** Dịch vụ đã TT → không sửa được; dịch vụ mới → tính vào tổng

### PAYMENT-01: Invoice & Check-out (US-15, US-16)
- [ ] `GET /stay-groups/{id}/invoice` — tính tổng
- [ ] `POST /stay-groups/{id}/check-out`
- [ ] State: STAYING → WAITING_PAYMENT, block add/transfer/service
- [ ] Frontend: Trang hóa đơn chi tiết, nút "Xuất hóa đơn tạm" (PDF preview)
- [ ] Unit test: TC-U26, TC-U16, TC-U17
- [ ] Integration test: IT-08, IT-09
- [ ] E2E test: E2E-04
- **Verify:** Công thức tính đúng; check-out → block thêm khách

---

## Sprint 4 — Payment, Debt, Reporting (US-17 → US-22)

### PAYMENT-02: Payment Recording (US-17)
- [ ] Migration V9: payments, debts
- [ ] `POST /stay-groups/{id}/payments` (CASH, BANK_TRANSFER)
- [ ] Thanh toán đủ → PAID, rooms → WAITING_CLEANING
- [ ] Thanh toán thiếu → tạo/update Debt
- [ ] Unit test: TC-U27, TC-U28
- [ ] Integration test: IT-10, IT-11
- **Verify:** TT đủ → trạng thái đúng; TT thiếu → debt được tạo

### PAYMENT-03: VNPay Integration (OQ-6)
- [ ] `VnpayAdapter`: tạo payment URL, verify callback signature
- [ ] `POST /payments/vnpay/create`
- [ ] `POST /payments/vnpay/callback` (webhook)
- [ ] Frontend: Redirect flow VNPay, trang kết quả
- **Verify:** Sandbox test VNPay → payment ghi nhận đúng

### DEBT-01: Debt Management (US-18)
- [ ] `POST /stay-groups/{id}/debts`
- [ ] `GET /debts?status=UNPAID`
- [ ] `PATCH /debts/{id}/pay`
- [ ] Unique constraint: 1 debt per stay_group
- [ ] Unit test: TC-U29
- [ ] Integration test: IT-20 (... tạo trùng → lỗi)
- **Verify:** Tạo debt 2 lần cùng stay_group → lỗi; pay → status = PAID

### ROOM-02: Room Status Management (US-19)
- [ ] `PATCH /rooms/{id}/status` [MANAGER only]
- [ ] Frontend: Dashboard phòng, nút "Đánh dấu đã dọn" → AVAILABLE
- [ ] Security test: SEC-01
- **Verify:** RECEPTIONIST gọi → 403; MANAGER gọi → OK

### REPORT-01: Overnight Guest List (US-20, US-21)
- [ ] `GET /reports/overnight?date=&room_id=&stay_group_id=`
- [ ] Logic: check_in ≤ date < check_out
- [ ] Frontend: Trang báo cáo với bộ lọc
- [ ] Integration test: IT-22
- **Verify:** Lọc đúng khách theo ngày

### REPORT-02: Export (US-22)
- [ ] Excel export: Apache POI
- [ ] PDF export: iText hoặc JasperReports
- [ ] `GET /reports/overnight/export?date=&format=pdf|excel`
- [ ] Frontend: Nút "Xuất Excel" / "Xuất PDF"
- [ ] Integration test: IT-23, IT-24
- [ ] E2E test: E2E-05
- **Verify:** File download đúng format, đúng tên file, đúng dữ liệu

---

## Cross-cutting concerns (song song các sprint)

### AUDIT-01: Audit Log
- [ ] Migration V10: audit_logs
- [ ] `AuditService.log(eventType, entityType, entityId, metadata)`
- [ ] Tích hợp vào: CHECK_IN, CHECK_OUT, GUEST_ADDED, ROOM_TRANSFER, PAYMENT, BOOKING_CREATED, BOOKING_CANCELLED
- **Verify:** Mỗi action → 1 audit_log record với timestamp đúng

### COMMON-01: Error Handling
- [ ] `BusinessException` + `ErrorCode` enum
- [ ] Global `@ControllerAdvice` trả format: `{errorCode, message, timestamp}`
- [ ] Frontend: Toast notification theo errorCode
- **Verify:** Tất cả error case → response đúng format, không leak stacktrace

### NFT-01: Performance
- [ ] Index check trên các query thường dùng (US-02 đặc biệt)
- [ ] `EXPLAIN ANALYZE` trên query phòng trống với 200 phòng
- **Verify:** TC-NFT-01, TC-NFT-02, TC-NFT-03

---

## Definition of Done (cho mỗi task)

- [ ] Code viết xong, compile được
- [ ] Unit test: tất cả TC liên quan pass
- [ ] Integration test: IT liên quan pass
- [ ] Không có regression trong các flow cũ
- [ ] API contract khớp với `SA-ARCHITECTURE.md`
- [ ] Đã update `audit_log` nếu task có state transition
- [ ] Code review pass (không có Critical / High comment chưa giải quyết)
