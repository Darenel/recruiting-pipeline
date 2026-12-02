import { useState, type FormEvent } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Activity, Building2, BriefcaseBusiness, Columns3, LayoutDashboard, List, LogOut, Moon, Search, Sun, Users } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { useSession } from './session';
import { Notice } from './ui';

const links = [
  ['/', 'Dashboard', LayoutDashboard], ['/board', 'Pipeline board', Columns3],
  ['/applications', 'Applications', List], ['/candidates', 'Candidates', Users],
  ['/companies', 'Companies', Building2], ['/vacancies', 'Vacancies', BriefcaseBusiness],
  ['/activity', 'Activity', Activity],
] as const;

function Brand() {
  return <div className="brand"><span className="mark" aria-hidden="true"><i/><i/><i/></span>Recruiting Pipeline</div>;
}

export function Login() {
  const { login, user } = useSession();
  const location = useLocation();
  const destination = location.state?.from;
  const signIn = useMutation({ mutationFn: (data: FormData) => login(String(data.get('email')), String(data.get('password'))) });
  if (user) return <Navigate replace to={typeof destination === 'string' && /^\/(?!\/)/.test(destination) ? destination : '/'} />;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    signIn.mutate(new FormData(event.currentTarget));
  }
  return <main className="login"><div className="login-card"><Brand/><h1>Sign in</h1>
    <form onSubmit={submit}><label>Email<input name="email" type="email" autoComplete="username" required/></label>
    <label>Password<input name="password" type="password" autoComplete="current-password" required/></label>
    <Notice error={signIn.error}/><button className="primary" disabled={signIn.isPending}>Sign in</button></form></div></main>;
}

export function Shell() {
  const { user, logout } = useSession();
  const location = useLocation();
  const navigate = useNavigate();
  const [dark, setDark] = useState(() => localStorage.getItem('theme') === 'dark');
  if (!user) return <Navigate replace to="/login" state={{ from: location.pathname + location.search + location.hash }}/>;
  function search(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    navigate('/candidates?search=' + encodeURIComponent(String(new FormData(e.currentTarget).get('search') ?? '')));
  }
  return <div className="shell" data-theme={dark ? 'dark' : 'light'}><a className="skip" href="#content">Skip to content</a>
    <aside><Brand/><nav aria-label="Main">{links.map(([url, label, Icon]) => <NavLink key={url} end={url === '/'} to={url}><Icon size={17}/>{label}</NavLink>)}</nav>
    <div className="profile"><strong>{user.name}</strong><small>{user.role === 'ADMIN' ? 'Administrator' : 'Recruiter'}</small>
    <button onClick={logout}><LogOut size={15}/> Sign out</button></div></aside>
    <div className="workspace"><header><form role="search" onSubmit={search}><Search size={17}/><input name="search" aria-label="Search candidates" placeholder="Search candidates…"/></form>
    <button aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} onClick={() => { localStorage.setItem('theme', dark ? 'light' : 'dark'); setDark(!dark); }}>{dark ? <Sun size={18}/> : <Moon size={18}/>}</button></header>
    <main id="content" tabIndex={-1}><Outlet/></main></div></div>;
}

export function Missing() {
  return <><h1>Page unavailable</h1><Link to="/">Back to dashboard</Link></>;
}
