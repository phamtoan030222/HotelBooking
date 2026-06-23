# BA Requirements — Hotel PMS

> Role: Business Analyst | Date: 2026-06-23 | Status: Draft

---

## Quy ước

- **AC** = Acceptance Criteria (điều kiện chấp nhận)
- **BR** = Business Rule (quy tắc nghiệp vụ)
- **ERR** = Error case (xử lý lỗi)
- **Priority**: Must (bắt buộc MVP) / Should (nên có) / Could (có thể defer)

---

## EPIC 1 — Booking (Đặt phòng)

---

### US-01: Nhập yêu cầu đặt phòng

**Priority:** Must
**Actor:** Lễ tân
**Goal:** Nhập thông tin yêu cầu của khách để làm đầu vào tìm phòng trống

**AC-01.1 — Happy path:**
- Lễ tân mở form "Yêu cầu đặt phòng"
- Nhập: Ngày đến, Ngày đi, Số khách dự kiến, Loại phòng (optional)
- Nhấn "Tìm phòng" → hệ thống chuyển sang US-02

**AC-01.2 — Validation ngày:**
- Nếu Ngày đi ≤ Ngày đến → hiện lỗi: *"Ngày đi phải sau ngày đến"*
- Nếu Ngày đến < ngày hôm nay → hiện cảnh báo (không block, cho phép đặt phòng trong quá khứ cho trường hợp nhập bù)

**AC-01.3 — Validation số khách:**
- Nếu Số khách ≤ 0 → hiện lỗi: *"Số khách phải lớn hơn 0"*
- Nếu Số khách không nhập → mặc định = 1

**AC-01.4 — Loại phòng:**
- Dropdown chọn từ danh sách loại phòng có trong hệ thống
- Cho phép để trống (tìm tất cả loại phòng trống)

**BR-01.1:** Ngày đi phải > Ngày đến (stricty greater than, không cho bằng nhau)
**BR-01.2:** Số khách là số nguyên dương

**Input fields:**
| Field | Type | Required | Validation |
|---|---|---|---|
| check_in | Date | Yes | Không trống |
| check_out | Date | Yes | > check_in |
| num_guests | Integer | Yes | > 0 |
| room_type | Enum | No | Một trong các loại hợp lệ |

---

### US-02: Kiểm tra danh sách phòng trống

**Priority:** Must
**Actor:** Lễ tân
**Goal:** Xem phòng còn trống để tránh overbooking

**AC-02.1 — Kết quả trả về:**
- Hệ thống trả danh sách phòng thỏa mãn đồng thời:
  1. Không có booking nào trùng khoảng thời gian: `(check_in < existing.check_out) AND (check_out > existing.check_in)`
  2. `room.status NOT IN ('BOOKED', 'OCCUPIED')`
  3. Đúng `room_type` nếu có lọc

**AC-02.2 — Hiển thị:**
- Mỗi phòng hiển thị: số phòng, loại phòng, giá/đêm, số người tối đa, trạng thái hiện tại
- Nếu không có phòng trống → hiển thị thông báo rõ ràng: *"Không có phòng trống trong khoảng thời gian này"*

**AC-02.3 — Lọc:**
- Cho phép lọc kết quả theo loại phòng
- Danh sách sắp xếp theo: loại phòng → số phòng

**BR-02.1 (Logic trùng ngày):**
```
Phòng TRÙNG khi: (req.check_in < booking.check_out) AND (req.check_out > booking.check_in)
Phòng TRỐNG khi: KHÔNG tồn tại booking nào trùng như trên
```

**BR-02.2:** Phòng có status = BOOKED hoặc OCCUPIED không được xuất hiện trong kết quả dù không có booking conflict.

**ERR-02.1:** check_in hoặc check_out null → trả lỗi 400

---

### US-03: Hiển thị thông tin chi tiết phòng

**Priority:** Must
**Actor:** Lễ tân
**Goal:** Xem chi tiết phòng để tư vấn khách

**AC-03.1 — Thông tin hiển thị:**
- Số phòng
- Loại phòng
- Giá / đêm (VNĐ)
- Số người tối đa
- Trạng thái hiện tại
- Mô tả (nếu có)
- Tiện nghi (nếu có)

