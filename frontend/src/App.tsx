import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { Login, Missing, Shell } from './Shell';

import { BoardPage } from './Board';
import { Applications, Detail, NewApplication } from './Applications';

import { CatalogPage } from './Catalog';

import { ActivityPage } from './Activity';
import { Loading } from './ui';

const Dashboard = lazy(() => import('./Dashboard'));

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Shell />}>
        <Route
          index
          element={
            <Suspense fallback={<Loading />}>
              <Dashboard />
            </Suspense>
          }
        />
        <Route path="activity" element={<ActivityPage />} />
        <Route path="board" element={<BoardPage />} />
        <Route path="applications" element={<Applications />} />
        <Route path="applications/new" element={<NewApplication />} />
        <Route path="applications/:id" element={<Detail />} />
        {(['candidates', 'companies', 'vacancies'] as const).map((kind) => (
          <Route
            key={kind}
            path={kind}
            element={<CatalogPage key={kind} kind={kind} />}
          />
        ))}
        <Route path="*" element={<Missing />} />
      </Route>
    </Routes>
  );
}
