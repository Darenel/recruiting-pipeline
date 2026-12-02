import { Route, Routes } from 'react-router-dom';
import { Login, Missing, Shell } from './Shell';

import { BoardPage } from './Board';
import { Applications, Detail, NewApplication } from './Applications';

import { CatalogPage } from './Catalog';

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Shell />}>
        <Route index element={<h1>Dashboard</h1>} />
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
