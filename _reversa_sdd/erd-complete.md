# ERD Completo — site-alex (`supabase_schema.sql` + `src/types/index.ts`)

```mermaid
erDiagram
    organizations ||--o{ users : "possui"
    organizations ||--o{ vehicles : "mantem"
    organizations ||--o{ students : "matricula"
    organizations ||--o{ package_offers : "oferece"
    organizations ||--o{ discount_coupons : "emite"
    users ||--o{ lessons : "ministra"
    students ||--o{ lessons : "realiza"
    vehicles ||--o{ lessons : "utiliza"
    students ||--o{ accounts_receivable : "gera"
    accounts_receivable ||--o{ payment_records : "recebe"
    students ||--o{ student_transfers : "transfere"
    discount_coupons ||--o{ coupon_redemptions : "resgata"
    organizations ||--o{ expenses : "registra"
    organizations ||--o{ investments : "planeja"
    organizations ||--o{ audit_logs : "audita"
    users ||--o{ available_slots : "disponibiliza"
    students ||--o{ whatsapp_logs : "notifica"
```