**AC-03.2 — Điều hướng:**
- Có thể xem chi tiết từ danh sách phòng trống (US-02)
- Nút "Chọn phòng này" → thêm vào giỏ phòng cho booking

**BR-03.1:** Dữ liệu hiển thị phải nhất quán với cấu hình phòng trong hệ thống (không hard-code).

---

### US-04: Tạo đơn đặt phòng (Booking)

**Priority:** Must
**Actor:** Lễ tân
**Goal:** Ghi nhận booking chính thức, giữ phòng cho khách

**AC-04.1 — Happy path:**
- Lễ tân chọn ít nhất 1 phòng từ danh sách trống
- Nhập khách đại diện (tên, SĐT tối thiểu)
- Xác nhận → Booking được tạo với:
  - `status = BOOKED`
  - Phòng được đặt chuyển sang `status = BOOKED`
  - `created_at` được ghi nhận

**AC-04.2 — Nhiều phòng:**
- Một booking có thể chứa nhiều phòng cùng khoảng thời gian
- Tất cả phòng được chọn phải còn trống tại thời điểm confirm

**AC-04.3 — Đặt cọc:**
- Không bắt buộc đặt cọc
- Nếu có đặt cọc → ghi nhận số tiền cọc (optional field)

**AC-04.4 — Concurrency:**
- Nếu phòng vừa được đặt bởi lễ tân khác trong lúc confirm → hiện lỗi: *"Phòng [X] vừa được đặt bởi người khác. Vui lòng chọn lại."*

**BR-04.1:** Phòng bị lock ngay khi Booking được tạo thành công.
**BR-04.2:** Một phòng không thể xuất hiện trong 2 booking trùng khoảng thời gian.

**Booking data model (logical):**
```
Booking {
  id, booking_code (unique, human-readable),
  representative_name, representative_phone,
  check_in, check_out,
  rooms: Room[],
  status: BOOKED,
  deposit_amount (nullable),
  created_by (staff_id),
  created_at
}
```

**ERR-04.1:** Không có phòng nào được chọn → lỗi 400
**ERR-04.2:** Phòng đã bị người khác đặt → lỗi 409 Conflict

---

## EPIC 2 — Check-in

---

### US-05: Tạo đoàn lưu trú từ Booking

**Priority:** Must
**Actor:** Lễ tân
**Goal:** Tạo StayGroup để quản lý khách trong kỳ lưu trú

**AC-05.1 — Happy path:**
- Từ một Booking hợp lệ (status = BOOKED), lễ tân tạo StayGroup
- StayGroup được khởi tạo với:
  - `booking_id` liên kết
  - `check_in` = booking.check_in, `check_out` = booking.check_out (mặc định, có thể điều chỉnh)
  - `status = NOT_CHECKED_IN`

**AC-05.2 — Ràng buộc:**
- Mỗi Booking chỉ được tạo **1** StayGroup
- Nếu đã tồn tại StayGroup → hiện lỗi: *"Đoàn lưu trú đã được tạo cho booking này"*

**AC-05.3 — Booking không hợp lệ:**
- Booking.status ≠ BOOKED → không cho tạo StayGroup

**BR-05.1:** Booking 1–1 StayGroup (unique constraint)
**BR-05.2:** StayGroup là entity độc lập, có vòng đời riêng sau khi tạo

---

### US-06: Nhập thông tin từng khách trong đoàn

**Priority:** Must
**Actor:** Lễ tân
**Goal:** Nhập đủ thông tin khách để đáp ứng quy định lưu trú

**AC-06.1 — Thông tin bắt buộc mỗi khách:**
| Field | Required | Note |
|---|---|---|
| full_name | Yes | Họ và tên đầy đủ |
| date_of_birth | Yes | |
| doc_type | Yes | CCCD / HO_CHIEU |
| doc_number | Yes | |

**AC-06.2 — Thêm nhiều khách:**
- Form cho phép thêm nhiều khách vào cùng 1 StayGroup
- Không giới hạn số khách (giới hạn thực tế do phân phòng)

**AC-06.3 — Validation:**
- Thiếu bất kỳ field bắt buộc → hiện lỗi inline, không submit được

**BR-06.1:** Không cho phép check-in (US-11) nếu có bất kỳ khách nào thiếu thông tin bắt buộc.

---

### US-07: Quét CCCD/Hộ chiếu tự động nhập thông tin khách

