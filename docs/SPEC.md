# SPEC: Hệ thống Quản lý Khách sạn (Hotel PMS)

> Version: 1.0 | Date: 2026-06-23 | Status: Draft — Awaiting BA Review

---

## 1. Objective

### Bối cảnh nghiệp vụ
Hệ thống hỗ trợ **lễ tân khách sạn** (50–200 phòng) quản lý toàn bộ vòng đời lưu trú của khách:
từ nhận yêu cầu đặt phòng → check-in → lưu trú → check-out → thanh toán → báo cáo.

### User chính
- **Lễ tân** (primary): Toàn bộ thao tác nghiệp vụ hàng ngày
- **Quản lý** (secondary, ngoài scope MVP): Báo cáo tổng hợp, cấu hình hệ thống

### Định nghĩa Done
Lễ tân có thể:
1. Nhận yêu cầu → tìm phòng trống → tạo booking
2. Check-in đoàn khách (bao gồm quét CCCD)
3. Quản lý khách trong kỳ lưu trú (thêm khách, chuyển phòng, ghi dịch vụ)
4. Check-out, thanh toán hoặc ghi công nợ
5. Xuất báo cáo lưu trú qua đêm (PDF/Excel)

---

## 2. Tech Stack

| Layer | Công nghệ | Version |
|---|---|---|
| Frontend | React | 18.x |
| UI Library | Ant Design hoặc MUI | latest |
| State Management | Redux Toolkit hoặc React Query | latest |
| Backend | Spring Boot (Java) | 3.x (Java 21) |
| ORM | Spring Data JPA + Hibernate | bundled |
| Database | PostgreSQL | 16.x |
| Auth | Spring Security + JWT | bundled |
| OCR/CCCD | VietOCR API hoặc FPT.AI ID OCR | TBD |
| File Export | Apache POI (Excel) + iText/JasperReports (PDF) | latest |
| Build Tool | Maven (backend) + Vite (frontend) | latest |
| Container | Docker + Docker Compose | latest |

---

## 3. Commands

```bash
# Backend (Spring Boot)
mvn clean install              # Build
mvn spring-boot:run            # Dev server (port 8080)
mvn test                       # Unit + integration tests
mvn test -Dtest=*IT            # Integration tests only

# Frontend (React + Vite)
npm install                    # Install dependencies
npm run dev                    # Dev server (port 5173)
npm run build                  # Production build
npm run test                   # Vitest unit tests
npm run test:e2e               # Playwright E2E tests
npm run lint                   # ESLint

# Docker
docker compose up -d           # Start all services
docker compose down            # Stop all services
```

---

## 4. Project Structure

```
hotel-management/
├── backend/
│   ├── src/main/java/com/hotel/
│   │   ├── booking/           # US-01 đến US-04
│   │   ├── staygroup/         # US-05 đến US-13
│   │   ├── guest/             # US-06, US-07, US-08
│   │   ├── room/              # US-02, US-03, US-19
│   │   ├── service/           # US-14, US-15
│   │   ├── payment/           # US-17, US-18
│   │   ├── report/            # US-20, US-21, US-22
│   │   └── common/            # Shared: audit, exceptions, config
│   ├── src/main/resources/
│   │   ├── application.yml
│   │   └── db/migration/      # Flyway migrations
│   └── src/test/
│       ├── unit/
│       └── integration/
├── frontend/
│   ├── src/
│   │   ├── pages/             # Route-level components
│   │   ├── components/        # Reusable UI components
│   │   ├── features/          # Feature slices (booking, checkin, etc.)
│   │   ├── api/               # API client (axios instances)
│   │   └── hooks/             # Custom React hooks
│   └── tests/
│       ├── unit/
│       └── e2e/
├── docs/
│   ├── SPEC.md                # This file
│   ├── BA-REQUIREMENTS.md     # BA phase output
│   ├── API-SPEC.md            # OpenAPI/REST spec
│   ├── DB-SCHEMA.md           # Database design
│   └── TEST-PLAN.md           # Test strategy
└── docker-compose.yml
```

---

## 5. Code Style

### Backend (Java/Spring Boot)
```java
// Package by feature, not by layer
// com.hotel.booking.BookingService
@Service
@RequiredArgsConstructor
@Transactional
public class BookingService {

    private final BookingRepository bookingRepository;
    private final RoomAvailabilityService roomAvailabilityService;

    public BookingResponse createBooking(CreateBookingRequest request) {
        roomAvailabilityService.assertRoomsAvailable(
            request.roomIds(), request.checkIn(), request.checkOut()
        );
        Booking booking = Booking.create(request);
        return BookingResponse.from(bookingRepository.save(booking));
    }
}
```

- **Naming**: `camelCase` cho method/field, `PascalCase` cho class
- **DTO**: `XxxRequest` (input), `XxxResponse` (output), không expose Entity ra ngoài
- **Exception**: `BusinessException` extends `RuntimeException`, có `ErrorCode` enum
- **Validation**: Bean Validation (`@NotNull`, `@Valid`) tại Controller layer

