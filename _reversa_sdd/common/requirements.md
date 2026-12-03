# Módulo `common` — Requisitos

## Visão Geral
Componentes transversais reutilizados pelos painéis Admin, Instrutor e Aluno: check-in GPS, mapas geográficos, PIX/QRCode, recibos, cupons, 2FA, auditoria, CEP e blindagem contra falhas (`ErrorBoundary`).

## Regras de Negócio
- `ErrorBoundary` protege toda a árvore React contra tela branca (commit `05aed72`). 🟢
- `LessonCheckinView` respeita o modo leve anti-falha de `evaluateHardwareForLiveMap`. 🟢

## Requisitos Funcionais
| ID | Requisito | Prioridade | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Renderizar check-in GPS e mapa de rota da aula | Must | Grava pontos GPS e exibe rota pós-aula |
| RF-02 | Gerar QR Code PIX e recibo digital com assinatura | Must | `PixQrCodeModal` e `PaymentReceiptModal` funcionais |
| RF-03 | Gerenciar cupons, 2FA, auditoria e consulta CEP | Should | Modais integrados ao `db` |
