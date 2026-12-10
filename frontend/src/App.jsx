import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Activity, ArrowDownLeft, ArrowUpRight, Bell, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Clock3, FileText, Headphones, LayoutDashboard, LogOut, Menu, MessageSquare, Mic2, MoreHorizontal, Phone, Plus, Search, Settings2, ShieldCheck, Sparkles, Stethoscope, Users, X } from 'lucide-react';
import { api, apiMessage, beginSession, unwrap } from './api.js';
import { translate } from './i18n.js';
import { getReceptionReply, simulatorExamples } from './receptionist.js';

const CallActivityChart = lazy(() => import('./components/charts/CallActivityChart.jsx'));

const AuthContext = createContext(null);
const useAuth = () => useContext(AuthContext);
const LocaleContext = createContext(null);
const useLocale = () => useContext(LocaleContext);

function LocaleProvider({ children }) {
  const [language, setLanguage] = useState(() => {
    const saved = localStorage.getItem('care-desk-language');
    return ['fr', 'ar', 'en'].includes(saved) ? saved : 'fr';
  });
  const t = useCallback(value => translate(value, language), [language]);
  useEffect(() => {
    localStorage.setItem('care-desk-language', language);
      document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  }, [language]);
  const value = useMemo(() => ({ language, setLanguage, t }), [language, t]);
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

const navSections = [
  { label: 'Workspace', items: [
    ['Overview', '/', LayoutDashboard], ['Appointments', '/appointments', CalendarDays], ['Patients', '/patients', Users], ['Calls', '/calls', Phone],
  ] },
  { label: 'Engagement', items: [
    ['AI agents', '/agents', Mic2], ['Messages', '/messages', MessageSquare], ['Notifications', '/notifications', Bell],
  ] },
  { label: 'Practice', items: [
    ['Subscription', '/subscription', FileText], ['Practitioners', '/settings/practitioners', Users], ['Availability', '/settings/availability', Clock3], ['Settings', '/settings/clinic', Settings2],
  ] },
];

function hasPermission(user, permission) {
  if (!permission) return true;
  const permissions = user?.permissions || [];
  const impliedPermission = { 'patients.view': 'patients.manage', 'appointments.view': 'appointments.manage', 'messages.view': 'messages.manage' }[permission];
  return permissions.includes('*') || permissions.includes(permission) || (impliedPermission && permissions.includes(impliedPermission));
}
function navPermissions(href) {
  const required = {
    '/appointments': ['appointments.view', 'appointments.manage'],
    '/patients': ['patients.view', 'patients.manage'],
    '/calls': ['calls.view'],
    '/agents': ['agents.manage'],
    '/messages': ['messages.view', 'messages.manage'],
    '/settings/practitioners': ['appointments.manage'],
    '/settings/availability': ['appointments.manage'],
    '/settings/clinic': ['settings.manage'],
  }[href] || [];
  return required;
}

function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const refresh = useCallback(async () => {
    try { setUser(unwrap((await api.get('/user')).data)); }
    catch { setUser(null); }
    finally { setReady(true); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  const value = useMemo(() => ({ user, setUser, ready, refresh }), [user, ready, refresh]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function Protected({ children }) {
  const { t } = useLocale();
  const { user, ready } = useAuth();
  const location = useLocation();
  const audience = location.pathname.startsWith('/patient') ? 'patient' : 'clinic';
  if (!ready) return <div className="screen-loader"><span className="spinner" />{t('Checking your secure session')}</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (audience === 'patient' && user.account_type !== 'patient') return <Navigate to="/" replace />;
  if (audience === 'clinic' && user.account_type === 'patient') return <Navigate to="/patient" replace />;
  return children;
}

function App() {
  return <LocaleProvider><AuthProvider><Routes>
    <Route path="/legal" element={<LegalPage />} />
    <Route path="/login" element={<AuthPage mode="login" />} />
    <Route path="/register" element={<AuthPage mode="register" />} />
    <Route path="/forgot-password" element={<AuthPage mode="forgot" />} />
    <Route path="/reset-password" element={<AuthPage mode="reset" />} />
    <Route path="/patient/*" element={<Protected><PatientPortal /></Protected>} />
    <Route path="/*" element={<Protected><AppShell /></Protected>} />
  </Routes></AuthProvider></LocaleProvider>;
}

function AppShell() {
  const [mobileNav, setMobileNav] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const { user, setUser } = useAuth();
  const { t } = useLocale();
  const navigate = useNavigate();
  const location = useLocation(); const searchRef = useRef(null);
  const visibleNavSections = navSections.map(section => ({ ...section, items: section.items.filter(([, href]) => navPermissions(href).length === 0 || navPermissions(href).some(permission => hasPermission(user, permission))) })).filter(section => section.items.length);
  useEffect(() => { api.get('/notifications', { params: { per_page: 100 } }).then(({ data }) => { const values = unwrap(data); const items = Array.isArray(values) ? values : values.data || []; setUnreadCount(items.filter(item => !item.read_at).length); }).catch(() => setUnreadCount(0)); }, []);
  useEffect(() => { const onShortcut = event => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); searchRef.current?.focus(); } }; window.addEventListener('keydown', onShortcut); return () => window.removeEventListener('keydown', onShortcut); }, []);
  const signOut = async () => { try { await api.post('/logout'); } finally { setUser(null); navigate('/login'); } };
  return <div className="app-frame">
    {mobileNav && <button aria-label={t('Close navigation')} className="mobile-scrim" onClick={() => setMobileNav(false)} />}
    <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
      <div className="brand"><div className="brand-mark"><Stethoscope size={18} /></div><span>Care<span className="brand-light">Desk</span></span><span className="brand-tag">{t('CLINIC')}</span></div>
      <div className="clinic-switch"><div className="clinic-avatar">{(user?.organisation?.name || 'C').slice(0, 1).toUpperCase()}</div><span><strong>{user?.organisation?.name || t('Clinic workspace')}</strong><small>{t('Organization workspace')}</small></span><ShieldCheck size={15} /></div>
      <div className="side-scroll">{visibleNavSections.map(section => <nav className="nav-section" key={section.label} aria-label={t(section.label)}>
        <p className="nav-label">{t(section.label)}</p>{section.items.map(([label, href, Icon]) => <NavItem key={href} label={label} href={href} Icon={Icon} count={label === 'Notifications' ? unreadCount : null} onSelect={() => setMobileNav(false)} />)}
      </nav>)}
        {hasPermission(user, 'agents.manage') && <div className="sidebar-bottom-card"><span className="live-dot" /><div><b>{t('Reception agent')}</b><small>{t('Simulator only')}</small></div><button aria-label={t('Manage configuration')} onClick={() => navigate('/agents')}><ChevronRight size={16} /></button></div>}
      </div>
      <div className="sidebar-user"><div className="user-avatar">{(user?.name || 'DR').split(' ').map(x => x[0]).slice(0, 2).join('')}</div><div className="user-meta"><strong>{user?.name || t('Clinic admin')}</strong><small>{user?.email || t('Administrator')}</small></div><button className="icon-button" aria-label={t('Sign out')} onClick={signOut}><LogOut size={16} /></button></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><button className="icon-button menu-trigger" aria-label={t('Open navigation')} onClick={() => setMobileNav(true)}><Menu size={20} /></button>
        <div className="breadcrumbs"><span>{t('Workspace')}</span><ChevronRight size={14} /><strong>{t(breadcrumbFor(location.pathname))}</strong></div>
        <div className="topbar-actions">{(hasPermission(user, 'patients.view') || hasPermission(user, 'patients.manage')) && <label className="search-box"><Search size={16} /><input ref={searchRef} placeholder={t('Search patients...')} aria-label={t('Search patients')} onKeyDown={e => { if (e.key === 'Enter') navigate(`/patients?search=${encodeURIComponent(e.currentTarget.value)}`); }} /><kbd>⌘ K</kbd></label>}<button className="icon-button notification-button" aria-label={t('View notifications')} onClick={() => navigate('/notifications')}><Bell size={18} />{unreadCount > 0 && <i />}</button><div className="topbar-divider" /><LanguagePicker /><button className="top-user-avatar" aria-label={t('My profile')} onClick={() => navigate('/profile')}>{(user?.name || 'DR').split(' ').map(x => x[0]).slice(0, 2).join('')}</button></div>
      </header>
      <div className="page-area"><Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/calls/:id" element={<CallDetails />} />
        <Route path="/calls" element={<ResourcePage resource="calls" title="Call history" subtitle="Review inbound and outbound calls handled by your clinic." />} />
        <Route path="/patients/new" element={<ResourceForm resource="patients" title="Add a patient" />} />
        <Route path="/patients/:id/edit" element={<ResourceForm resource="patients" title="Edit patient" />} />
        <Route path="/patients/:id" element={<ResourceDetail resource="patients" title="Patient details" />} />
        <Route path="/patients" element={<ResourcePage resource="patients" title="Patients" subtitle="A secure directory for the people your practice cares for." />} />
        <Route path="/appointments/new" element={<ResourceForm resource="appointments" title="Create appointment" />} />
        <Route path="/appointments/:id/edit" element={<ResourceForm resource="appointments" title="Edit appointment" />} />
        <Route path="/appointments/:id" element={<ResourceDetail resource="appointments" title="Appointment details" />} />
        <Route path="/appointments" element={<ResourcePage resource="appointments" title="Appointments" subtitle="Manage the clinic schedule and upcoming visits." createLabel="New appointment" />} />
        <Route path="/agents/new" element={<ResourceForm resource="agents" title="Create AI agent" />} />
        <Route path="/agents/:id/edit" element={<ResourceForm resource="agents" title="Configure AI agent" />} />
        <Route path="/agents/:id/configuration" element={<ResourceForm resource="agents" title="Agent configuration" />} />
        <Route path="/agents/:id" element={<ResourceDetail resource="agents" title="Agent configuration" />} />
        <Route path="/agents" element={<AgentsPage />} />
        <Route path="/agent-simulator" element={<SimulatorPage />} />
        <Route path="/knowledge-base/new" element={<ResourceForm resource="knowledge-base" title="Add knowledge" />} />
        <Route path="/knowledge-base/:id/edit" element={<ResourceForm resource="knowledge-base" title="Edit knowledge" />} />
        <Route path="/knowledge-base/:id" element={<ResourceDetail resource="knowledge-base" title="Knowledge details" />} />
        <Route path="/knowledge-base" element={<ResourcePage resource="knowledge-base" title="Knowledge base" subtitle="Manage approved clinic information used by your agent." createLabel="Add information" />} />
        <Route path="/messages/new" element={<ResourceForm resource="messages" title="Compose message draft" />} />
        <Route path="/messages/:id" element={<ResourceDetail resource="messages" title="Message details" />} />
        <Route path="/messages" element={<ResourcePage resource="messages" title="Messages" subtitle="Review patient conversations and prepare unsent drafts." createLabel="Compose draft" />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/plans" element={<PlansPage />} />
        <Route path="/subscription" element={<SubscriptionPage />} />
        <Route path="/invoices/:id" element={<ResourceDetail resource="invoices" title="Invoice details" />} />
        <Route path="/invoices" element={<ResourcePage resource="invoices" title="Invoices" subtitle="Payment history and downloadable clinic invoices." />} />
        <Route path="/settings/*" element={<SettingsPage />} />
        <Route path="/profile" element={<SettingsPage sectionOverride="profile" />} />
        <Route path="*" element={<Dashboard />} />
      </Routes></div>
    </main>
  </div>;
}

function NavItem({ label, href, Icon, onSelect, count }) {
  const { t } = useLocale();
  const path = window.location.pathname;
  const active = href === '/' ? path === '/' : href === '/settings/clinic' ? path.startsWith('/settings/') && !['/settings/practitioners', '/settings/availability'].includes(path) : path === href || path.startsWith(`${href}/`);
  return <a className={`nav-item ${active ? 'nav-active' : ''}`} href={href} onClick={onSelect}><Icon size={18} strokeWidth={active ? 2.1 : 1.8} /><span>{t(label)}</span>{count > 0 && <span className="nav-count">{count}</span>}</a>;
}

function LanguagePicker() {
  const { language, setLanguage, t } = useLocale();
  return <label className="language-picker"><span className="sr-only">{t('Language')}</span><select aria-label={t('Language')} value={language} onChange={event => setLanguage(event.target.value)}><option value="en">EN · English</option><option value="fr">FR · Français</option><option value="ar">AR · العربية</option></select></label>;
}

function Dashboard() {
  const { user } = useAuth();
  const { t } = useLocale();
  const [data, setData] = useState(null); const [error, setError] = useState(''); const [loading, setLoading] = useState(true);
  const load = useCallback(async () => { setLoading(true); setError(''); try { const [stats, calls, appointments] = await Promise.all([api.get('/dashboard/stats'), api.get('/dashboard/recent-calls'), api.get('/dashboard/upcoming-appointments')]); setData({ stats: unwrap(stats.data), calls: unwrap(calls.data), appointments: unwrap(appointments.data) }); } catch (e) { setError(apiMessage(e)); } finally { setLoading(false); } }, []);
  useEffect(() => { load(); }, [load]);
  const stats = data?.stats || {};
  return <>
    <div className="page-heading"><div><p className="eyebrow">{t('CLINIC OVERVIEW')}</p><h1>{t('Good morning')}, {user?.name?.split(' ')[0] || t('Doctor')}</h1><p className="page-subtitle">{t('Here’s what’s happening across your clinic today.')}</p></div><div className="heading-actions"><a className="button button-secondary" href="/calendar"><CalendarDays size={16} /> {t('View calendar')}</a><a className="button button-primary" href="/appointments/new"><Plus size={17} /> {t('New appointment')}</a></div></div>
    {error && <ErrorBanner message={error} onRetry={load} />}
    <section className="metric-grid" aria-label={t('Clinic statistics')}>
      <MetricCard label={t('Total calls')} value={fmt(stats.total_calls)} detail={changeText(stats.calls_change, t)} icon={Phone} tone="teal" busy={loading} />
      <MetricCard label={t('Incoming calls')} value={fmt(stats.incoming_calls)} detail={t('Across all clinic lines')} icon={ArrowDownLeft} tone="blue" busy={loading} />
      <MetricCard label={t('Missed calls')} value={fmt(stats.missed_calls)} detail={changeText(stats.missed_change, t)} icon={Phone} tone="amber" busy={loading} />
      <MetricCard label={t('Appointments today')} value={fmt(stats.appointments_today)} detail={`${fmt(stats.active_agents)} ${t('agents active')}`} icon={CalendarDays} tone="violet" busy={loading} />
    </section>
    <section className="overview-grid">
      <article className="panel chart-panel"><div className="panel-heading"><div><h2>{t('Call activity')}</h2><p>{t('Volume across the last 7 days')}</p></div><button className="select-button">{t('This week')} <ChevronDown size={14} /></button></div><div className="chart-legend"><span><i className="legend-dot legend-primary" />{t('Incoming')}</span><span><i className="legend-dot legend-muted" />{t('Outgoing')}</span></div>
        <div className="chart-area">{data?.stats?.call_activity?.length ? <Suspense fallback={<EmptyChart loading />}><CallActivityChart data={data.stats.call_activity} /></Suspense> : <EmptyChart loading={loading} />}</div>
      </article>
      <article className="panel agent-panel"><div className="panel-heading"><div><h2>{t('Reception agent')}</h2><p>{t('Configuration preview')}</p></div><button className="icon-button" aria-label={t('Agent options')} onClick={() => window.location.assign('/agents')}><MoreHorizontal size={19} /></button></div><div className="agent-status-card"><div className="agent-orb"><Mic2 size={21} /></div><div><strong>{stats.primary_agent?.name || t('Clinic receptionist')}</strong><span><i className="live-dot" />{stats.primary_agent?.status || t('Simulator only')}</span></div><span className="simulation-pill">{t('Preview')}</span></div><div className="agent-stats"><div><small>{t('Recorded calls today')}</small><b>{fmt(stats.agent_calls_today)}</b></div><div><small>{t('Voice provider')}</small><b>{t('Not connected')}</b></div></div><a className="text-link" href="/agents">{t('Manage configuration')} <ArrowUpRight size={15} /></a></article>
    </section>
    <section className="lower-grid"><article className="panel table-panel"><div className="panel-heading"><div><h2>{t('Recent calls')}</h2><p>{t('Latest activity on your clinic lines')}</p></div><a className="text-link" href="/calls">{t('View all')} <ArrowUpRight size={15} /></a></div><CallTable rows={data?.calls || []} loading={loading} /></article>
      <article className="panel appointment-panel"><div className="panel-heading"><div><h2>{t('Upcoming appointments')}</h2><p>{t('Your next scheduled visits')}</p></div><a className="icon-button" href="/appointments" aria-label={t('View appointments')}><ArrowUpRight size={17} /></a></div><AppointmentList rows={data?.appointments || []} loading={loading} /></article></section>
    <div className="safety-note"><ShieldCheck size={16} /><span>{t('Your patient data is protected with organization-level access controls.')}</span><a href="/settings/security">{t('Security settings')}</a></div>
  </>;
}

function MetricCard({ label, value, detail, icon: Icon, tone, busy }) { return <article className="metric-card"><div className="metric-top"><span>{label}</span><span className={`metric-icon metric-${tone}`}><Icon size={17} /></span></div><div className="metric-value">{busy ? <span className="skeleton-line" /> : value}</div><div className="metric-detail">{detail}</div></article>; }
function EmptyChart({ loading }) { const { t } = useLocale(); return <div className="empty-chart">{loading ? <span className="spinner" /> : <><span className="chart-placeholder-icon"><Activity size={20} /></span><span>{t('Call activity will appear here')}</span></>}</div>; }
function CallTable({ rows, loading }) { const { t } = useLocale(); if (loading) return <div className="table-loading"><span className="spinner" />{t('Loading call activity…')}</div>; if (!rows.length) return <EmptyState icon={Phone} title="No calls yet" text="Calls will appear here as your clinic receives them." />; return <div className="table-scroll"><table><thead><tr><th>{t('Caller')}</th><th>{t('Direction')}</th><th>{t('Time')}</th><th>{t('Duration')}</th><th>{t('Status')}</th><th /></tr></thead><tbody>{rows.slice(0, 5).map(call => <tr key={call.id}><td><div className="table-person"><span className="person-avatar">{initials(call.caller_name || call.patient?.name || t('Unknown caller'))}</span><span><b>{call.caller_name || call.patient?.name || t('Unknown caller')}</b><small>{call.phone || call.phone_number || t('No number')}</small></span></div></td><td><span className="direction-cell">{call.direction === 'outgoing' ? <ArrowUpRight size={14} /> : <ArrowDownLeft size={14} />}{t(titleCase(call.direction || 'incoming'))}</span></td><td>{dateTime(call.started_at || call.created_at)}</td><td>{duration(call.duration_seconds)}</td><td><StatusBadge value={call.status} /></td><td><a href={`/calls/${call.id}`} className="row-arrow" aria-label={t('View call details')}><ChevronRight size={16} /></a></td></tr>)}</tbody></table></div>; }
function AppointmentList({ rows, loading }) { const { t } = useLocale(); if (loading) return <div className="table-loading"><span className="spinner" />{t('Loading visits…')}</div>; if (!rows.length) return <EmptyState icon={CalendarDays} title="Nothing scheduled" text="Upcoming appointments will show here." />; return <div className="appointment-list">{rows.slice(0, 4).map(item => <div className="appointment-row" key={item.id}><div className="appointment-time"><b>{timeOnly(item.starts_at || item.scheduled_at)}</b><small>{dateShort(item.starts_at || item.scheduled_at)}</small></div><div className="appointment-marker" /><div className="appointment-info"><b>{item.patient?.name || item.patient_name || t('Patient visit')}</b><small>{item.practitioner?.name || item.practitioner_name || t('Practitioner')} · {item.consultation_type?.name || item.type || t('Consultation')}</small></div><StatusBadge value={item.status || 'scheduled'} /></div>)}</div>; }

const resourceConfig = {
  patients: { endpoint: '/patients', singular: 'patient', fields: [
    { name: 'first_name', label: 'First name', required: true }, { name: 'last_name', label: 'Last name', required: true }, { name: 'phone', label: 'Phone number', required: true }, { name: 'email', label: 'Email address', type: 'email' }, { name: 'date_of_birth', label: 'Date of birth', type: 'date' }, { name: 'preferred_language', label: 'Preferred language', type: 'select', options: ['English', 'French', 'Arabic'] },
  ] },
  appointments: { endpoint: '/rendez-vous', singular: 'appointment', fields: [
    { name: 'patient_id', label: 'Patient ID', required: true }, { name: 'practitioner_id', label: 'Practitioner ID', required: true }, { name: 'consultation_type_id', label: 'Consultation type ID' }, { name: 'starts_at', label: 'Date and time', type: 'datetime-local', required: true }, { name: 'duration_minutes', label: 'Duration (minutes)', type: 'number', required: true }, { name: 'status', label: 'Status', type: 'select', options: ['scheduled', 'confirmed', 'completed', 'cancelled'] }, { name: 'notes', label: 'Visit notes', type: 'textarea' },
  ] },
  agents: { endpoint: '/agents', singular: 'agent', fields: [
    { name: 'name', label: 'Agent name', required: true }, { name: 'language', label: 'Language', type: 'select', options: ['English', 'French', 'Arabic'] }, { name: 'voice', label: 'Voice', type: 'select', options: ['Alloy', 'Nova', 'Echo'] }, { name: 'welcome_message', label: 'Welcome message', type: 'textarea' }, { name: 'closing_message', label: 'Closing message', type: 'textarea' }, { name: 'tone', label: 'Communication tone', type: 'select', options: ['Professional', 'Warm', 'Concise'] }, { name: 'working_hours', label: 'Working hours (JSON)', type: 'textarea' }, { name: 'transfer_number', label: 'Human transfer number', type: 'tel' }, { name: 'status', label: 'Agent status', type: 'select', options: ['active', 'paused', 'draft'] },
  ] },
  'knowledge-base': { endpoint: '/knowledge-base', singular: 'knowledge item', fields: [ { name: 'title', label: 'Title', required: true }, { name: 'content', label: 'Approved information', type: 'textarea', required: true }, { name: 'category', label: 'Category' } ] },
  messages: { endpoint: '/messages', singular: 'message draft', fields: [
    { name: 'patient_id', label: 'Patient', required: true }, { name: 'channel', label: 'Planned channel', type: 'select', options: ['email', 'sms'], required: true }, { name: 'subject', label: 'Subject' }, { name: 'body', label: 'Message', type: 'textarea', required: true },
  ] }, invoices: { endpoint: '/invoices', singular: 'invoice', fields: [] },
};

function ResourcePage({ resource, title, subtitle, createLabel }) {
  const { user } = useAuth();
  const { t } = useLocale();
  const [searchParams] = useSearchParams(); const [rows, setRows] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [query, setQuery] = useState(() => searchParams.get('search') || ''); const [status, setStatus] = useState(''); const [direction, setDirection] = useState(''); const [page, setPage] = useState(1); const [total, setTotal] = useState(0);
  const cfg = resourceConfig[resource]; const endpoint = cfg?.endpoint || `/${resource}`; const navigate = useNavigate();
  const load = useCallback(async () => { setLoading(true); setError(''); try { const { data: payload } = await api.get(endpoint, { params: { search: query, status: status || undefined, direction: direction || undefined, page, per_page: 10 } }); const result = payload?.data ?? payload; const records = Array.isArray(result) ? result : result.data || []; setRows(records); setTotal(payload?.meta?.total || payload?.total || result?.meta?.total || records.length); } catch (e) { setError(apiMessage(e)); } finally { setLoading(false); } }, [endpoint, query, status, direction, page]);
  useEffect(() => { load(); }, [load]);
  const columns = resource === 'patients' ? [['name', 'Patient'], ['phone', 'Phone'], ['email', 'Email'], ['created_at', 'Added']] : resource === 'appointments' ? [['patient.name', 'Patient'], ['starts_at', 'Date & time'], ['practitioner.name', 'Practitioner'], ['status', 'Status']] : resource === 'calls' ? [['caller_name', 'Caller'], ['direction', 'Direction'], ['started_at', 'Date'], ['duration_seconds', 'Duration'], ['status', 'Status']] : resource === 'agents' ? [['name', 'Agent'], ['language', 'Language'], ['tone', 'Tone'], ['status', 'Status']] : resource === 'knowledge-base' ? [['title', 'Title'], ['category', 'Category'], ['is_approved', 'Approved'], ['updated_at', 'Updated']] : resource === 'invoices' ? [['number', 'Invoice'], ['issued_at', 'Date'], ['amount', 'Amount'], ['status', 'Status']] : resource === 'messages' ? [['subject', 'Conversation'], ['patient.name', 'Patient'], ['channel', 'Channel'], ['direction', 'Direction'], ['delivery_status', 'Status'], ['created_at', 'Created']] : [['title', 'Title'], ['category', 'Category'], ['updated_at', 'Updated']];
  const createPath = resource === 'appointments' ? '/appointments/new' : resource === 'agents' ? '/agents/new' : `/${resource}/new`;
  const managePermission = { patients: 'patients.manage', appointments: 'appointments.manage', agents: 'agents.manage', 'knowledge-base': 'agents.manage', messages: 'messages.manage' }[resource];
  const canCreate = Boolean(cfg?.fields?.length) && hasPermission(user, managePermission);
  return <><PageHeading title={title} subtitle={subtitle} action={canCreate ? <button className="button button-primary" onClick={() => navigate(createPath)}><Plus size={16} />{t(createLabel || `Add ${cfg?.singular || 'record'}`)}</button> : null} />
    {error && <ErrorBanner message={error} onRetry={load} />}
    <section className="panel data-panel"><div className="data-toolbar"><label className="field-search"><Search size={16} /><input value={query} onChange={e => { setQuery(e.target.value); setPage(1); }} placeholder={t(`Search ${title.toLowerCase()}...`)} /></label>{['appointments', 'calls'].includes(resource) && <select aria-label={t('Filter by status')} className="filter-select" value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}><option value="">{t('All statuses')}</option>{['scheduled', 'confirmed', 'completed', 'missed', 'cancelled', 'in_progress'].map(value => <option key={value} value={value}>{t(titleCase(value))}</option>)}</select>}{resource === 'calls' && <select aria-label={t('Filter by direction')} className="filter-select" value={direction} onChange={e => { setDirection(e.target.value); setPage(1); }}><option value="">{t('All directions')}</option><option value="incoming">{t('Incoming')}</option><option value="outgoing">{t('Outgoing')}</option></select>}<button className="button button-secondary" onClick={load}><Activity size={15} />{t('Refresh')}</button><span className="result-count">{total} {t('records')}</span></div>
       {loading ? <div className="table-loading"><span className="spinner" />{t('Loading…')} {t(title)}</div> : rows.length === 0 ? <EmptyState icon={iconFor(resource)} title={t(`No ${title.toLowerCase()} found`)} text={query ? 'Try another search term.' : 'Records will appear here when they are added to your clinic.'} action={!query && canCreate ? <button className="button button-secondary" onClick={() => navigate(createPath)}><Plus size={15} />{t(createLabel || `Add ${cfg?.singular || 'record'}`)}</button> : null} /> : <div className="table-scroll"><table><thead><tr>{columns.map(([, label]) => <th key={label}>{t(label)}</th>)}<th /></tr></thead><tbody>{rows.map(row => <tr key={row.id} className="clickable-row">{columns.map(([key]) => <td key={key}>{renderCell(getNested(row, key), key, row, t)}</td>)}<td><a href={`/${resource}/${row.id}`} className="row-arrow" aria-label={t('View record details')}><ChevronRight size={16} /></a></td></tr>)}</tbody></table></div>}
      <div className="pagination"><span>{t('Showing')} {rows.length ? (page - 1) * 10 + 1 : 0}–{(page - 1) * 10 + rows.length} {t('of')} {total}</span><div><button className="icon-button" aria-label={t('Previous page')} disabled={page <= 1} onClick={() => setPage(p => Math.max(1, p - 1))}><ChevronLeft size={17} /></button><button className="icon-button" aria-label={t('Next page')} disabled={rows.length < 10} onClick={() => setPage(p => p + 1)}><ChevronRight size={17} /></button></div></div>
    </section></>;
}

function ResourceForm({ resource, title }) {
  const cfg = resourceConfig[resource]; const { id } = useParams(); const navigate = useNavigate(); const { user } = useAuth(); const { language, t } = useLocale(); const [initial, setInitial] = useState({}); const [choices, setChoices] = useState({}); const [availableSlots, setAvailableSlots] = useState([]); const [availabilityLoading, setAvailabilityLoading] = useState(false); const [loadError, setLoadError] = useState(''); const [savingError, setSavingError] = useState(''); const [saving, setSaving] = useState(false); const editing = Boolean(id);
  const { register, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm();
  const selectedPractitioner = watch('practitioner_id'); const selectedStart = watch('starts_at'); const selectedDuration = watch('duration_minutes') || 30;
  useEffect(() => {
    if (resource === 'messages') {
      api.get('/patients', { params: { per_page: 100 } }).then(({ data }) => { const rows = data?.data ?? data; setChoices({ patient_id: (Array.isArray(rows) ? rows : rows.data || []).map(patient => ({ id: patient.id, name: patient.name })) }); }).catch(e => setLoadError(apiMessage(e)));
      return;
    }
    if (resource !== 'appointments') return;
    Promise.all([api.get('/patients', { params: { per_page: 100 } }), api.get('/practitioners'), api.get('/consultation-types')]).then(([patients, practitioners, types]) => { const p = patients.data?.data ?? patients.data; setChoices({ patient_id: (Array.isArray(p) ? p : p.data || []).map(x => ({ id: x.id, name: x.name })), practitioner_id: unwrap(practitioners.data), consultation_type_id: unwrap(types.data) }); }).catch(e => setLoadError(apiMessage(e)));
  }, [resource]);
  useEffect(() => { if (!editing) return; api.get(`${cfg.endpoint}/${id}`).then(({ data }) => { const value = unwrap(data); if (value.starts_at) value.starts_at = formatDateTimeInput(value.starts_at, user?.organisation?.timezone); if (value.working_hours) value.working_hours = JSON.stringify(value.working_hours, null, 2); setInitial(value); reset(value); }).catch(e => setLoadError(apiMessage(e))); }, [editing, cfg.endpoint, id, reset, user?.organisation?.timezone]);
  useEffect(() => { if (resource !== 'appointments' || !selectedPractitioner || !selectedStart || !selectedStart.slice(0, 10)) { setAvailableSlots([]); return; } let active = true; setAvailabilityLoading(true); api.get('/availability', { params: { practitioner_id: selectedPractitioner, date: selectedStart.slice(0, 10), duration_minutes: selectedDuration } }).then(({ data }) => { if (active) setAvailableSlots(unwrap(data) || []); }).catch(e => { if (active) setLoadError(apiMessage(e)); }).finally(() => { if (active) setAvailabilityLoading(false); }); return () => { active = false; }; }, [resource, selectedPractitioner, selectedStart?.slice(0, 10), selectedDuration]);
  async function submit(values) { setSaving(true); setSavingError(''); try { const response = editing ? await api.put(`${cfg.endpoint}/${id}`, values) : await api.post(cfg.endpoint, values); const record = unwrap(response.data); navigate(`/${resource}/${record.id || id}`); } catch (e) { setSavingError(apiMessage(e)); } finally { setSaving(false); } }
  const managePermission = { patients: 'patients.manage', appointments: 'appointments.manage', agents: 'agents.manage', 'knowledge-base': 'agents.manage', messages: 'messages.manage' }[resource];
  if (!hasPermission(user, managePermission)) return <><PageHeading title={title} subtitle="Your account does not have permission to make this change." /><section className="panel"><EmptyState icon={ShieldCheck} title="Access restricted" text="Ask a clinic administrator to update your role permissions." /></section></>;
  return <><PageHeading title={title} subtitle={resource === 'messages' ? 'Save an email or SMS draft for a patient. Drafts are stored here and are not sent.' : editing ? 'Update the details below. Patient information should be limited to what the clinic needs.' : 'Enter the details below. Patient information should be limited to what the clinic needs.'} /><div className="form-layout"><form className="panel form-panel" onSubmit={handleSubmit(submit)}>{loadError && <ErrorBanner message={loadError} />} {savingError && <ErrorBanner message={savingError} />}
    <div className="form-grid">{cfg.fields.map(field => <div className={`form-field ${field.type === 'textarea' ? 'field-wide' : ''}`} key={field.name}><label htmlFor={field.name}>{t(field.label)}{field.required && <span className="required-mark"> *</span>}</label>{field.type === 'textarea' ? <textarea id={field.name} rows={4} {...register(field.name, { required: field.required ? t('This field is required.') : false })} /> : field.type === 'select' || choices[field.name] ? <select id={field.name} {...register(field.name, { required: field.required ? t('This field is required.') : false })}><option value="">{t('Select')} {t(field.label)}</option>{(choices[field.name] || field.options.map(option => ({ id: option.toLowerCase(), name: option }))).map(option => <option key={option.id} value={option.id}>{t(option.name)}</option>)}</select> : <input id={field.name} type={field.type || 'text'} {...register(field.name, { required: field.required ? t('This field is required.') : false })} />}{field.name === 'starts_at' && resource === 'appointments' && selectedPractitioner && selectedStart && <div className="slot-picker"><small>{t(availabilityLoading ? 'Checking available times…' : availableSlots.length ? 'Available times' : 'No available times for this date')}</small><div>{availableSlots.map(slot => <button type="button" className="slot-button" key={slot.starts_at} onClick={() => setValue('starts_at', formatDateTimeInput(slot.starts_at, user?.organisation?.timezone), { shouldValidate: true })}>{new Date(slot.starts_at).toLocaleTimeString(localeFor(language), { hour: 'numeric', minute: '2-digit', timeZone: user?.organisation?.timezone || 'UTC' })}</button>)}</div></div>}{errors[field.name] && <small className="field-error">{t(errors[field.name].message)}</small>}</div>)}</div>
    <div className="form-actions"><button type="button" className="button button-secondary" onClick={() => navigate(-1)}>{t('Cancel')}</button><button className="button button-primary" disabled={saving}>{saving ? t('Saving…') : <><Check size={16} />{resource === 'messages' ? t('Save draft') : `${t('Save')} ${t(cfg.singular)}`}</>}</button></div></form><aside className="panel form-aside"><span className="aside-icon"><ShieldCheck size={18} /></span><h3>{t(resource === 'messages' ? 'Not sent' : 'Privacy by design')}</h3><p>{t(resource === 'messages' ? 'Saving creates a draft only. Email and SMS delivery are not connected.' : 'Only collect the minimum information needed to coordinate care and clinic operations.')}</p></aside></div></>;
}

function ResourceDetail({ resource, title }) {
  const { user } = useAuth(); const { t } = useLocale(); const { id } = useParams(); const navigate = useNavigate(); const cfg = resourceConfig[resource]; const [item, setItem] = useState(null); const [error, setError] = useState(''); const [loading, setLoading] = useState(true); const [deleting, setDeleting] = useState(false);
  const load = useCallback(async () => { setLoading(true); setError(''); try { setItem(unwrap((await api.get(`${cfg.endpoint}/${id}`)).data)); } catch (e) { setError(apiMessage(e)); } finally { setLoading(false); } }, [cfg.endpoint, id]);
  useEffect(() => { load(); }, [load]);
  const actionLabel = { patients: 'Archive patient', appointments: 'Cancel appointment', agents: 'Pause agent', 'knowledge-base': 'Delete information', messages: 'Delete unsent draft' }[resource];
  const managePermission = { patients: 'patients.manage', appointments: 'appointments.manage', agents: 'agents.manage', 'knowledge-base': 'agents.manage', messages: 'messages.manage' }[resource];
  const canManage = hasPermission(user, managePermission);
  async function remove() { if (!window.confirm(`${t(actionLabel || 'Delete record')}?`)) return; setDeleting(true); try { await api.delete(`${cfg.endpoint}/${id}`); navigate(`/${resource}`); } catch (e) { setError(apiMessage(e)); } finally { setDeleting(false); } }
  const recordName = item?.name || item?.title || item?.number || cfg.singular;
  return <><PageHeading title={title} subtitle={item ? `${recordName} · ${t('record')} ${id}` : 'View record information'} action={item && canManage && cfg.fields?.length && resource !== 'messages' ? <button className="button button-primary" onClick={() => navigate(`/${resource}/${id}/edit`)}>{t('Edit details')}</button> : null} />
    {error && <ErrorBanner message={error} onRetry={load} />}
    {loading ? <div className="panel detail-loading"><span className="spinner" />{t('Loading record…')}</div> : item && <div className="detail-grid"><section className="panel detail-panel"><div className="detail-title"><span className="detail-avatar">{initials(recordName)}</span><div><h2>{recordName}</h2><StatusBadge value={item.delivery_status || item.status || 'active'} /></div></div>
      <div className="detail-fields">{Object.entries(item).filter(([key, value]) => !['id', 'organisation_id', 'created_at', 'updated_at', 'deleted_at', 'appointments', 'body', 'delivery_status'].includes(key) && ['string', 'number', 'boolean'].includes(typeof value)).map(([key, value]) => <div className="detail-field" key={key}><small>{titleCase(key.replaceAll('_', ' '))}</small><b>{key.includes('date') || key.endsWith('_at') ? dateTime(value) : String(value)}</b></div>)}</div>
      {resource === 'messages' && <div className="message-body-view"><h3>{t('Message content')}</h3><p>{item.body}</p><small>{t('Saved as a draft. No email or SMS was sent.')}</small></div>}
      {resource === 'patients' && <div className="patient-history"><div className="panel-heading"><div><h2>{t('Appointment history')}</h2><p>{item.appointments_count || 0} {t('visits on file')}</p></div></div>{item.appointments?.length ? item.appointments.map(visit => <a className="history-row" href={`/appointments/${visit.id}`} key={visit.id}><span><b>{dateTime(visit.starts_at)}</b><small>{visit.practitioner || t('Clinic visit')} · {visit.type || t('Appointment')}</small></span><StatusBadge value={visit.status} /><ChevronRight size={15} /></a>) : <p className="history-empty">{t('No appointments have been recorded for this patient.')}</p>}</div>}
    </section><aside className="panel detail-actions"><h3>{t('Record actions')}</h3><p>{t('Changes are scoped to your organization.')}</p><button className="button button-secondary full-width" onClick={() => navigate(-1)}>{t('Back to')} {t(resource.replace('-', ' '))}</button>{actionLabel && canManage && (resource !== 'messages' || item.delivery_status === 'draft') && <button className="button button-danger full-width" onClick={remove} disabled={deleting}>{deleting ? t('Saving…') : t(actionLabel)}</button>}</aside></div>}</>;
}

function AgentsPage() { const navigate = useNavigate(); const { t } = useLocale(); return <><ResourcePage resource="agents" title="AI agents" subtitle="Configure clinic reception agents and their approved workflows." createLabel={t('Create agent')} /><div className="agent-shortcuts"><button className="text-link" onClick={() => navigate('/knowledge-base')}>{t('Manage knowledge base')} <ArrowUpRight size={15} /></button><button className="text-link" onClick={() => navigate('/agent-simulator')}><Sparkles size={15} />{t('Open conversation simulator')}</button></div></>; }

function CalendarPage() {
  const { language, t } = useLocale();
  const [view, setView] = useState('week'); const [date, setDate] = useState(new Date()); const [appointments, setAppointments] = useState([]); const [error, setError] = useState(''); const [loading, setLoading] = useState(true); const navigate = useNavigate();
  const load = useCallback(async () => {
    setLoading(true);
    try {
      let start = new Date(date); let end = new Date(date);
      if (view === 'week') { start.setDate(start.getDate() - start.getDay()); end = new Date(start); end.setDate(start.getDate() + 6); }
      if (view === 'month') { start = new Date(date.getFullYear(), date.getMonth(), 1); start.setDate(start.getDate() - start.getDay()); end = new Date(date.getFullYear(), date.getMonth() + 1, 0); end.setDate(end.getDate() + 6 - end.getDay()); }
      const { data } = await api.get('/rendez-vous', { params: { from: dayKey(start), to: dayKey(end), per_page: 100 } });
      const result = unwrap(data); setAppointments(Array.isArray(result) ? result : result.data || []); setError('');
    } catch (e) { setError(apiMessage(e)); } finally { setLoading(false); }
  }, [date, view]);
  useEffect(() => { load(); }, [load]);
  const startOfWeek = new Date(date); startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());
  const days = view === 'day' ? [new Date(date)] : view === 'month' ? (() => { const first = new Date(date.getFullYear(), date.getMonth(), 1); first.setDate(first.getDate() - first.getDay()); return Array.from({ length: 42 }, (_, i) => { const d = new Date(first); d.setDate(first.getDate() + i); return d; }); })() : Array.from({ length: 7 }, (_, i) => { const d = new Date(startOfWeek); d.setDate(d.getDate() + i); return d; });
  const shift = amount => { const d = new Date(date); if (view === 'month') d.setMonth(d.getMonth() + amount); else d.setDate(d.getDate() + amount * (view === 'day' ? 1 : 7)); setDate(d); };
  const shortWeekdays = Array.from({ length: 7 }, (_, index) => new Intl.DateTimeFormat(localeFor(language), { weekday: 'short' }).format(new Date(2023, 0, index + 1)));
  return <><PageHeading title="Calendar" subtitle="Your practice schedule at a glance." action={<button className="button button-primary" onClick={() => navigate('/appointments/new')}><Plus size={16} />{t('New appointment')}</button>} />{error && <ErrorBanner message={error} onRetry={load} />}<section className="panel calendar-panel"><div className="calendar-toolbar"><div className="calendar-nav"><button className="icon-button" aria-label={t('Previous period')} onClick={() => shift(-1)}><ChevronLeft size={18} /></button><button className="icon-button" aria-label={t('Next period')} onClick={() => shift(1)}><ChevronRight size={18} /></button><b>{date.toLocaleDateString(localeFor(language), { month: 'long', year: 'numeric' })}</b></div><div className="view-toggle">{['day', 'week', 'month'].map(item => <button key={item} className={view === item ? 'toggle-active' : ''} onClick={() => setView(item)}>{t(titleCase(item))}</button>)}</div></div>
    {view === 'month' ? <div className="month-grid"><div className="month-weekdays">{shortWeekdays.map(day => <span key={day}>{day}</span>)}</div><div className="month-days">{days.map(d => <div className={`month-day ${d.getMonth() === date.getMonth() ? '' : 'month-day-muted'} ${isToday(d) ? 'month-day-today' : ''}`} key={dayKey(d)}><b>{d.getDate()}</b>{appointments.filter(a => dayKey(new Date(a.starts_at || a.scheduled_at)) === dayKey(d)).slice(0, 3).map(a => <button key={a.id} onClick={() => navigate(`/appointments/${a.id}`)}>{timeOnly(a.starts_at || a.scheduled_at)} · {a.patient?.name || t('Appointment')}</button>)}</div>)}</div></div> : <div className={`calendar-grid calendar-${view}`}><div className="calendar-head"><span>{Intl.DateTimeFormat(localeFor(language)).resolvedOptions().timeZone}</span>{days.map(d => <div key={dayKey(d)} className={isToday(d) ? 'today-cell' : ''}><small>{d.toLocaleDateString(localeFor(language), { weekday: 'short' })}</small><b>{d.getDate()}</b></div>)}</div>{Array.from({ length: 9 }, (_, i) => i + 8).map(hour => <div className="calendar-hour" key={hour}><span>{hour % 12 || 12}:00 {hour < 12 ? t('AM') : t('PM')}</span>{days.map(d => { const matches = appointments.filter(a => { const value = new Date(a.starts_at || a.scheduled_at); return dayKey(value) === dayKey(d) && value.getHours() === hour; }); return <div key={dayKey(d) + hour} className="calendar-slot">{matches.map(a => <button className="calendar-event" key={a.id} onClick={() => navigate(`/appointments/${a.id}`)}><b>{timeOnly(a.starts_at || a.scheduled_at)} · {a.patient?.name || t('Appointment')}</b><small>{a.practitioner?.name || a.consultation_type?.name || t('Clinic visit')}</small></button>)}</div>; })}</div>)}</div>}
    {!loading && appointments.length === 0 && <div className="calendar-empty">{t('No appointments in this period.')} <button className="text-link" onClick={() => navigate('/appointments/new')}>{t('Schedule one')}</button></div>}{loading && <div className="calendar-loading"><span className="spinner" /></div>}</section></>;
}


function CallDetails() {
  const { id } = useParams(); const { t } = useLocale();
  const [call, setCall] = useState(null); const [error, setError] = useState('');
  useEffect(() => { api.get(`/appels/${id}`).then(({ data }) => setCall(unwrap(data))).catch(e => setError(apiMessage(e))); }, [id]);
  return <><PageHeading title="Call details" subtitle="Review caller context, transcript, and outcome." action={<button className="button button-secondary" onClick={() => window.history.back()}><ChevronLeft size={16} />{t('Back to calls')}</button>} />
    {error && <ErrorBanner message={error} />}{!call ? <div className="panel detail-loading"><span className="spinner" />{t('Loading call…')}</div> : <div className="call-detail-grid"><section className="panel"><div className="call-detail-head"><span className="detail-avatar"><Phone size={18} /></span><div><h2>{call.caller_name || call.patient?.name || call.phone_number || t('Caller')}</h2><p>{call.phone_number} · {dateTime(call.started_at || call.created_at)}</p></div><StatusBadge value={call.status} /></div>
      <div className="detail-fields"><div className="detail-field"><small>{t('Direction')}</small><b>{t(titleCase(call.direction))}</b></div><div className="detail-field"><small>{t('Duration')}</small><b>{duration(call.duration_seconds)}</b></div><div className="detail-field"><small>{t('AI agent')}</small><b>{call.agent?.name || '—'}</b></div></div>
      {call.recording?.url && <div className="recording-box"><Headphones size={18} /><div><b>{t('Call recording')}</b><small>{t('Secure audio recording')}</small></div><audio controls src={call.recording.url}>{t('Audio playback unavailable.')}</audio></div>}</section>
      <section className="panel transcript-panel"><h2>{t('AI summary')}</h2><p>{call.summary || t('No summary has been added to this call.')}</p><div className="transcript-title"><h2>{t('Transcript')}</h2><span>{call.transcription?.language || '—'}</span></div>{call.transcription?.content ? <div className="transcript-content">{call.transcription.content}</div> : <EmptyState icon={MessageSquare} title="No transcript available" text="A transcript will be shown when one is stored for this call." />}</section></div>}</>;
}

function SimulatorPage() {
  const { language, t } = useLocale();
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [knowledge, setKnowledge] = useState([]);
  const [clinic, setClinic] = useState({});
  const [knowledgeLoading, setKnowledgeLoading] = useState(false);

  useEffect(() => {
    let active = true;
    const jobs = [];
    if (hasPermission(user, 'agents.manage')) {
      setKnowledgeLoading(true);
      jobs.push(api.get('/knowledge-base').then(({ data }) => {
        const value = unwrap(data);
        if (active) setKnowledge(Array.isArray(value) ? value : value?.data || []);
      }).catch(() => {}));
    }
    if (hasPermission(user, 'settings.manage')) {
      jobs.push(api.get('/settings/clinic').then(({ data }) => { if (active) setClinic(unwrap(data) || {}); }).catch(() => {}));
    }
    Promise.all(jobs).finally(() => { if (active) setKnowledgeLoading(false); });
    return () => { active = false; };
  }, [user?.id]);

  function send(value = draft) {
    const question = value.trim();
    if (!question) return;
    const response = getReceptionReply(question, {
      language,
      clinicName: clinic.name || user?.organisation?.name || '',
      address: clinic.address || '',
      phone: clinic.phone || '',
      knowledge,
    });
    const patientLanguage = /[\u0600-\u06ff]/.test(question) ? 'ar' : language;
    setMessages(current => [...current,
      { role: 'patient', text: question, language: patientLanguage },
      { role: 'assistant', text: response.text, language: response.language, source: response.source },
    ]);
    setDraft('');
  }

  const examples = simulatorExamples[language] || simulatorExamples.fr;
  const suggestionLabels = { hours: 'Ask about opening hours', booking: 'Ask about booking', address: 'Ask for the address', phone: 'Ask for the phone number', insurance: 'Ask about insurance', payment: 'Ask about payment', prescription: 'Ask about prescriptions', cancel: 'Ask about cancelling', reschedule: 'Ask about changing an appointment', preparation: 'Ask what to bring', newPatient: 'Ask about a first visit', late: 'Ask about arriving late', waitTime: 'Ask about waiting time', results: 'Ask about results', parking: 'Ask about parking', telehealth: 'Ask about telehealth', human: 'Ask for a human' };
  return <>
    <PageHeading title="Agent simulator" subtitle="Preview a scripted clinic conversation. This does not contact patients or a voice provider." action={<span className="simulation-pill"><span />{t('Simulation only')}</span>} />
    <div className="simulator-layout">
      <section className="panel simulator-panel">
        <div className="simulator-header"><div className="agent-orb"><Mic2 size={19} /></div><div><b>{t('Clinic receptionist')}</b><small>{t('Text conversation preview')}</small></div><button className="button button-secondary" onClick={() => setMessages([])}>{t('Reset')}</button></div>
        <div className="chat-window" aria-live="polite">
          {messages.length === 0 ? <div className="sim-welcome"><span className="sim-sparkle"><Sparkles size={19} /></span><b>{t('Start a sample conversation')}</b><p>{t('The answers use approved clinic information when available. This preview does not place calls or make bookings.')}</p><div className="simulator-suggestions">{examples.map(([question, key]) => <button className="suggestion-chip" key={key} onClick={() => send(question)}>{t(suggestionLabels[key])}</button>)}</div></div> : messages.map((message, index) => <div className={`chat-bubble chat-${message.role}`} key={`${index}-${message.role}`} dir={message.language === 'ar' ? 'rtl' : 'ltr'}><small>{message.role === 'patient' ? t('Patient') : t('Receptionist preview')}</small><p>{message.text}</p>{message.source === 'knowledge-base' && <small>{t('Approved clinic information')}</small>}</div>)}
        </div>
        {knowledgeLoading && <p className="simulator-source-note">{t('Loading approved information…')}</p>}
        <form className="sim-input" onSubmit={event => { event.preventDefault(); send(); }}><input value={draft} onChange={event => setDraft(event.target.value)} placeholder={t('Type a sample patient message…')} aria-label={t('Type a sample patient message…')} /><button className="button button-primary" disabled={!draft.trim()}><MessageSquare size={15} />{t('Send')}</button></form>
      </section>
      <aside className="panel safety-card"><span className="safety-icon"><ShieldCheck size={19} /></span><h3>{t('Safety boundaries')}</h3><p>{t('The assistant answers common administrative questions. It never diagnoses, prescribes, books visits, or contacts patients in this preview.')}</p><a href="/knowledge-base" className="text-link">{t('Review knowledge base')} <ArrowUpRight size={14} /></a></aside>
    </div>
  </>;
}

function NotificationsPage() { const { t } = useLocale(); const [items, setItems] = useState([]); const [error, setError] = useState(''); const load = useCallback(async () => { try { const result = unwrap((await api.get('/notifications')).data); setItems(Array.isArray(result) ? result : result.data || []); } catch (e) { setError(apiMessage(e)); } }, []); useEffect(() => { load(); }, [load]); async function markRead(item) { try { await api.put(`/notifications/${item.id}`, { read_at: new Date().toISOString() }); setItems(old => old.map(x => x.id === item.id ? { ...x, read_at: new Date().toISOString() } : x)); } catch (e) { setError(apiMessage(e)); } } return <><PageHeading title="Notifications" subtitle="Stay up to date with changes across your practice." action={<button className="button button-secondary" onClick={load}>{t('Refresh')}</button>} />{error && <ErrorBanner message={error} onRetry={load} />}<section className="panel notifications-panel">{items.length ? items.map(item => <article className={`notification-row ${!item.read_at ? 'notification-unread' : ''}`} key={item.id}><span className="notification-icon"><Bell size={17} /></span><div><b>{item.title || item.type || t('Clinic update')}</b><p>{item.body || item.message}</p><small>{dateTime(item.created_at)}</small></div>{!item.read_at && <button className="text-link" onClick={() => markRead(item)}>{t('Mark read')}</button>}</article>) : <EmptyState icon={Bell} title="You’re all caught up" text="New clinic updates will appear here." />}</section></>; }

function PlansPage() { const { t } = useLocale(); const [plans, setPlans] = useState([]); const [error, setError] = useState(''); useEffect(() => { api.get('/subscription/plans').then(({ data }) => { const result = unwrap(data); setPlans(Array.isArray(result) ? result : result.data || []); }).catch(e => setError(apiMessage(e))); }, []); return <><PageHeading title="Subscription plans" subtitle="Compare clinic plans and included features." /><ErrorBanner message={error} />{plans.length ? <div className="plans-grid">{plans.map(plan => <article className="panel plan-card" key={plan.id}><h2>{plan.name}</h2><p>{plan.description}</p><b className="plan-price">{plan.price} <small>/ {t(plan.interval || 'month')}</small></b><ul>{(plan.features || []).map(feature => <li key={feature}><Check size={15} />{feature}</li>)}</ul><p className="plan-provider-note">{t('Plan changes will be available after a billing provider is connected.')}</p></article>)}</div> : <section className="panel"><EmptyState icon={FileText} title="No plans available" text="Subscription plan information will be provided by your organization." /></section>}</>; }
function SubscriptionPage() { const { t } = useLocale(); const [subscription, setSubscription] = useState(null); const [error, setError] = useState(''); useEffect(() => { api.get('/subscription').then(({ data }) => setSubscription(unwrap(data))).catch(e => setError(apiMessage(e))); }, []); return <><PageHeading title="Current subscription" subtitle="Manage your clinic’s billing and plan details." action={<a className="button button-secondary" href="/invoices">{t('View invoices')}</a>} />{error && <ErrorBanner message={error} />}{subscription ? <section className="panel subscription-card"><span className="status-pill status-ready">{t(titleCase(subscription.status))}</span><h2>{subscription.plan?.name || subscription.plan_name}</h2><p>{subscription.seats || '—'} {t('team seats')} · {t('renews')} {dateShort(subscription.renews_at)}</p><a href="/plans" className="text-link">{t('Compare plans')} <ArrowUpRight size={14} /></a></section> : !error && <section className="panel"><EmptyState icon={FileText} title="Subscription not found" text="Your billing details are not available for this workspace." /></section>}</>; }

function SettingsPage({ sectionOverride }) {
  const { user } = useAuth();
  const { language, setLanguage, t } = useLocale();
  const section = sectionOverride || window.location.pathname.split('/')[2] || 'clinic';
  const labels = { clinic: 'Clinic profile', practitioners: 'Practitioners', availability: 'Availability', users: 'Users management', roles: 'Roles & permissions', general: 'General settings', language: 'Language settings', security: 'Security settings', profile: 'My profile' };
  const heading = labels[section] || 'Settings'; const [form, setForm] = useState({}); const [error, setError] = useState(''); const [success, setSuccess] = useState(''); const [saving, setSaving] = useState(false);
  useEffect(() => { if (['users', 'roles', 'practitioners', 'availability', 'language'].includes(section)) return; api.get(section === 'profile' ? '/profile' : `/settings/${section}`).then(({ data }) => setForm(unwrap(data) || {})).catch(e => setError(apiMessage(e))); }, [section]);
  const fields = section === 'clinic' ? [['name', 'Clinic name'], ['phone', 'Phone'], ['email', 'Contact email'], ['address', 'Address']] : section === 'profile' ? [['name', 'Full name'], ['email', 'Email address'], ['phone', 'Phone']] : section === 'general' ? [['date_format', 'Date format'], ['timezone', 'Time zone'], ['appointment_buffer', 'Appointment buffer (minutes)']] : [];
  const visibleSettings = Object.entries(labels).filter(([key]) => key === 'profile' || (['practitioners', 'availability'].includes(key) ? hasPermission(user, 'appointments.manage') : hasPermission(user, 'settings.manage')));
  const tabs = <div className="settings-tabs">{visibleSettings.map(([key, val]) => <a key={key} className={section === key ? 'settings-tab-active' : ''} href={key === 'profile' ? '/profile' : `/settings/${key}`}>{t(val)}</a>)}</div>;
  async function save(e) { e.preventDefault(); setSaving(true); setError(''); setSuccess(''); try { await api.put(section === 'profile' ? '/profile' : `/settings/${section}`, form); setSuccess('Settings saved successfully.'); } catch (err) { setError(apiMessage(err)); } finally { setSaving(false); } }
  if (['users', 'roles'].includes(section)) return <><PageHeading title={heading} subtitle="Manage organization access and workspace permissions." action={tabs} />{error && <ErrorBanner message={error} />}<section className="panel settings-management"><UsersManagement section={section} /></section></>;
  if (section === 'language') return <><PageHeading title={heading} subtitle="Choose your interface language. This preference is saved on this device." action={tabs} /><section className="panel language-settings"><div className="language-settings-intro"><span className="aside-icon"><Activity size={18} /></span><div><h2>{t('Language')}</h2><p>{t('Choose your interface language. This preference is saved on this device.')}</p></div></div><div className="language-choice-grid">{[['fr', 'Français', 'FR', 'Bonjour, votre espace de travail est prêt.'], ['ar', 'العربية', 'AR', 'مرحباً، مساحة العمل جاهزة.']].map(([code, name, short, preview]) => <button type="button" key={code} className={`language-choice ${language === code ? 'language-choice-active' : ''}`} aria-pressed={language === code} onClick={() => setLanguage(code)}><span>{short}</span><strong>{name}</strong><small dir={code === 'ar' ? 'rtl' : 'ltr'}>{preview}</small></button>)}</div><p className="language-saved-note"><Check size={15} />{t('Language changes are saved automatically on this device.')}</p></section></>;
  if (section === 'practitioners') return <><PageHeading title={heading} subtitle="Manage the clinicians who can be booked at your practice." action={tabs} /><PractitionerManager /></>;
  if (section === 'availability') return <><PageHeading title={heading} subtitle="Set recurring weekly hours. Bookings are checked against this schedule." action={tabs} /><AvailabilityManager /></>;
  return <><PageHeading title={heading} subtitle="Manage your clinic workspace and preferences." action={tabs} />{error && <ErrorBanner message={error} />}{success && <div className="success-banner"><Check size={16} />{t(success)}</div>}<div className="form-layout"><form className="panel form-panel settings-form" onSubmit={save}><h2>{t(heading)}</h2><p>{t('Changes apply to your organization workspace.')}</p>{section === 'security' ? <SecurityOverview data={form} /> : fields.map(([key, label]) => <div className="form-field" key={key}><label htmlFor={key}>{t(label)}</label><input id={key} value={form[key] || ''} onChange={e => setForm({ ...form, [key]: e.target.value })} /></div>)}{section !== 'security' && <div className="form-actions"><button className="button button-primary" disabled={saving}>{saving ? t('Saving…') : <><Check size={16} />{t('Save changes')}</>}</button></div>}</form><aside className="panel form-aside"><span className="aside-icon"><ShieldCheck size={18} /></span><h3>{t('Workspace security')}</h3><p>{t('Access to this workspace is scoped to your organization.')}</p>{hasPermission(user, 'settings.manage') && <a className="text-link" href="/settings/security">{t('Review security')} <ChevronRight size={15} /></a>}</aside></div>{section === 'security' && <PasswordChangeForm />}</>;
}

function SecurityOverview({ data }) { const { t } = useLocale(); return <div className="security-overview">{[['Authentication', data.authentication], ['Session lifetime', data.session_lifetime_minutes ? `${data.session_lifetime_minutes} ${t('minutes')}` : '—'], ['Password minimum', data.password_minimum_length ? `${data.password_minimum_length} ${t('characters')}` : '—'], ['Organization scoping', data.organisation_scoping ? t('Enabled') : t('Not enabled')], ['Two-factor authentication', data.two_factor_status ? t(titleCase(data.two_factor_status)) : '—']].map(([label, value]) => <div key={label}><small>{t(label)}</small><b>{value || t('Loading…')}</b></div>)}</div>; }

function PasswordChangeForm() {
  const { t } = useLocale();
  const [form, setForm] = useState({ current_password: '', password: '', password_confirmation: '' }); const [error, setError] = useState(''); const [success, setSuccess] = useState(''); const [saving, setSaving] = useState(false);
  async function submit(event) { event.preventDefault(); setError(''); setSuccess(''); setSaving(true); try { await api.put('/profile/password', form); setForm({ current_password: '', password: '', password_confirmation: '' }); setSuccess('Your password has been updated.'); } catch (err) { setError(apiMessage(err)); } finally { setSaving(false); } }
  return <form className="panel form-panel settings-form security-password-form" onSubmit={submit}><h2>{t('Change password')}</h2><p>{t('Use your current password to set a new password with at least 12 characters.')}</p>{error && <ErrorBanner message={error} />}{success && <div className="success-banner"><Check size={15} />{t(success)}</div>}<div className="form-grid">{[['current_password', 'Current password', 'current-password'], ['password', 'New password', 'new-password'], ['password_confirmation', 'Confirm new password', 'new-password']].map(([key, label, autocomplete]) => <div className="form-field" key={key}><label htmlFor={key}>{t(label)}</label><input id={key} type="password" autoComplete={autocomplete} minLength={key === 'current_password' ? undefined : 12} required value={form[key]} onChange={event => setForm({ ...form, [key]: event.target.value })} /></div>)}</div><div className="form-actions"><button className="button button-primary" disabled={saving}>{saving ? t('Updating…') : t('Update password')}</button></div></form>;
}

function PractitionerManager() {
  const { t } = useLocale();
  const [rows, setRows] = useState([]); const [form, setForm] = useState({ name: '', email: '', phone: '', specialty: '' }); const [error, setError] = useState(''); const [saving, setSaving] = useState(false);
  const load = useCallback(async () => { try { setRows(unwrap((await api.get('/practitioners')).data) || []); setError(''); } catch (e) { setError(apiMessage(e)); } }, []);
  useEffect(() => { load(); }, [load]);
  async function create(e) { e.preventDefault(); setSaving(true); setError(''); try { await api.post('/practitioners', form); setForm({ name: '', email: '', phone: '', specialty: '' }); await load(); } catch (e) { setError(apiMessage(e)); } finally { setSaving(false); } }
  async function archive(id) { if (!window.confirm(t('Archive this practitioner? Existing appointments will remain in the schedule.'))) return; try { await api.delete(`/practitioners/${id}`); await load(); } catch (e) { setError(apiMessage(e)); } }
  return <><section className="panel practitioner-panel">{error && <ErrorBanner message={error} onRetry={load} />}<div className="practitioner-list">{rows.map(row => <article key={row.id}><span className="person-avatar">{initials(row.name)}</span><div><b>{row.name}</b><small>{row.specialty || t('Practitioner')} · {row.availability_configured ? t('Schedule configured') : t('Schedule not set')}</small></div><button className="button button-secondary" onClick={() => window.location.assign('/settings/availability')}>{t('Set hours')}</button><button className="icon-button" aria-label={`${t('Archive')} ${row.name}`} onClick={() => archive(row.id)}><X size={16} /></button></article>)}{!rows.length && !error && <EmptyState icon={Users} title="No practitioners yet" text="Add a practitioner to configure appointment availability." />}</div></section><form className="panel practitioner-form" onSubmit={create}><h2>{t('Add practitioner')}</h2><div className="form-grid"><div className="form-field"><label htmlFor="practitioner-name">{t('Name')}</label><input id="practitioner-name" required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></div><div className="form-field"><label htmlFor="practitioner-specialty">{t('Specialty')}</label><input id="practitioner-specialty" value={form.specialty} onChange={e => setForm({ ...form, specialty: e.target.value })} /></div><div className="form-field"><label htmlFor="practitioner-email">{t('Email')}</label><input id="practitioner-email" type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></div><div className="form-field"><label htmlFor="practitioner-phone">{t('Phone')}</label><input id="practitioner-phone" type="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></div></div><div className="form-actions"><button className="button button-primary" disabled={saving}>{saving ? t('Saving…') : <><Plus size={15} />{t('Add practitioner')}</>}</button></div></form></>;
}

const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
function AvailabilityManager() {
  const { t } = useLocale();
  const [practitioners, setPractitioners] = useState([]); const [practitionerId, setPractitionerId] = useState(''); const [slots, setSlots] = useState(weekdays.map((_, weekday) => ({ weekday, enabled: false, starts_at: '09:00', ends_at: '17:00' })));
  const [loading, setLoading] = useState(true); const [saving, setSaving] = useState(false); const [error, setError] = useState(''); const [success, setSuccess] = useState('');
  useEffect(() => { api.get('/practitioners').then(({ data }) => { const list = unwrap(data) || []; setPractitioners(list); if (list[0]) setPractitionerId(String(list[0].id)); }).catch(e => setError(apiMessage(e))).finally(() => setLoading(false)); }, []);
  useEffect(() => { if (!practitionerId) return; let active = true; setLoading(true); api.get('/availability/schedule', { params: { practitioner_id: practitionerId } }).then(({ data }) => { if (!active) return; const schedule = unwrap(data); const byDay = new Map((schedule?.slots || []).map(slot => [Number(slot.weekday), slot])); setSlots(weekdays.map((_, weekday) => { const slot = byDay.get(weekday); return { weekday, enabled: Boolean(slot), starts_at: slot?.starts_at?.slice(0, 5) || '09:00', ends_at: slot?.ends_at?.slice(0, 5) || '17:00' }; })); setError(''); }).catch(e => { if (active) setError(apiMessage(e)); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [practitionerId]);
  function changeSlot(weekday, key, value) { setSlots(old => old.map(slot => slot.weekday === weekday ? { ...slot, [key]: value } : slot)); }
  async function save(e) { e.preventDefault(); setSaving(true); setError(''); setSuccess(''); try { await api.put('/availability', { practitioner_id: Number(practitionerId), slots: slots.filter(slot => slot.enabled).map(({ weekday, starts_at, ends_at }) => ({ weekday, starts_at, ends_at })) }); setSuccess('Weekly availability saved.'); } catch (e) { setError(apiMessage(e)); } finally { setSaving(false); } }
  if (!loading && practitioners.length === 0) return <section className="panel"><EmptyState icon={Users} title="Add a practitioner first" text="Availability belongs to a practitioner. Create one before setting clinic hours." action={<a className="button button-primary" href="/settings/practitioners">{t('Manage practitioners')}</a>} /></section>;
  return <form className="panel availability-panel" onSubmit={save}>{error && <ErrorBanner message={error} />}<div className="form-field availability-practitioner"><label htmlFor="availability-practitioner">{t('Practitioner')}</label><select id="availability-practitioner" value={practitionerId} onChange={e => setPractitionerId(e.target.value)}>{practitioners.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div><div className="availability-week">{slots.map(slot => <div key={slot.weekday} className="availability-row"><label><input type="checkbox" checked={slot.enabled} onChange={e => changeSlot(slot.weekday, 'enabled', e.target.checked)} />{t(weekdays[slot.weekday])}</label><input type="time" aria-label={`${t(weekdays[slot.weekday])} ${t('start time')}`} disabled={!slot.enabled} value={slot.starts_at} onChange={e => changeSlot(slot.weekday, 'starts_at', e.target.value)} /><span>{t('to')}</span><input type="time" aria-label={`${t(weekdays[slot.weekday])} ${t('end time')}`} disabled={!slot.enabled} value={slot.ends_at} onChange={e => changeSlot(slot.weekday, 'ends_at', e.target.value)} /></div>)}</div><div className="availability-footer"><small>{t('Times use the clinic time zone. Appointment creation checks these hours and existing bookings.')}</small><button className="button button-primary" disabled={saving || loading || !practitionerId}>{saving ? t('Saving…') : <><Check size={15} />{t('Save weekly hours')}</>}</button></div>{success && <div className="success-banner"><Check size={15} />{t(success)}</div>}</form>;
}

function UsersManagement({ section }) {
  const { user: currentUser } = useAuth();
  const { t } = useLocale();
  const [rows, setRows] = useState([]); const [roles, setRoles] = useState([]); const [error, setError] = useState(''); const [success, setSuccess] = useState(''); const [saving, setSaving] = useState(false);
  const [userForm, setUserForm] = useState({ name: '', email: '', password: '', role_id: '' }); const [roleForm, setRoleForm] = useState({ name: '', permissions: [] }); const [editingRoleId, setEditingRoleId] = useState(null);
  const permissionOptions = ['patients.view', 'patients.manage', 'appointments.view', 'appointments.manage', 'calls.view', 'agents.manage', 'messages.view', 'messages.manage', 'settings.manage'];
  const permissionLabels = { 'patients.view': 'View patients', 'patients.manage': 'Manage patients', 'appointments.view': 'View appointments', 'appointments.manage': 'Manage appointments', 'calls.view': 'View calls', 'agents.manage': 'Manage agents', 'messages.view': 'View messages', 'messages.manage': 'Manage messages', 'settings.manage': 'Manage settings' };
  const load = useCallback(async () => { setError(''); try { const { data } = await api.get(section === 'users' ? '/users' : '/roles'); const value = unwrap(data); setRows(Array.isArray(value) ? value : value.data || []); if (section === 'users') { const roleData = unwrap((await api.get('/roles')).data); setRoles(Array.isArray(roleData) ? roleData : roleData.data || []); } } catch (e) { setError(apiMessage(e)); } }, [section]);
  useEffect(() => { load(); }, [load]);
  async function create(event) { event.preventDefault(); setSaving(true); setError(''); setSuccess(''); const editing = Boolean(editingRoleId); try { if (section === 'users') { await api.post('/users', userForm); setUserForm({ name: '', email: '', password: '', role_id: '' }); } else { if (editing) await api.put(`/roles/${editingRoleId}`, roleForm); else await api.post('/roles', roleForm); setRoleForm({ name: '', permissions: [] }); setEditingRoleId(null); } setSuccess(section === 'users' ? 'Team account created.' : editing ? 'Role updated.' : 'Role created.'); await load(); } catch (err) { setError(apiMessage(err)); } finally { setSaving(false); } }
  async function updateUser(id, values) { setSaving(true); setError(''); setSuccess(''); try { await api.put(`/users/${id}`, values); setSuccess('Team access updated.'); await load(); } catch (err) { setError(apiMessage(err)); } finally { setSaving(false); } }
  function editRole(row) { setEditingRoleId(row.id); setRoleForm({ name: row.name, permissions: row.permissions || [] }); setError(''); setSuccess(''); }
  const togglePermission = permission => setRoleForm(old => ({ ...old, permissions: old.permissions.includes(permission) ? old.permissions.filter(value => value !== permission) : [...old.permissions, permission] }));
  const emptyMessage = section === 'users' ? 'No users are configured yet.' : 'No roles are configured yet.';
  return <div className="management-layout">{error && <ErrorBanner message={error} onRetry={load} />}<div className="settings-records">{rows.map(row => <div className="settings-record-row" key={row.id}><div><b>{row.name}</b><span>{section === 'users' ? `${row.email} · ${t(row.role || 'No role')} · ${t(row.is_active ? 'Active' : 'Inactive')}` : row.slug === 'owner' ? t('All permissions') : (row.permissions || []).map(permission => t(permissionLabels[permission] || permission)).join(' · ') || t('No permissions')}</span></div>{section === 'roles' && row.slug !== 'owner' && <button type="button" className="text-link" onClick={() => editRole(row)}>{t('Edit role')}</button>}{section === 'users' && String(row.id) !== String(currentUser?.id) && <div className="member-actions"><select aria-label={`${t('Role for')} ${row.name}`} value={row.role_id || ''} disabled={saving} onChange={event => updateUser(row.id, { role_id: event.target.value || null })}><option value="">{t('No role')}</option>{roles.map(role => <option value={role.id} key={role.id}>{role.name}</option>)}</select><button type="button" className="text-link" disabled={saving} onClick={() => updateUser(row.id, { is_active: !row.is_active })}>{t(row.is_active ? 'Deactivate' : 'Activate')}</button></div>}</div>)}{!rows.length && !error && <small>{t(emptyMessage)}</small>}</div>
    <form className="management-form" onSubmit={create}><h2>{t(section === 'users' ? 'Create team account' : editingRoleId ? 'Edit role' : 'Create role')}</h2><p>{t(section === 'users' ? 'Set credentials for a clinic team member. No invitation email is sent.' : 'Grant access only to the clinic tasks this role needs.')}</p>{section === 'users' ? <><div className="form-field"><label htmlFor="member-name">{t('Full name')}</label><input id="member-name" required value={userForm.name} onChange={event => setUserForm({ ...userForm, name: event.target.value })} /></div><div className="form-field"><label htmlFor="member-email">{t('Email')}</label><input id="member-email" type="email" required value={userForm.email} onChange={event => setUserForm({ ...userForm, email: event.target.value })} /></div><div className="form-field"><label htmlFor="member-password">{t('Temporary password (12+ characters)')}</label><input id="member-password" type="password" minLength="12" required value={userForm.password} onChange={event => setUserForm({ ...userForm, password: event.target.value })} /></div><div className="form-field"><label htmlFor="member-role">{t('Role')}</label><select id="member-role" value={userForm.role_id} onChange={event => setUserForm({ ...userForm, role_id: event.target.value })}><option value="">{t('Choose a role')}</option>{roles.map(role => <option value={role.id} key={role.id}>{role.name}</option>)}</select></div></> : <><div className="form-field"><label htmlFor="role-name">{t('Role name')}</label><input id="role-name" required value={roleForm.name} onChange={event => setRoleForm({ ...roleForm, name: event.target.value })} /></div><div className="permission-list">{permissionOptions.map(permission => <label key={permission}><input type="checkbox" checked={roleForm.permissions.includes(permission)} onChange={() => togglePermission(permission)} />{t(permissionLabels[permission])}</label>)}</div></>}{section === 'roles' && editingRoleId && <button type="button" className="button button-secondary" onClick={() => { setEditingRoleId(null); setRoleForm({ name: '', permissions: [] }); }}>{t('Cancel edit')}</button>}<button className="button button-primary" disabled={saving}>{saving ? t('Saving…') : section === 'users' ? t('Create account') : editingRoleId ? t('Save role') : t('Create role')}</button></form>{success && <div className="success-banner"><Check size={15} />{t(success)}</div>}</div>;
}
function AuthPage({ mode }) {
  const { user, ready, refresh } = useAuth();
  const { t } = useLocale();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [legalAccepted, setLegalAccepted] = useState(() => localStorage.getItem('care-desk-legal-accepted') === 'v1');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [accountType, setAccountType] = useState('clinic_admin');
  const [clinics, setClinics] = useState([]);
  const title = t(mode === 'register' ? accountType === 'patient' ? 'Create your patient account' : 'Create your clinic account' : { login: 'Welcome back', forgot: 'Reset your password', reset: 'Choose a new password' }[mode]);

  useEffect(() => {
    if (mode !== 'register') return;
    api.get('/clinics').then(({ data }) => setClinics(unwrap(data) || [])).catch(failure => setError(apiMessage(failure)));
  }, [mode]);

  useEffect(() => { if (ready && user && mode === 'login') navigate('/', { replace: true }); }, [ready, user, mode, navigate]);
  if (['login', 'register'].includes(mode) && !legalAccepted && !user) return <LegalPage onAccept={() => setLegalAccepted(true)} />;
  async function submit(event) {
    event.preventDefault(); setError('');
    if (mode === 'register' && !termsAccepted) { setError(t('Please accept the Terms of Use and Privacy Policy to create your account.')); return; }
    setBusy(true);
    const values = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      if (mode === 'login') { const response = await beginSession('/login', values); const signedIn = unwrap(response.data); await refresh(); navigate(signedIn?.account_type === 'patient' ? '/patient' : '/', { replace: true }); }
      else if (mode === 'register') { const response = await beginSession('/register', values); const signedIn = unwrap(response.data); await refresh(); navigate(signedIn?.account_type === 'patient' ? '/patient' : '/', { replace: true }); }
      else { await beginSession(mode === 'forgot' ? '/forgot-password' : '/reset-password', values); setSent(true); }
    } catch (failure) { setError(apiMessage(failure)); }
    finally { setBusy(false); }
  }
  const fields = mode === 'register'
    ? accountType === 'patient'
      ? [['first_name', 'First name', 'text'], ['last_name', 'Last name', 'text'], ['phone', 'Phone number', 'tel'], ['email', 'Email address', 'email'], ['password', 'Password', 'password'], ['password_confirmation', 'Confirm password', 'password']]
      : [['name', 'Clinic administrator name', 'text'], ['organisation_name', 'Clinic name', 'text'], ['email', 'Work email', 'email'], ['password', 'Password', 'password'], ['password_confirmation', 'Confirm password', 'password']]
    : mode === 'reset'
      ? [['email', 'Work email', 'email'], ['password', 'New password', 'password'], ['password_confirmation', 'Confirm password', 'password'], ['token', 'Reset token', 'text']]
      : [['email', 'Work email', 'email'], ...(mode === 'login' ? [['password', 'Password', 'password']] : [])];

  return <div className="auth-screen">
    <div className="auth-language-picker"><LanguagePicker /></div>
    <div className="auth-aside"><div className="brand auth-brand"><div className="brand-mark"><Stethoscope size={18} /></div><span>Care<span className="brand-light">Desk</span></span></div><div className="auth-message"><span className="auth-kicker"><span />{t('CLINIC OPERATIONS, SIMPLIFIED')}</span><h2>{t('A calmer day at your clinic starts here.')}</h2><p>{t('Appointments, calls, and patient coordination in one secure workspace.')}</p><div className="auth-visual"><div className="auth-circle circle-one"/><div className="auth-circle circle-two"/><div className="auth-mini-card"><span className="mini-icon"><CalendarDays size={16} /></span><div><b>{t('Clinic day, organized')}</b><small>{t('Everything in one place')}</small></div><Check size={17} className="mini-check" /></div></div><small className="auth-disclaimer">{t('AI reception tools support clinic operations. They do not provide medical advice.')}</small></div></div>
    <div className="auth-main"><div className="auth-form-wrap"><div className="auth-mobile-brand"><div className="brand-mark"><Stethoscope size={18} /></div><b>CareDesk</b></div><p className="eyebrow">{t(mode === 'register' && accountType === 'patient' ? 'PATIENT ACCOUNT' : 'SECURE CLINIC WORKSPACE')}</p><h1>{title}</h1><p className="auth-subtitle">{t(mode === 'login' ? 'Sign in to continue to your CareDesk account.' : mode === 'register' ? accountType === 'patient' ? 'Create a patient account to view your clinic visits.' : 'Set up a secure organization workspace.' : mode === 'forgot' ? 'We’ll email you a password reset link.' : 'Enter the reset details sent to your email.')}</p>
      {error && <ErrorBanner message={error} />}
      {sent ? <div className="success-banner"><Check size={17} />{t('If the address is registered, you’ll receive next steps shortly.')}</div> : <form onSubmit={submit} className="auth-form">
        {mode === 'register' && <><input type="hidden" name="account_type" value={accountType} /><div className="account-type-grid" role="group" aria-label={t('Choose account type')}>
          <button type="button" className={`account-type-card ${accountType === 'patient' ? 'account-type-selected' : ''}`} aria-pressed={accountType === 'patient'} onClick={() => setAccountType('patient')}><span className="account-type-icon"><Users size={18} /></span><span><b>{t('Patient')}</b><small>{t('Access your own clinic visits')}</small></span></button>
          <button type="button" className={`account-type-card ${accountType === 'clinic_admin' ? 'account-type-selected' : ''}`} aria-pressed={accountType === 'clinic_admin'} onClick={() => setAccountType('clinic_admin')}><span className="account-type-icon"><Stethoscope size={18} /></span><span><b>{t('Clinic Administrator')}</b><small>{t('Manage your clinic workspace')}</small></span></button>
        </div></>}
        {mode === 'register' && accountType === 'patient' && <div className="form-field"><label htmlFor="organisation_id">{t('Choose your clinic')}</label><select id="organisation_id" name="organisation_id" defaultValue="" required><option value="" disabled>{clinics.length ? t('Select a clinic') : t('No clinics available yet')}</option>{clinics.map(clinic => <option key={clinic.id} value={clinic.id}>{clinic.name}</option>)}</select></div>}
        {fields.map(([name, label, type]) => <div className="form-field" key={name}><label htmlFor={name}>{t(label)}</label><input id={name} name={name} type={type} minLength={name.includes('password') && mode !== 'login' ? 12 : undefined} defaultValue={name === 'email' ? searchParams.get('email') || undefined : name === 'token' ? searchParams.get('token') || undefined : undefined} autoComplete={name.includes('password') ? name.replace('_', '-') : name === 'email' ? 'email' : name === 'phone' ? 'tel' : 'name'} required /></div>)}
        {mode === 'register' && <div className="terms-consent-wrap"><label className="terms-consent"><input type="checkbox" checked={termsAccepted} required aria-label={t('I accept the Terms of Use and Privacy Policy')} onChange={event => setTermsAccepted(event.target.checked)} /><span>{t('I have read and accept:')} <a href="/legal#terms" target="_blank" rel="noreferrer">{t('Terms of Use')}</a> <span aria-hidden="true">·</span> <a href="/legal#privacy" target="_blank" rel="noreferrer">{t('Privacy Policy')}</a></span></label>{!termsAccepted && <small>{t('You must accept these terms before you can create your account.')}</small>}</div>}
        {mode === 'login' && <div className="auth-inline"><label className="remember-check"><input type="checkbox" name="remember" value="1" />{t('Remember me')}</label><a href="/forgot-password">{t('Forgot password?')}</a></div>}
        <button className="button button-primary auth-submit" disabled={busy || (mode === 'register' && (!termsAccepted || (accountType === 'patient' && !clinics.length)))}>{busy ? t('Please wait…') : t(mode === 'login' ? 'Sign in' : mode === 'register' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : 'Reset password')}<ChevronRight size={16} /></button>
      </form>}
      {mode === 'login' ? <p className="auth-footer">{t('New to CareDesk?')} <a href="/register">{t('Create your account')}</a></p> : mode === 'register' ? <p className="auth-footer">{t('Already have an account?')} <a href="/login">{t('Sign in')}</a></p> : <p className="auth-footer"><a href="/login">{t('Back to sign in')}</a></p>}
      <div className="auth-legal">{t('Protected clinic workspace')} <span>·</span> <a href="/legal#privacy" target="_blank" rel="noreferrer">{t('Privacy')}</a> <span>·</span> <a href="/legal#terms" target="_blank" rel="noreferrer">{t('Terms')}</a></div>
    </div></div>
  </div>;
}

function PatientPortal() {
  const { user, setUser } = useAuth();
  const { language, t } = useLocale();
  const [portal, setPortal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { setPortal(unwrap((await api.get('/patient/portal')).data)); }
    catch (failure) { setError(apiMessage(failure)); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const signOut = async () => { try { await api.post('/logout'); } finally { setUser(null); navigate('/login'); } };
  const formatDate = value => value ? new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—';
  return <main className="patient-portal">
    <header className="patient-portal-header"><a className="brand patient-portal-brand" href="/patient"><span className="brand-mark"><Stethoscope size={18} /></span><span>Care<span className="brand-light">Desk</span></span></a><div className="patient-portal-actions"><LanguagePicker /><button className="button button-secondary" onClick={signOut}><LogOut size={15} />{t('Sign out')}</button></div></header>
    <section className="patient-portal-content">
      <div className="patient-welcome"><div><p className="eyebrow">{t('PATIENT SPACE')}</p><h1>{t('Welcome')}, {portal?.patient?.name || user?.name}</h1><p>{portal?.patient?.clinic || user?.organisation?.name}</p></div><div className="patient-welcome-icon"><Stethoscope size={24} /></div></div>
      {error && <ErrorBanner message={error} onRetry={load} />}
      <section className="patient-appointments panel"><div className="panel-heading"><div><h2>{t('Your appointments')}</h2><p>{t('View the visits arranged with your clinic.')}</p></div><span className="appointment-count">{portal?.appointments?.length || 0}</span></div>
        {loading ? <div className="patient-portal-loading"><span className="spinner" />{t('Loading…')}</div> : portal?.appointments?.length ? <div className="patient-appointment-list">{portal.appointments.map(appointment => <article className="patient-appointment-row" key={appointment.id}><span className="patient-appointment-icon"><CalendarDays size={18} /></span><div className="patient-appointment-main"><b>{appointment.consultation_type || t('Clinic visit')}</b><span>{appointment.practitioner || t('Clinic practitioner')}</span></div><div className="patient-appointment-date"><b>{formatDate(appointment.starts_at)}</b><span>{t(appointment.status.charAt(0).toUpperCase() + appointment.status.slice(1))}</span></div></article>)}</div> : !error && <div className="patient-empty-state"><span className="patient-empty-icon"><CalendarDays size={21} /></span><b>{t('No appointments yet')}</b><p>{t('Appointments arranged by your clinic will appear here.')}</p></div>}
      </section>
      {portal?.patient && <section className="patient-contact-card"><div><b>{portal.patient.clinic}</b><span>{portal.patient.phone} · {portal.patient.email}</span></div><p>{t('For help with your visits, contact your clinic directly.')}</p></section>}
    </section>
  </main>;
}

const legalContent = {
  en: {
    title: 'Terms of Use and Privacy Policy',
    intro: 'Please review this information before continuing to your CareDesk workspace.',
    termsTitle: 'Terms of Use',
    privacyTitle: 'Privacy Policy',
    terms: [
      ['Using CareDesk', 'CareDesk helps your clinic manage team accounts, patient contact details, appointments, and call information available in the workspace. Use the service only with your organization’s authorization.'],
      ['Reception simulator limits', 'The simulator provides sample administrative answers. It does not diagnose conditions, recommend treatment, confirm bookings, or contact patients. In a medical emergency, contact local emergency services.'],
      ['Team responsibilities', 'Keep your sign-in details secure, assign roles according to job needs, and verify information before relying on it. Enter only patient information that is necessary and authorized by your organization.'],
      ['Appointments and messages', 'Actions in the workspace depend on your account permissions. In this preview, email and SMS drafts are not sent, and the simulator does not create appointments.'],
    ],
    privacy: [
      ['Information handled', 'The workspace may contain account and organization details, patient contact and appointment information, and call metadata, transcripts, or recordings added by the clinic. Message drafts are kept as drafts.'],
      ['How information is used', 'Information is used to manage access, display clinic records, coordinate appointments, and review available activity. Record access is limited by organization and account permissions.'],
      ['Simulator and external services', 'Questions typed into the sample simulator stay in the page and are not sent to an AI model or voice provider. No calling, email/SMS delivery, or payment service is connected in this preview.'],
      ['Access and requests', 'Your organization administrator manages accounts and permissions. Contact them to request access, correction, or deletion of data. Hosting and retention periods depend on your organization’s configuration.'],
    ],
    accept: 'I accept and continue',
    remembered: 'Your choice is saved on this device for this version of the terms.',
    navTerms: 'Terms',
    navPrivacy: 'Privacy',
  },
  fr: {
    title: 'Conditions d’utilisation et confidentialité',
    intro: 'Prenez connaissance de ces informations avant de continuer vers votre espace CareDesk.',
    termsTitle: 'Conditions d’utilisation',
    privacyTitle: 'Politique de confidentialité',
    terms: [
      ['Utilisation de CareDesk', 'CareDesk aide votre cabinet à gérer les comptes de son équipe, les coordonnées des patients, les rendez-vous et les informations d’appel disponibles dans l’espace. Utilisez le service uniquement avec l’autorisation de votre organisation.'],
      ['Limites du simulateur d’accueil', 'Le simulateur fournit des réponses administratives de démonstration. Il ne pose aucun diagnostic, ne recommande pas de traitement, ne confirme pas de réservation et ne contacte pas les patients. En cas d’urgence médicale, contactez les services d’urgence locaux.'],
      ['Responsabilités de l’équipe', 'Protégez vos identifiants, attribuez les rôles selon les besoins du poste et vérifiez les informations avant de vous y fier. Ne saisissez que les informations patient nécessaires et autorisées par votre organisation.'],
      ['Rendez-vous et communications', 'Les actions réalisées dans l’espace sont soumises aux permissions de votre compte. Dans cet aperçu, les brouillons d’e-mail et de SMS ne sont pas envoyés et le simulateur ne crée pas de rendez-vous.'],
    ],
    privacy: [
      ['Informations traitées', 'L’espace peut contenir les informations de compte et d’organisation, les coordonnées et rendez-vous des patients, ainsi que les métadonnées d’appel, transcriptions ou enregistrements ajoutés par le cabinet. Les brouillons de messages sont conservés comme brouillons.'],
      ['Utilisation des données', 'Ces informations servent à gérer les accès, afficher les dossiers du cabinet, coordonner les rendez-vous et consulter l’activité disponible. Les accès aux dossiers sont limités à l’organisation et aux permissions du compte.'],
      ['Simulateur et services externes', 'Les questions saisies dans le simulateur de démonstration restent dans la page et ne sont pas envoyées à un modèle d’IA ou à un fournisseur vocal. Aucun service d’appel, d’envoi d’e-mail/SMS ou de paiement n’est connecté dans cet aperçu.'],
      ['Accès et demandes', 'Votre administrateur d’organisation gère les comptes et les autorisations. Contactez-le pour demander l’accès, la correction ou la suppression de données. L’hébergement et les durées de conservation dépendent de la configuration de l’organisation.'],
    ],
    accept: 'J’accepte et continuer',
    remembered: 'Votre choix est mémorisé sur cet appareil pour cette version des conditions.',
    navTerms: 'Conditions',
    navPrivacy: 'Confidentialité',
  },
  ar: {
    title: 'شروط الاستخدام والخصوصية',
    intro: 'يرجى قراءة هذه المعلومات قبل المتابعة إلى مساحة CareDesk.',
    termsTitle: 'شروط الاستخدام',
    privacyTitle: 'سياسة الخصوصية',
    terms: [
      ['استخدام CareDesk', 'تساعد CareDesk العيادة على إدارة حسابات الفريق وبيانات التواصل مع المرضى والمواعيد ومعلومات المكالمات المتاحة في مساحة العمل. استخدم الخدمة بإذن من مؤسستك فقط.'],
      ['حدود محاكي الاستقبال', 'يقدم المحاكي إجابات إدارية تجريبية. لا يشخّص الحالات ولا يقترح علاجاً ولا يؤكد الحجز ولا يتواصل مع المرضى. في حالة طبية طارئة، اتصل بخدمات الطوارئ المحلية.'],
      ['مسؤولية الفريق', 'حافظ على سرية بيانات الدخول، وامنح الصلاحيات حسب الحاجة الوظيفية، وتحقق من المعلومات قبل الاعتماد عليها. أدخل فقط بيانات المرضى الضرورية والمصرح بها من مؤسستك.'],
      ['المواعيد والرسائل', 'تخضع الإجراءات داخل مساحة العمل لصلاحيات حسابك. في هذه المعاينة، لا تُرسل مسودات البريد والرسائل النصية ولا ينشئ المحاكي مواعيد.'],
    ],
    privacy: [
      ['المعلومات التي تتم معالجتها', 'قد تتضمن مساحة العمل بيانات الحساب والمؤسسة، ومعلومات التواصل مع المرضى ومواعيدهم، وبيانات المكالمات أو نصوصها أو تسجيلاتها التي تضيفها العيادة. تُحفظ مسودات الرسائل كمسودات فقط.'],
      ['كيفية استخدام البيانات', 'تُستخدم المعلومات لإدارة الوصول وعرض سجلات العيادة وتنسيق المواعيد ومراجعة النشاط المتاح. يقتصر الوصول إلى السجلات على المؤسسة وصلاحيات الحساب.'],
      ['المحاكي والخدمات الخارجية', 'تبقى الأسئلة التي تُكتب في محاكي التجربة داخل الصفحة ولا تُرسل إلى نموذج ذكاء اصطناعي أو مزود خدمة صوتية. لا توجد خدمة مكالمات أو إرسال بريد/رسائل نصية أو دفع مرتبطة بهذه المعاينة.'],
      ['الوصول والطلبات', 'يدير مسؤول المؤسسة الحسابات والصلاحيات. تواصل معه لطلب الوصول إلى البيانات أو تصحيحها أو حذفها. يعتمد مكان الاستضافة ومدة الاحتفاظ على إعدادات المؤسسة.'],
    ],
    accept: 'أوافق وأتابع',
    remembered: 'سيُحفظ اختيارك على هذا الجهاز لهذه النسخة من الشروط.',
    navTerms: 'الشروط',
    navPrivacy: 'الخصوصية',
  },
};

function LegalPage({ onAccept }) {
  const { language } = useLocale();
  const navigate = useNavigate();
  const content = legalContent[language] || legalContent.fr;
  function accept() {
    localStorage.setItem('care-desk-legal-accepted', 'v1');
    if (onAccept) onAccept();
    else navigate('/login', { replace: true });
  }
  return <main className="legal-screen" dir={language === 'ar' ? 'rtl' : 'ltr'}>
    <header className="legal-topbar"><a className="brand legal-brand" href="/login"><span className="brand-mark"><Stethoscope size={18} /></span><span>Care<span className="brand-light">Desk</span></span></a><LanguagePicker /></header>
    <section className="panel legal-document">
      <div className="legal-intro"><span className="legal-icon"><ShieldCheck size={21} /></span><div><p className="eyebrow">CareDesk</p><h1>{content.title}</h1><p>{content.intro}</p></div></div>
      <nav className="legal-nav" aria-label={language === 'ar' ? 'أقسام الصفحة' : 'Sections de la page'}><a href="#terms">{content.navTerms}</a><a href="#privacy">{content.navPrivacy}</a></nav>
      <article className="legal-section" id="terms"><div className="legal-section-heading"><span>01</span><h2>{content.termsTitle}</h2></div><div className="legal-copy-grid">{content.terms.map(([heading, body]) => <section key={heading}><h3>{heading}</h3><p>{body}</p></section>)}</div></article>
      <article className="legal-section" id="privacy"><div className="legal-section-heading"><span>02</span><h2>{content.privacyTitle}</h2></div><div className="legal-copy-grid">{content.privacy.map(([heading, body]) => <section key={heading}><h3>{heading}</h3><p>{body}</p></section>)}</div></article>
      <footer className="legal-accept"><p>{content.remembered}</p><button type="button" className="button button-primary" onClick={accept}><Check size={17} />{content.accept}</button></footer>
    </section>
  </main>;
}

function PageHeading({ title, subtitle, action }) { const { t } = useLocale(); return <div className="page-heading compact-heading"><div><p className="eyebrow">{t('CLINIC WORKSPACE')}</p><h1>{t(title)}</h1><p className="page-subtitle">{t(subtitle)}</p></div>{action && <div className="heading-actions">{action}</div>}</div>; }
function ErrorBanner({ message, onRetry }) { const { t } = useLocale(); return message ? <div className="error-banner"><span>{t(message)}</span>{onRetry && <button onClick={onRetry}>{t('Try again')}</button>}</div> : null; }
function EmptyState({ icon: Icon, title, text, action }) { const { t } = useLocale(); return <div className="empty-state"><span><Icon size={20} /></span><b>{t(title)}</b><p>{t(text)}</p>{action}</div>; }
function StatusBadge({ value }) { const { t } = useLocale(); const normalized = String(value || 'unknown').toLowerCase(); const kind = ['completed', 'active', 'confirmed', 'ready', 'read'].includes(normalized) ? 'success' : ['missed', 'cancelled', 'failed', 'paused', 'unread'].includes(normalized) ? 'danger' : ['scheduled', 'pending', 'draft', 'in_progress'].includes(normalized) ? 'pending' : 'neutral'; return <span className={`status-pill status-${kind}`}><i />{t(titleCase(normalized.replaceAll('_', ' ')))}</span>; }
function iconFor(resource) { return ({ patients: Users, appointments: CalendarDays, calls: Phone, messages: MessageSquare, invoices: FileText })[resource] || FileText; }
function getNested(object, path) { return path.split('.').reduce((value, key) => value?.[key], object); }
function renderCell(value, key, row, t = value => value) { if (key === 'name' && row.first_name) value = `${row.first_name} ${row.last_name || ''}`.trim(); if (key === 'duration_seconds') value = duration(value); if (key.includes('at') || key === 'issued_at' || key === 'created_at') value = dateTime(value); if (key === 'status' || key === 'delivery_status') return <StatusBadge value={value} />; if (key === 'is_approved') return t(value ? 'Approved' : 'Not approved'); if (key === 'amount') return value ? `${row.currency || 'USD'} ${value}` : '—'; return value || '—'; }
function fmt(value) { return Number(value || 0).toLocaleString(localeFor()); }
function changeText(value, t) { return value == null ? t('Updated as data arrives') : `${Number(value) > 0 ? '+' : ''}${value}% ${t('vs last week')}`; }
function initials(name) { return String(name || '').split(/\s+/).filter(Boolean).slice(0, 2).map(v => v[0]).join('').toUpperCase() || '—'; }
function titleCase(text) { return String(text || 'Unknown').replaceAll('_', ' ').replace(/\b\w/g, char => char.toUpperCase()); }
function localeFor(language = localStorage.getItem('care-desk-language') || 'fr') { return language === 'ar' ? 'ar-MA' : language === 'en' ? 'en-US' : 'fr-FR'; }
function dateTime(value) { if (!value) return '—'; const date = new Date(value); return Number.isNaN(date.getTime()) ? value : date.toLocaleString(localeFor(), { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); }
function dateShort(value) { if (!value) return '—'; const d = new Date(value); return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString(localeFor(), { month: 'short', day: 'numeric' }); }
function timeOnly(value) { if (!value) return '—'; const d = new Date(value); return Number.isNaN(d.getTime()) ? '—' : d.toLocaleTimeString(localeFor(), { hour: 'numeric', minute: '2-digit' }); }
function duration(seconds) { if (seconds == null) return '—'; const n = Number(seconds); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; }
function dayKey(value) { const d = value instanceof Date ? value : new Date(value); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function isToday(date) { return dayKey(date) === dayKey(new Date()); }
function formatDateTimeInput(value, timezone = 'UTC') { if (!value) return ''; const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(value)); const values = Object.fromEntries(parts.map(part => [part.type, part.value])); return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`; }
function breadcrumbFor(path) { const pieces = path.split('/').filter(Boolean); const last = pieces.at(-1) || 'Overview'; return titleCase(/^\d+$/.test(last) ? pieces.at(-2) || 'Overview' : last); }

export default App;
