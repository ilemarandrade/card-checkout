import { AppRoutes } from '@/app/router';
import { useLeaveResultCleanup } from '@/app/useLeaveResultCleanup';
import { useResumePolling } from '@/app/useResumePolling';

export function App() {
  useResumePolling();
  useLeaveResultCleanup();
  return (
    <main>
      <AppRoutes />
    </main>
  );
}
