import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { PageSkeleton } from '@/components/feedback/PageSkeleton';

// Pages are lazy-loaded so each route ships as its own chunk.
const LeaderboardPage = lazy(() =>
  import('@/features/leaderboard/LeaderboardPage').then((m) => ({ default: m.LeaderboardPage })),
);
const MinerPage = lazy(() =>
  import('@/features/miner/MinerPage').then((m) => ({ default: m.MinerPage })),
);
const ControlPage = lazy(() =>
  import('@/features/control/ControlPage').then((m) => ({ default: m.ControlPage })),
);
const HardwarePage = lazy(() =>
  import('@/features/hardware/HardwarePage').then((m) => ({ default: m.HardwarePage })),
);
const ComparePage = lazy(() =>
  import('@/features/compare/ComparePage').then((m) => ({ default: m.ComparePage })),
);

export function AppRouter() {
  return (
    <AppShell>
      <Suspense fallback={<PageSkeleton />}>
        <Routes>
          <Route path="/" element={<LeaderboardPage />} />
          {/* "My Miner": resolves to the logged-in operator's own miner (private). */}
          <Route path="/miner" element={<MinerPage />} />
          {/* A specific miner by UID (e.g. from leaderboard links) stays public. */}
          <Route path="/miner/:uid" element={<MinerPage />} />
          <Route path="/control" element={<ControlPage />} />
          <Route path="/hardware" element={<HardwarePage />} />
          <Route path="/compare" element={<ComparePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </AppShell>
  );
}
