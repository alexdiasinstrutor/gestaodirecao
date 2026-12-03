# Fluxograma — Função `evaluateHardwareForLiveMap` (`src/lib/lessonCheckinService.ts`)

```mermaid
flowchart TD
    A["evaluateHardwareForLiveMap(options)"] --> B{"forceLowSpec?"}
    B -- Sim --> Z["canRunLiveMap = false (modo leve)"]
    B -- Não --> C{"Canvas 2D disponível?"}
    C -- Não --> Z
    C -- Sim --> D{"deviceMemory < 2 GB?"}
    D -- Sim --> Z
    D -- Não --> E{"hardwareConcurrency < 2?"}
    E -- Sim --> Z
    E -- Não --> F{"saveData ou 2g / slow-2g?"}
    F -- Sim --> Z
    F -- Não --> G["canRunLiveMap = true (mapa ao vivo ativo)"]
```