**Priority:** Must (confirmed)
**Actor:** Lễ tân
**Goal:** Nhập liệu nhanh qua camera/scanner

**AC-07.1 — CCCD (QR code):**
- Đọc QR code trên mặt sau CCCD
- Tự động điền: Họ tên, Ngày sinh, Số CCCD

**AC-07.2 — CCCD / Hộ chiếu (OCR):**
- Chụp ảnh mặt trước CCCD hoặc trang dữ liệu Hộ chiếu
- OCR API trích xuất: Họ tên, Ngày sinh, Số giấy tờ
- Thời gian xử lý < 3 giây

**AC-07.3 — Sau quét:**
- Lễ tân xem lại thông tin đã điền, có thể sửa bất kỳ field nào
- Nút "Xác nhận" → lưu thông tin guest

**AC-07.4 — Lỗi quét:**
- Nếu không đọc được → thông báo lỗi rõ ràng, fallback về nhập tay

**BR-07.1:** Quét chỉ là phương thức nhập liệu nhanh, không thay thế validation.

**OQ-3 (cần xác nhận):** Provider OCR là FPT.AI hay tự triển khai?

---

### US-08: Kiểm tra trùng khách theo giấy tờ

**Priority:** Must
**Actor:** Hệ thống (tự động)
**Goal:** Tránh tạo bản ghi khách trùng lặp

**AC-08.1 — Lookup trước khi tạo:**
- Khi lễ tân nhập hoặc quét giấy tờ, hệ thống tự lookup theo `(doc_type, doc_number)`
- Nếu **tìm thấy** → hiển thị thông tin khách đã có, hỏi: *"Khách này đã có trong hệ thống. Dùng thông tin này?"*
  - Nếu đồng ý → reuse Guest record
  - Nếu không → cho phép nhập tay (nhưng không override doc_number đã tồn tại)
- Nếu **không tìm thấy** → tạo mới Guest record

**AC-08.2 — Không ghi đè:**
- Không tự động ghi đè dữ liệu cũ khi tìm thấy guest
- Chỉ update nếu lễ tân xác nhận tường minh

**AC-08.3 — Reuse:**
- Một Guest record có thể xuất hiện trong nhiều StayGroup khác nhau

**BR-08.1:** DB unique constraint trên `(doc_type, doc_number)` — enforce ở DB level.
**BR-08.2:** Application phải check duplicate trước khi insert để trả lỗi thân thiện.

---

### US-09: Phân khách vào phòng cụ thể

**Priority:** Must
**Actor:** Lễ tân
**Goal:** Gán từng khách vào một phòng trong booking

**AC-09.1 — Happy path:**
- Lễ tân chọn khách → chọn phòng từ danh sách phòng thuộc booking
- Xác nhận → ghi nhận GuestRoomAssignment

**AC-09.2 — Ràng buộc phòng:**
- Chỉ được gán khách vào phòng **thuộc booking hiện tại**
- Dropdown phòng chỉ hiển thị phòng trong booking

**AC-09.3 — Ràng buộc khách:**
- Một khách chỉ được gán **1 phòng** tại một thời điểm trong 1 StayGroup
- Nếu đổi phòng trước check-in → cho phép (ghi đè assignment)

**AC-09.4 — Thay đổi trước check-in:**
- Được phép đổi phòng tự do trước khi xác nhận check-in

**BR-09.1:** GuestRoomAssignment unique trên `(guest_id, stay_group_id)` — 1 khách 1 phòng trong 1 đoàn.

---

### US-10: Kiểm soát số lượng khách tối đa theo phòng

**Priority:** Must
**Actor:** Hệ thống (tự động khi phân phòng)
**Goal:** Không vượt sức chứa phòng

**AC-10.1 — Khi gán khách:**
- Đếm số khách hiện tại trong phòng (trong cùng StayGroup)
- Nếu `current_count + 1 > room.max_guests` → block, hiện lỗi:
  *"Phòng [X] đã đủ [max] người. Không thể thêm khách."*

**AC-10.2 — Áp dụng cho:**
- Phân phòng ban đầu (US-09)
- Thêm khách mới trong kỳ lưu trú (US-12)
- Chuyển phòng (US-13)

**BR-10.1:** `room.max_guests` là cấu hình cố định của phòng, không thể override.

---

