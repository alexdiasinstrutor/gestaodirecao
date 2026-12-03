# Módulo `hooks` — Requisitos

## Visão Geral
Hooks React customizados para detectar conectividade (`useOnlineStatus`), gerenciar modo de interface simplificado/completo (`useInterfaceMode`) e controlar instalação PWA (`usePWAInstall`).

## Requisitos Funcionais
| ID | Requisito | Prioridade | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Detectar estado online/offline do navegador | Must | `useOnlineStatus` reflete `navigator.onLine` e eventos |
| RF-02 | Alternar modo de interface | Should | `useInterfaceMode` persiste preferência |
| RF-03 | Capturar evento `beforeinstallprompt` para PWA | Could | `usePWAInstall` expõe prompt de instalação |
