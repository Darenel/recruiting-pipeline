import { Route, Routes } from 'react-router-dom';
import { Login, Missing, Shell } from './Shell';

export function App() {
  return <Routes><Route path="/login" element={<Login/>}/><Route element={<Shell/>}>
    <Route index element={<h1>Dashboard</h1>}/>
    <Route path="*" element={<Missing/>}/>
  </Route></Routes>;
}