### Frontend (React/TypeScript)
```tsx
// Feature-based component với custom hook tách logic
export function BookingForm() {
  const { form, onSubmit, availableRooms } = useBookingForm();
  return (
    <Form form={form} onFinish={onSubmit}>
      <DateRangePicker name="dateRange" rules={[{ required: true }]} />
      <RoomTypeSelect name="roomType" />
      <GuestCountInput name="guestCount" min={1} />
    </Form>
  );
}
```

- **Naming**: `PascalCase` cho component, `camelCase` cho function/variable
- **Typing**: Strict TypeScript, không dùng `any`
- **API calls**: Qua React Query, không fetch trực tiếp trong component

---

## 6. Testing Strategy

| Level | Tool | Scope | Target Coverage |
|---|---|---|---|
| Unit (Backend) | JUnit 5 + Mockito | Service layer logic, business rules | 80%+ |
| Integration (Backend) | Spring Boot Test + Testcontainers | Repository, API endpoints | Critical paths |
| Unit (Frontend) | Vitest + React Testing Library | Component behavior, hooks | 70%+ |
| E2E | Playwright | Happy path + critical flows | US-01→US-11→US-16→US-17 |

**Test location:**
- Backend unit: `src/test/unit/`
- Backend integration: `src/test/integration/`
- Frontend: `src/tests/`

**CI gate:** Tất cả test phải pass trước khi merge vào main.

---

## 7. Boundaries

### Always Do
- Validate input tại cả Frontend (UX) và Backend (security)
- Ghi `audit_log` cho mọi thay đổi trạng thái quan trọng (check-in, check-out, thanh toán)
- Dùng database transaction cho mọi thao tác multi-step
- Enforce unique constraint `(doc_type, doc_number)` ở DB level
- Return lỗi có `errorCode` + `message` tiếng Việt rõ ràng

### Ask First
- Thay đổi database schema (migration mới)
- Thêm external dependency mới
- Thay đổi API contract (breaking change)
- Tích hợp provider OCR/payment mới
- Thay đổi business rule có trong spec

### Never Do
- Expose Entity JPA trực tiếp qua API (luôn dùng DTO)
- Hard-delete dữ liệu nghiệp vụ (booking, payment, guest) — dùng soft delete
- Commit secret/credential vào repo
- Bỏ qua lỗi validation ở backend với lý do "frontend đã check rồi"
- Xóa test đang fail mà không fix

---

## 8. Success Criteria

### Booking Flow (US-01 → US-04)
- [ ] Lễ tân nhập form và nhận danh sách phòng trống trong < 1s
- [ ] Không thể tạo booking khi `check_out <= check_in`
- [ ] Không thể tạo booking khi `num_guests <= 0`
- [ ] Booking được tạo → phòng tự động chuyển trạng thái "Đã đặt"
- [ ] Race condition: 2 lễ tân cùng đặt phòng cuối → chỉ 1 thành công

### Check-in Flow (US-05 → US-11)
- [ ] Tạo được StayGroup từ Booking hợp lệ
- [ ] Quét CCCD → tự động điền Họ tên, Ngày sinh, Số giấy tờ
- [ ] Không tạo Guest trùng `(doc_type, doc_number)`
- [ ] Không check-in nếu có khách thiếu thông tin hoặc chưa phân phòng
- [ ] Không vượt `room.max_guests` khi phân phòng
- [ ] Check-in thành công → StayGroup = "Đang lưu trú", Room = "Đang sử dụng"

### During Stay (US-12 → US-14)
- [ ] Thêm khách mới vào đoàn đang lưu trú được
- [ ] Chuyển phòng: cập nhật ngay, ghi lịch sử phòng cũ→mới
- [ ] Dịch vụ đã thanh toán không cho sửa/xóa

### Check-out & Payment (US-15 → US-19)
- [ ] Tổng tiền = (giá phòng × số đêm) + tổng dịch vụ
- [ ] Check-out → StayGroup = "Chờ thanh toán"
- [ ] Thanh toán đủ → StayGroup = "Đã thanh toán", Room = "Chờ dọn"
- [ ] Không tạo trùng Debt cho cùng 1 lưu trú

### Reporting (US-20 → US-22)
- [ ] Danh sách khách lưu trú đêm lọc được theo ngày/phòng/đoàn
- [ ] Xuất PDF hoặc Excel đúng format, đúng dữ liệu

---

## 9. Open Questions (cần BA/PO xác nhận)

| # | Câu hỏi | Tác động |
|---|---|---|
| OQ-1 | US-13: Khách có thể chuyển sang phòng NGOÀI booking gốc không? | API design, business rule |
| OQ-2 | Booking có thể bị hủy không? Nếu hủy, trạng thái phòng/StayGroup ra sao? | State machine |
| OQ-3 | US-07: Provider OCR cụ thể là gì? FPT.AI, VietOCR, hay tự triển khai? | Integration complexity |
| OQ-4 | US-22: Có mẫu biểu chuẩn của phường/công an để follow không? | Report format |
| OQ-5 | Phân quyền: Lễ tân vs Quản lý — có trong MVP không? | Auth scope |
| OQ-6 | US-17: Cần tích hợp cổng thanh toán online (VNPay, MoMo) hay chỉ ghi nhận? | Integration scope |
| OQ-7 | Múi giờ: Hệ thống chạy thuần Vietnam (UTC+7) hay cần hỗ trợ đa múi giờ? | DateTime handling |