### US-11: Xác nhận check-in

**Priority:** Must
**Actor:** Lễ tân
**Goal:** Chính thức bắt đầu kỳ lưu trú

**AC-11.1 — Precondition (hệ thống tự kiểm tra):**
- [ ] Tất cả khách trong StayGroup có đủ thông tin bắt buộc
- [ ] Tất cả khách đã được phân phòng hợp lệ
- [ ] StayGroup.status = NOT_CHECKED_IN
- Nếu thiếu bất kỳ điều kiện → hiện danh sách lỗi cụ thể, không cho check-in

**AC-11.2 — Khi xác nhận:**
- `StayGroup.status` → `STAYING`
- Tất cả phòng trong booking → `status = OCCUPIED`
- Ghi `audit_log`: `{event: CHECK_IN, stay_group_id, performed_by, timestamp}`

**AC-11.3 — UX:**
- Nút "Xác nhận Check-in" chỉ enabled khi tất cả điều kiện đã thỏa mãn
- Màn hình confirmation trước khi submit

**BR-11.1:** Check-in là hành động one-way — sau khi check-in không thể hoàn tác (chỉ check-out).

---

## EPIC 3 — During Stay (Lưu trú)

---

### US-12: Thêm khách mới vào đoàn trong kỳ lưu trú

**Priority:** Must
**Actor:** Lễ tân
**Goal:** Bổ sung khách phát sinh trong kỳ lưu trú

**AC-12.1 — Precondition:**
- StayGroup.status = STAYING

**AC-12.2 — Luồng:**
- Nhập thông tin khách mới (có quét CCCD — US-07, US-08)
- Phân phòng cho khách mới (kiểm tra sức chứa — US-10)
- Ghi `audit_log`: `{event: GUEST_ADDED, guest_id, room_id, timestamp}`

**AC-12.3 — Phân phòng bắt buộc:**
- Khách mới phải được phân phòng trước khi lưu
- Không cho thêm khách "lơ lửng" chưa có phòng

**BR-12.1:** Chỉ thêm được khách khi trạng thái = STAYING, không phải WAITING_CHECKOUT hay các trạng thái khác.

---

### US-13: Chuyển phòng cho khách

**Priority:** Must
**Actor:** Lễ tân
**Goal:** Điều chỉnh phân phòng trong kỳ lưu trú

**AC-13.1 — Điều kiện:**
- Phòng đích còn chỗ (không vượt max_guests)
- Phòng đích thuộc booking (OQ-1 cần xác nhận)

**AC-13.2 — Thực hiện:**
- Cập nhật GuestRoomAssignment ngay lập tức
- Ghi lịch sử: `{guest_id, from_room_id, to_room_id, changed_at, changed_by}`

**AC-13.3 — UX:**
- Hiển thị phòng nguồn, danh sách phòng đích hợp lệ
- Xác nhận trước khi chuyển

**OQ-1:** Phòng đích có được nằm ngoài booking gốc không? → Cần PO xác nhận.

---

### US-14: Ghi nhận dịch vụ phát sinh

**Priority:** Must
**Actor:** Lễ tân
**Goal:** Tính tiền dịch vụ khi check-out

**AC-14.1 — Thêm dịch vụ:**
- Gắn với phòng hoặc cả đoàn (StayGroup)
- Fields bắt buộc: tên dịch vụ, số lượng, đơn giá
- Cho phép thêm nhiều lần

**AC-14.2 — Tính tiền:**
- `service_total = SUM(quantity × unit_price)` cho tất cả dịch vụ chưa thanh toán

**AC-14.3 — Bảo vệ dữ liệu:**
- Dịch vụ đã thanh toán: `is_paid = true` → không cho sửa/xóa
- Hiện badge/label "Đã thanh toán" trên item đó

**BR-14.1:** Soft-delete / immutable sau khi thanh toán, không hard-delete.

---

## EPIC 4 — Check-out & Payment

---

### US-15: Tổng hợp chi phí lưu trú

**Priority:** Must
**Actor:** Lễ tân
**Goal:** Xem hóa đơn trước khi thu tiền

**AC-15.1 — Công thức:**
```
Tiền phòng = SUM(room.price_per_night × số_đêm) cho mỗi phòng trong booking
Số đêm = (check_out - check_in) tính theo ngày dương lịch
Tổng dịch vụ = SUM(service.quantity × service.unit_price)
TỔNG = Tiền phòng + Tổng dịch vụ - Tiền cọc (nếu có)
```

