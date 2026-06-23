# Hotel PMS — Project Documentation Index

> Stack: React + Spring Boot (Java 21) + PostgreSQL 16
> Scale: 50–200 phòng | 5–10 lễ tân đồng thời

## Tài liệu

| File | Role | Nội dung |
|---|---|---|
| [SPEC.md](SPEC.md) | SA/All | Tech stack, project structure, code style, boundaries, success criteria |
| [BA-REQUIREMENTS.md](BA-REQUIREMENTS.md) | BA | Acceptance criteria chi tiết cho tất cả 22 US |
| [SA-ARCHITECTURE.md](SA-ARCHITECTURE.md) | SA | System architecture, DB schema (15 tables), API spec, security |
| [TEST-PLAN.md](TEST-PLAN.md) | QA | 30+ unit TC, 24 integration TC, 5 E2E flows, security test |
| [DEV-TASKS.md](DEV-TASKS.md) | Dev | Sprint breakdown, task checklist, Definition of Done |

## Quyết định đã chốt (PO confirmed)

| # | Quyết định |
|---|---|
| OQ-1 | Chuyển phòng được phép ra ngoài booking gốc |
| OQ-2 | Có flow hủy Booking trong MVP |
| OQ-3 | OCR provider: FPT.AI eKYC API |
| OQ-5 | Phân quyền RECEPTIONIST + MANAGER từ MVP |
| OQ-6 | Tích hợp VNPay trong MVP |
| OQ-7 | Chỉ UTC+7, lưu UTC trong DB |

## Open Questions còn lại

| # | Câu hỏi | Cần ai |
|---|---|---|
| OQ-4 | Mẫu biểu báo cáo phường — có file mẫu? | PO cung cấp trước Sprint 4 |

## Sprint Plan

| Sprint | Focus | US |
|---|---|---|
| Sprint 1 | Foundation + Booking | US-01 → US-04 |
| Sprint 2 | Check-in | US-05 → US-11 |
| Sprint 3 | During Stay + Check-out | US-12 → US-16 |
| Sprint 4 | Payment + Reporting | US-17 → US-22 |
