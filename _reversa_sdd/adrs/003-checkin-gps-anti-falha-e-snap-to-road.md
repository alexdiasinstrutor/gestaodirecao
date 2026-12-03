# ADR 003 — Check-in GPS Anti-Falha e Ajuste de Rota OSRM Snap-to-Road

- **Status:** Aceito (Retroativo) 🟢
- **Evidências:** `src/lib/lessonCheckinService.ts`, `src/lib/routeSnapToRoad.ts`, commits `c742391`, `6593d3c`, `d7199ce`.

## Contexto
Dispositivos móveis de entrada podem travar ao renderizar mapas ao vivo continuamente durante aulas práticas, enquanto o GPS bruto apresenta desvios de traçado em vias urbanas.

## Decisão
Implementar `evaluateHardwareForLiveMap` antes de iniciar o mapa ao vivo (desativando a renderização em tempo real se RAM < 2 GB, CPU < 2 núcleos, conexão 2G/Save-Data ou sem Canvas 2D) e aplicar `routeSnapToRoad` via OSRM para alinhar o trajeto às vias reais.

## Alternativas Consideradas
- Renderização obrigatória de mapa ao vivo para todos os dispositivos (rejeitada pelo risco de crash em aparelhos modestos).

## Consequências
- **Positivas:** Estabilidade garantida em aparelhos de baixo custo e precisão visual do trajeto final.
- **Negativas:** Dependência de serviço OSRM externo para o pós-processamento de Snap-to-Road.