**AC-15.2 — Hiển thị chi tiết:**
- Từng phòng: số phòng, số đêm, giá/đêm, thành tiền
- Từng dịch vụ: tên, số lượng, đơn giá, thành tiền
- Tiền cọc (nếu có): trừ vào tổng
- TỔNG CỘNG nổi bật

**AC-15.3 — In hóa đơn tạm:**
- Nút "In hóa đơn tạm" → PDF preview / print

---

### US-16: Thực hiện check-out

**Priority:** Must
**Actor:** Lễ tân
**Goal:** Kết thúc kỳ lưu trú, chuyển sang thanh toán

**AC-16.1 — Precondition:**
- StayGroup.status = STAYING

**AC-16.2 — Khi check-out:**
- StayGroup.status → `WAITING_PAYMENT`
- Block: không cho thêm khách, không cho chuyển phòng, không cho thêm dịch vụ mới

**AC-16.3 — Phòng:**
- Phòng chuyển sang `WAITING_CLEANING` chỉ **sau khi thanh toán hoàn tất** (không phải ngay khi check-out)

**BR-16.1:** Check-out chỉ thực hiện được khi StayGroup = STAYING.

---

### US-17: Thanh toán lưu trú và dịch vụ

**Priority:** Must
**Actor:** Lễ tân
**Goal:** Thu tiền hoặc ghi công nợ

**AC-17.1 — Phương thức thanh toán:**
- Tiền mặt
- Chuyển khoản ngân hàng
- (OQ-6: có cần tích hợp VNPay/MoMo không?)

**AC-17.2 — Thanh toán đủ:**
- Ghi nhận Payment: `{amount, method, paid_at}`
- StayGroup.status → `PAID`
- Tất cả phòng trong booking → `status = WAITING_CLEANING`
- Đánh dấu tất cả service trong StayGroup: `is_paid = true`

**AC-17.3 — Thanh toán một phần:**
- Ghi nhận số tiền đã trả
- Tạo Debt record cho phần còn thiếu (US-18)
- StayGroup.status giữ nguyên `WAITING_PAYMENT` cho đến khi trả đủ

**AC-17.4 — Nhiều lần thanh toán:**
- Hỗ trợ thu tiền nhiều lần cho cùng 1 lưu trú (trả góp/trả bổ sung)

---

### US-18: Ghi nhận công nợ

**Priority:** Must
**Actor:** Lễ tân
**Goal:** Quản lý khoản nợ chưa thanh toán

**AC-18.1 — Tạo công nợ:**
```
Debt {
  stay_group_id,
  amount (số tiền nợ),
  responsible_person (tên người chịu trách nhiệm),
  due_date (hạn thanh toán),
  note (optional),
  created_by, created_at,
  status: UNPAID / PAID
}
```

**AC-18.2 — Không tạo trùng:**
- Mỗi lưu trú chỉ có 1 Debt record active
- Nếu đã có Debt active → update thay vì tạo mới

**AC-18.3 — Tra cứu:**
- Tìm kiếm debt theo: khách (tên/CCCD), booking_code, khoảng ngày

**AC-18.4 — Xóa nợ:**
- Khi thanh toán đủ → Debt.status → PAID

---

### US-19: Cập nhật trạng thái phòng sau check-out

**Priority:** Must
**Actor:** Lễ tân / Nhân viên dọn phòng
**Goal:** Chuẩn bị phòng đón khách mới

**AC-19.1 — Luồng trạng thái:**
```
OCCUPIED → [check-out + thanh toán] → WAITING_CLEANING → [dọn xong] → AVAILABLE
```

**AC-19.2 — Cập nhật "Dọn xong":**
- Lễ tân (hoặc nhân viên được phân quyền) xác nhận "Phòng đã dọn xong"
- Room.status → AVAILABLE

**AC-19.3 — Không cho đặt phòng chưa sẵn sàng:**
- Phòng status = WAITING_CLEANING không xuất hiện trong kết quả US-02

---

## EPIC 5 — Báo cáo (Reporting)

---

### US-20: Hiển thị danh sách khách lưu trú đêm

