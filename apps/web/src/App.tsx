import { AppRoutes } from '@/app/router';
import { useResumePolling } from '@/app/useResumePolling';

export function App() {
  useResumePolling();
  return (
    <main>
      <AppRoutes />
    </main>
  );
}
