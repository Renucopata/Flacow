import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router';
import { brand } from '../brand/brand.ts';
import { Onboarding } from './features/auth/onboarding.tsx';
import { SignIn } from './features/auth/sign-in.tsx';
import { AddFood } from './features/food/add-food.tsx';
import { FoodDay } from './features/food/food-day.tsx';
import { ExerciseList, ExerciseProgress } from './features/train/exercise-progress.tsx';
import { RoutineEditor } from './features/train/routine-editor.tsx';
import { TrainHome } from './features/train/train-home.tsx';
import { WorkoutDetail } from './features/train/workout-detail.tsx';
import { WorkoutHistory } from './features/train/workout-history.tsx';
import { WorkoutSession } from './features/train/workout-session.tsx';
import { You } from './features/you/you.tsx';
import { ProfileContext, refreshTraining, useMe } from './lib/data.ts';
import { setUser, startSync, useLocal } from './lib/local.ts';
import { TabBar, tabs } from './tab-bar.tsx';
import { Button } from './ui/controls.tsx';
import { Logo } from './ui/screen.tsx';

export function App() {
  const { data: me, error, refetch, isFetching } = useMe();
  const userId = me?.userId ?? null;
  const localUser = useLocal((s) => s.userId);
  const { pathname } = useLocation();

  useEffect(() => { setUser(userId); }, [userId]);
  useEffect(() => (userId && localUser === userId ? startSync(refreshTraining) : undefined), [userId, localUser]);
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  if (me === undefined) {
    return (
      <div className="on-hero grid min-h-dvh place-content-center justify-items-center gap-5 bg-hero px-8 text-center text-on-hero">
        <Logo size={72} />
        {error && !isFetching && (
          <>
            <p>{brand.name} can't be reached right now. Check your connection.</p>
            <Button onClick={() => void refetch()}>Try again</Button>
          </>
        )}
      </div>
    );
  }
  if (!me) return <SignIn />;
  if (!me.profile) return <Onboarding />;
  if (localUser !== me.userId) return null;

  return (
    <ProfileContext value={me.profile}>
      <Routes>
        <Route path="/" element={<TrainHome />} />
        <Route path="/workout" element={<WorkoutSession />} />
        <Route path="/workouts" element={<WorkoutHistory />} />
        <Route path="/workouts/:id" element={<WorkoutDetail />} />
        <Route path="/routines/:id" element={<RoutineEditor />} />
        <Route path="/exercises" element={<ExerciseList />} />
        <Route path="/exercises/:id" element={<ExerciseProgress />} />
        <Route path="/food" element={<FoodDay />} />
        <Route path="/food/add" element={<AddFood />} />
        <Route path="/you" element={<You email={me.email} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {tabs.some((t) => t.to === pathname) && <TabBar />}
    </ProfileContext>
  );
}
