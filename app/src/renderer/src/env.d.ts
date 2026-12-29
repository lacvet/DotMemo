/// <reference types="vite/client" />
import type { SNotionBridge } from '../../shared/api'
declare global {
  interface Window {
    snotion: SNotionBridge
  }
}
