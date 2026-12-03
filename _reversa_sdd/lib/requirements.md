# Módulo `lib` — Requisitos

## Visão Geral
Camada de serviços e infraestrutura do cliente: motor `local-first` (`storage.ts`), adaptadores Supabase/Firebase, fila `cloudOutbox`, planos SaaS, telemetria GPS + OSRM Snap-to-Road, geração de PDFs e agentes internos de proteção (`codeGuardAgent`, `monitoringAgent`).

## Regras de Negócio
- `evaluateHardwareForLiveMap` desativa mapa ao vivo se RAM < 2GB, CPU < 2 núcleos, 2G/saveData ou sem Canvas 2D (`src/lib/lessonCheckinService.ts:73-105`). 🟢
- `codeGuardAgent` mantém `travaAtiva: true` por padrão e cria snapshot baseline (`src/lib/agents/codeGuardAgent.ts:39-52`). 🟢
- `canAccessModule` controla acesso a recursos conforme `SaaSPlanType` e `modulosCustomizados` (`src/lib/saasPlans.ts`). 🟢

## Requisitos Funcionais
| ID | Requisito | Prioridade | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Persistir dados localmente e sincronizar com Supabase | Must | `initDatabase` e `syncFromSupabase` mantêm consistência |
| RF-02 | Avaliar hardware antes do mapa ao vivo e ajustar rota OSRM | Must | Fallback automático para modo leve sem perda de coordenadas |
| RF-03 | Gerar PDFs de dossiê, recibos e relatório IRPF | Should | `jspdf` gera arquivos válidos |
