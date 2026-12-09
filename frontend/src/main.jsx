import React, { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'

const API_BASE = 'https://demo2-8yu4.onrender.com'
const categories = ['All events', 'Arts & culture', 'Technology', 'Community', 'Wellness']
const artwork = [
  'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=1200&q=85',
]

async function api(path, options = {}) {
  let response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers },
    })
  } catch {
    throw new Error('Could not reach the event service. Check your connection and try again.')
  }
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(payload.error || `Request failed (${response.status})`)
  return payload
}

function Icon({ name, size = 18 }) {
  const paths = {
    spark: <><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z"/><path d="m19 14 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14Z"/></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5"/></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>,
    pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>,
    people: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM20 8v6m3-3h-6"/></>,
    ticket: <><path d="M2 9V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v3a3 3 0 0 0 0 6v3a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-3a3 3 0 0 0 0-6Z"/><path d="M13 5v2m0 4v2m0 4v2"/></>,
    close: <><path d="m18 6-12 12M6 6l12 12"/></>,
    refresh: <><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.6 9A7 7 0 0 1 17 6l3 6M4 12l3 6a7 7 0 0 0 11.4-3"/></>,
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

function statusLabel(status = '') {
  return status.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function EventCard({ event, index, onOpen, onRegister, busy, isRegistered }) {
  return <article className="event-card">
    <button className="card-art" style={{ backgroundImage: `linear-gradient(180deg, transparent 44%, rgba(25,25,22,.68)), url("${artwork[index % artwork.length]}")` }} onClick={() => onOpen(event)} aria-label={`View ${event.title}`}>
      <span className={`status-pill ${event.status === 'full' ? 'status-full' : ''}`}>{statusLabel(event.status || 'open')}</span>
      <span className="art-caption"><span className="art-kicker">CAMPUS PICK</span><strong>{event.title}</strong></span>
    </button>
    <div className="event-card-body">
      <div className="event-title-row"><h3>{event.title}</h3><span className="event-capacity"><Icon name="people" size={15}/>{event.capacity ?? '—'} spots</span></div>
      <p className="muted event-id">A good reason to get out there.</p>
      <div className="card-actions"><button className="text-button" onClick={() => onOpen(event)}>Event details <Icon name="arrow" size={15}/></button><button className="small-register" disabled={busy || isRegistered || event.status === 'full'} onClick={() => onRegister(event)}>{busy ? 'Joining…' : isRegistered ? 'Registered' : 'Join event'}</button></div>
    </div>
  </article>
}

function App() {
  const [events, setEvents] = useState([])
  const [registrations, setRegistrations] = useState([])
  const [userId, setUserId] = useState(() => localStorage.getItem('quadpulse-user-id') || '')
  const [userDraft, setUserDraft] = useState(() => localStorage.getItem('quadpulse-user-id') || '')
  const [tab, setTab] = useState('discover')
  const [filter, setFilter] = useState('All events')
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [busyEvent, setBusyEvent] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [selected, setSelected] = useState(null)
  const [attendees, setAttendees] = useState([])
  const [attendeesLoading, setAttendeesLoading] = useState(false)
  const [detailLoading, setDetailLoading] = useState(false)

  async function loadEvents() {
    setLoading(true)
    setError('')
    try {
      const data = await api('/api/events')
      setEvents(Array.isArray(data.events) ? data.events : [])
    } catch (err) { setError(err.message) }
    finally { setLoading(false) }
  }

  async function loadRegistrations(forUser = userId) {
    if (!forUser) { setRegistrations([]); return }
    try {
      const data = await api(`/api/me/registrations?user_id=${encodeURIComponent(forUser)}`)
      setRegistrations(Array.isArray(data.registrations) ? data.registrations : [])
    } catch (err) { setError(err.message) }
  }

  useEffect(() => { loadEvents() }, [])
  useEffect(() => { if (userId) loadRegistrations(userId); else setRegistrations([]) }, [userId])
  useEffect(() => {
    if (!notice) return undefined
    const timer = setTimeout(() => setNotice(''), 4200)
    return () => clearTimeout(timer)
  }, [notice])

  const filteredEvents = useMemo(() => events.filter((event) => {
    const matchesQuery = `${event.title || ''} ${event.status || ''}`.toLowerCase().includes(query.toLowerCase())
    const matchesFilter = filter === 'All events' || (filter === 'Technology' && /tech|hack|code|ai|robot/i.test(event.title)) || (filter === 'Arts & culture' && /art|music|film|theatre|culture|dance/i.test(event.title)) || (filter === 'Community' && /community|volunteer|campus|meet|club/i.test(event.title)) || (filter === 'Wellness' && /wellness|yoga|health|run|fitness/i.test(event.title))
    return matchesQuery && matchesFilter
  }), [events, filter, query])
  const registeredIds = useMemo(() => new Set(registrations.map((registration) => registration.event_id)), [registrations])
  const heroEvent = filteredEvents[0]
  const hostedEvents = useMemo(() => userId ? events.filter((event) => event.organizer_id === userId) : [], [events, userId])

  function saveUser() {
    const normalized = userDraft.trim()
    setUserId(normalized)
    if (normalized) localStorage.setItem('quadpulse-user-id', normalized)
    else localStorage.removeItem('quadpulse-user-id')
    setNotice(normalized ? 'Attendee ID saved on this device.' : 'Attendee ID cleared.')
  }

  async function openEvent(event) {
    setSelected(event)
    setAttendees([])
    setDetailLoading(true)
    setAttendeesLoading(true)
    setError('')
    const [detailResult, attendeesResult] = await Promise.allSettled([
      api(`/api/events/${encodeURIComponent(event.id)}`),
      api(`/api/events/${encodeURIComponent(event.id)}/registrations`),
    ])
    if (detailResult.status === 'fulfilled') setSelected(detailResult.value.event || event)
    else setError(detailResult.reason.message)
    if (attendeesResult.status === 'fulfilled') setAttendees(attendeesResult.value.registrations || [])
    else setError(attendeesResult.reason.message)
    setDetailLoading(false)
    setAttendeesLoading(false)
  }

  async function register(event) {
    if (!userId) {
      setNotice('Add your attendee ID in the top bar before registering.')
      document.getElementById('attendee-id')?.focus()
      return
    }
    setBusyEvent(event.id)
    setError('')
    try {
      await api('/api/registrations', { method: 'POST', body: JSON.stringify({ user_id: userId, event_id: event.id }) })
      setNotice(`You’re on the list for ${event.title}.`)
      await Promise.all([loadEvents(), loadRegistrations(userId)])
      if (selected?.id === event.id) openEvent(event)
    } catch (err) { setError(err.message) }
    finally { setBusyEvent('') }
  }

  const myEvents = registrations.map((registration) => events.find((event) => event.id === registration.event_id) || { id: registration.event_id, title: 'Campus event', status: 'registered' })

  return <div className="app-shell">
    <header className="topbar">
      <div className="topbar-inner">
        <button className="brand" onClick={() => setTab('discover')} aria-label="QuadPulse home"><span className="brand-mark"><Icon name="spark" size={20}/></span><span>QuadPulse<small>THE CAMPUS EVENT HUB</small></span></button>
        <nav className="main-nav" aria-label="Main navigation">
          <button className={tab === 'discover' ? 'nav-link active' : 'nav-link'} onClick={() => setTab('discover')}>Discover</button>
          <button className={tab === 'registrations' ? 'nav-link active' : 'nav-link'} onClick={() => setTab('registrations')}>My registrations <span className="nav-count">{registrations.length}</span></button>
          <button className={tab === 'organizer' ? 'nav-link active' : 'nav-link'} onClick={() => setTab('organizer')}>Organizer studio</button>
        </nav>
        <div className="user-control"><span className="user-icon">✳</span><label htmlFor="attendee-id">Attendee ID</label><input id="attendee-id" value={userDraft} onChange={(event) => setUserDraft(event.target.value)} placeholder="Paste your user UUID" /><button onClick={saveUser} className="save-id">Save</button></div>
      </div>
    </header>

    <main className="page-wrap">
      {tab === 'discover' ? <>
        <section className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line"/>YOUR CAMPUS, IN SESSION</div><h1>Find your <em>people.</em><br/>Find your next thing.</h1><p className="welcome-copy">Good plans happen here. Explore what’s on campus and save yourself a spot.</p></div><div className="welcome-stamp"><span>MAKE</span><strong>ROOM<br/>FOR<br/><i>MORE.</i></strong><span>THIS WEEK & EVERY WEEK</span><span className="stamp-spark">✳</span></div></section>
        {error && <div className="alert" role="alert"><span>{error}</span><button onClick={loadEvents} aria-label="Retry"><Icon name="refresh"/></button></div>}
        <section className="hero-event">
          <div className="hero-image" style={{ backgroundImage: `linear-gradient(90deg, rgba(31,25,23,.78), rgba(31,25,23,.08)), url("${artwork[0]}")` }}>
            <span className="hero-label"><Icon name="spark" size={15}/> THE QUADPULSE EDIT</span>
            {heroEvent ? <><span className="hero-copy"><span className="hero-kicker">A LITTLE SOMETHING TO LOOK FORWARD TO</span><strong>{heroEvent.title}</strong><span className="hero-meta"><Icon name="people" size={16}/> {heroEvent.capacity ?? 'Open'} spots &nbsp;·&nbsp; {statusLabel(heroEvent.status || 'open')}</span></span><span className="hero-buttons"><button className="button-cream" onClick={() => register(heroEvent)} disabled={busyEvent === heroEvent.id || registeredIds.has(heroEvent.id)}>{registeredIds.has(heroEvent.id) ? 'You’re registered' : 'Save my spot'} <Icon name="arrow" size={17}/></button><button className="button-ghost" onClick={() => openEvent(heroEvent)}>Explore event</button></span></> : <span className="hero-copy"><strong>{loading ? 'Finding what’s happening…' : 'Your next campus story starts here.'}</strong></span>}
            <div className="hero-index"><span>01</span><i/> FEATURED THIS WEEK</div>
          </div>
        </section>

        <section className="events-section">
          <div className="section-heading"><div><span className="eyebrow">A GOOD PLACE TO START</span><h2>Happening <em>around you</em></h2></div><span className="event-total">{events.length} EVENTS ON THE BOARD <i>✳</i></span></div>
          <div className="event-tools"><div className="filters" role="group" aria-label="Event categories">{categories.map((category) => <button key={category} className={filter === category ? 'filter-chip selected' : 'filter-chip'} onClick={() => setFilter(category)}>{category}</button>)}</div><label className="search-box"><Icon name="search" size={18}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find an event…" /></label></div>
          {loading ? <div className="loading-state"><span className="loader"/>Gathering the good stuff…</div> : filteredEvents.length ? <div className="event-grid">{filteredEvents.map((event, index) => <EventCard key={event.id} event={event} index={index} onOpen={openEvent} onRegister={register} busy={busyEvent === event.id} isRegistered={registeredIds.has(event.id)} />)}</div> : <div className="empty-state"><span>✳</span><h3>No events in this corner yet.</h3><p>Try a different filter or come back soon.</p></div>}
          <div className="section-foot"><span>MAKE THE MOST OF WHERE YOU ARE.</span><span>SCROLL LESS. SHOW UP MORE. <i>↗</i></span></div>
        </section>
      </> : tab === 'registrations' ? <section className="registrations-section">
        <div className="eyebrow"><span className="eyebrow-line"/>YOUR LITTLE BLACK BOOK</div><div className="section-heading registrations-heading"><div><h1>Your campus <em>passes.</em></h1><p className="welcome-copy">Every plan you’ve said yes to, all in one place.</p></div><span className="pass-count">{registrations.length.toString().padStart(2, '0')}<small>ON YOUR LIST</small></span></div>
        {error && <div className="alert" role="alert">{error}<button onClick={() => loadRegistrations()}><Icon name="refresh"/></button></div>}
        {!userId ? <div className="empty-state"><span><Icon name="ticket" size={27}/></span><h3>Your plans are waiting.</h3><p>Enter your existing user ID in the top bar to see your registrations.</p></div> : myEvents.length ? <div className="pass-list">{myEvents.map((event, index) => <article className="pass-card" key={`${event.id}-${index}`}><div className="pass-date"><span>PASS</span><Icon name="ticket" size={23}/></div><div className="pass-info"><span className="eyebrow">CAMPUS EVENT · {statusLabel(event.status || 'open')}</span><h3>{event.title}</h3><span className="muted">Registration ID · {registrations[index]?.id}</span></div><button className="text-button" onClick={() => { const match = events.find((item) => item.id === event.id); if (match) openEvent(match) }}>View event <Icon name="arrow" size={15}/></button></article>)}</div> : <div className="empty-state"><span><Icon name="ticket" size={27}/></span><h3>Nothing on your calendar just yet.</h3><p>Find an event that feels like you and save a spot.</p><button className="button-primary" onClick={() => setTab('discover')}>Explore events <Icon name="arrow" size={16}/></button></div>}
        <button className="back-discover" onClick={() => setTab('discover')}>← Back to discovering</button>
      </section> : <section className="registrations-section organizer-section">
        <div className="eyebrow"><span className="eyebrow-line"/>A LITTLE SPACE TO HOST</div><div className="section-heading registrations-heading"><div><h1>Your hosted <em>events.</em></h1><p className="welcome-copy">A quick look at the gatherings connected to your organizer ID.</p></div><span className="pass-count">{hostedEvents.length.toString().padStart(2, '0')}<small>ON THE BOARD</small></span></div>
        {!userId ? <div className="empty-state"><span><Icon name="people" size={27}/></span><h3>Bring your organizer ID.</h3><p>Save the ID for an event organizer in the top bar to find their events.</p></div> : hostedEvents.length ? <div className="event-grid">{hostedEvents.map((event, index) => <EventCard key={event.id} event={event} index={index} onOpen={openEvent} onRegister={register} busy={busyEvent === event.id} isRegistered={registeredIds.has(event.id)} />)}</div> : <div className="empty-state"><span><Icon name="spark" size={27}/></span><h3>No hosted events found for this ID.</h3><p>Check the ID or explore events happening around campus.</p><button className="button-primary" onClick={() => setTab('discover')}>Explore events <Icon name="arrow" size={16}/></button></div>}
        <button className="back-discover" onClick={() => setTab('discover')}>← Back to discovering</button>
      </section>}
      <footer className="footer"><span className="footer-brand"><Icon name="spark" size={16}/> QUADPULSE</span><span>A campus feels smaller when you show up.</span><span>MADE FOR THE IN-BETWEEN MOMENTS</span></footer>
    </main>

    {selected && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null) }}><section className="detail-modal" role="dialog" aria-modal="true" aria-labelledby="detail-title"><button className="modal-close" onClick={() => setSelected(null)} aria-label="Close"><Icon name="close"/></button><div className="detail-art" style={{ backgroundImage: `linear-gradient(0deg, rgba(31,25,23,.68), transparent 75%), url("${artwork[Math.abs(events.findIndex((event) => event.id === selected.id)) % artwork.length]}")` }}><span className="status-pill">{statusLabel(selected.status || 'open')}</span></div><div className="detail-content"><span className="eyebrow">A REASON TO GATHER</span><h2 id="detail-title">{selected.title}</h2><p className="detail-description">Make a little room in your week for something new. Bring a friend, meet someone new, and make this campus feel like yours.</p><div className="detail-meta"><span><Icon name="people"/> Capacity <strong>{selected.capacity ?? 'Not specified'}</strong></span><span><Icon name="calendar"/> Event ID <strong>{selected.id}</strong></span></div><div className="detail-cta"><button className="button-primary" disabled={busyEvent === selected.id || registeredIds.has(selected.id) || selected.status === 'full'} onClick={() => register(selected)}>{registeredIds.has(selected.id) ? 'You’re registered' : busyEvent === selected.id ? 'Joining…' : 'Save my spot'} <Icon name="arrow" size={16}/></button><span className="muted">No account needed. Your attendee ID is used to save your place.</span></div><div className="attendees"><div className="attendees-heading"><div><span className="eyebrow">GOOD COMPANY</span><h3>On the list <span>{attendees.length}</span></h3></div><Icon name="people" size={21}/></div>{attendeesLoading || detailLoading ? <p className="muted">Checking the guest list…</p> : attendees.length ? <div className="attendee-list">{attendees.slice(0, 8).map((attendee) => <span className="attendee-chip" key={attendee.id}><span className="avatar-dot">✳</span>{attendee.user_id === userId ? 'You' : `${attendee.user_id.slice(0, 8)}…`}</span>)}</div> : <p className="muted">Be the first to put your name down.</p>}</div></div></section></div>}
    {notice && <div className="toast" role="status"><span>✳</span>{notice}<button onClick={() => setNotice('')} aria-label="Dismiss"><Icon name="close" size={15}/></button></div>}
  </div>
}

createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>)
