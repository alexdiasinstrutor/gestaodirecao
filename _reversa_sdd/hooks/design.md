# Módulo `hooks` — Design Técnico

## Interface
- `useOnlineStatus()` (`src/hooks/useOnlineStatus.ts`)
- `useInterfaceMode()` (`src/hooks/useInterfaceMode.ts`)
- `usePWAInstall()` (`src/hooks/usePWAInstall.ts`)

## Fluxo Principal
Hooks encapsulam listeners de `window` (`online`, `offline`, `beforeinstallprompt`) e estado local de UI consumido por `src/App.tsx`.
