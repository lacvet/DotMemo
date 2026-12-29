import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { loadAppFont } from './lib/app-font'
import { loadTexts, watchLang } from './lib/lang'
import { queryClient, startInvalidation } from './lib/queries'
import { keepWorkDays } from './lib/workdays'
import './styles/themes.css'
import './styles/base.css'

loadAppFont()
startInvalidation()
watchLang()
// 한국어면 읽을 글이 없어 바로 그린다
void loadTexts('app').then(() => createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>
))
// 첫 화면을 그린 다음에 읽는다
requestIdleCallback(keepWorkDays)