**Priority:** Must
**Actor:** Lễ tân
**Goal:** Tuân thủ quy định khai báo lưu trú

**AC-20.1 — Dữ liệu hiển thị:**
| Column | Source |
|---|---|
| Họ tên | Guest.full_name |
| Phòng | Room.room_number |
| Ngày sinh | Guest.date_of_birth |
| Số CCCD/Hộ chiếu | Guest.doc_number |
| Đoàn lưu trú | StayGroup.id |
| Booking | Booking.booking_code |

**AC-20.2 — Logic "lưu trú qua đêm":**
- Khách được tính là lưu trú đêm N nếu: `check_in.date <= N < check_out.date`
- Lọc theo ngày (calendar picker)

---

### US-21: Lọc danh sách lưu trú

**Priority:** Must
**Actor:** Lễ tân
**Goal:** Tra cứu nhanh

**AC-21.1 — Bộ lọc:**
- Ngày lưu trú (date picker)
- Số phòng (dropdown)
- Đoàn lưu trú (search by StayGroup ID hoặc tên khách đại diện)
- Kết hợp nhiều điều kiện lọc (AND logic)

**AC-21.2 — Kết quả:**
- Bảng có phân trang (20 dòng/trang mặc định)
- Có thể xuất (nút Export → US-22)

---

### US-22: Xuất file báo cáo lưu trú cho phường

**Priority:** Must
**Actor:** Lễ tân
**Goal:** Báo cáo theo yêu cầu cơ quan quản lý

**AC-22.1 — Nội dung file:**
- Họ tên khách
- Ngày sinh
- Số CCCD / Hộ chiếu
- Phòng ở
- Đoàn / Booking
- Ngày báo cáo

**AC-22.2 — Định dạng:**
- Xuất PDF (A4, portrait)
- Xuất Excel (.xlsx)
- Người dùng chọn format trước khi tải

**AC-22.3 — Chọn ngày:**
- Date picker chọn ngày cần xuất báo cáo
- File tên: `luutru_[YYYY-MM-DD].[pdf|xlsx]`

**OQ-4:** Có mẫu biểu chuẩn của phường/công an không? → Cần PO cung cấp mẫu.

---

## Tóm tắt trạng thái (State Summary)

### Room Status
| Status | Tiếng Việt | Mô tả |
|---|---|---|
| AVAILABLE | Trống | Có thể đặt |
| BOOKED | Đã đặt | Có booking, chưa check-in |
| OCCUPIED | Đang sử dụng | Đang có khách |
| WAITING_CLEANING | Chờ dọn | Vừa check-out, chưa vệ sinh |

### StayGroup Status
| Status | Tiếng Việt | Transition |
|---|---|---|
| NOT_CHECKED_IN | Chưa check-in | → STAYING (khi check-in) |
| STAYING | Đang lưu trú | → WAITING_PAYMENT (khi check-out) |
| WAITING_PAYMENT | Chờ thanh toán | → PAID (khi thanh toán đủ) |
| PAID | Đã thanh toán | Terminal state |

### Booking Status
| Status | Tiếng Việt | Note |
|---|---|---|
| BOOKED | Đã đặt | Trạng thái duy nhất trong MVP |
| CANCELLED | Đã hủy | OQ-2: cần xác nhận có trong MVP không |

---

## Open Questions cần PO/PM xác nhận

| ID | Câu hỏi | Ảnh hưởng | Deadline |
|---|---|---|---|
| OQ-1 | Chuyển phòng (US-13): Phòng đích có thể ngoài booking gốc? | Business rule | Trước Sprint 2 |
| OQ-2 | Có flow hủy Booking không? Trạng thái phòng khi hủy? | State machine | Trước Sprint 1 |
| OQ-3 | OCR provider: FPT.AI hay tự triển khai? | Architecture | Ngay |
| OQ-4 | Mẫu biểu báo cáo phường: có file mẫu không? | Report format | Trước Sprint 4 |
| OQ-5 | Phân quyền Lễ tân vs Quản lý: có trong MVP? | Auth scope | Trước Sprint 1 |
| OQ-6 | Thanh toán online (VNPay/MoMo): có trong MVP? | Integration | Trước Sprint 4 |
| OQ-7 | Múi giờ: chỉ Vietnam (UTC+7)? | DateTime | Trước Sprint 1 |
