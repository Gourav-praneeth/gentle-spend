import { BarChart3, CreditCard, Home, Settings, Target, WalletCards } from 'lucide-react'
import { useAppData } from './context/AppDataContext'
import { Onboarding } from './components/Onboarding'

const nav = [
  { label: 'Home', icon: Home },
  { label: 'Activity', icon: CreditCard },
  { label: 'Budgets', icon: Target },
  { label: 'Insights', icon: BarChart3 },
  { label: 'Settings', icon: Settings },
]

export default function App() {
  const { settings, loading, refresh } = useAppData()
  if (loading) return <div className="splash"><span className="brand-mark"><WalletCards /></span><p>Loading your pocket…</p></div>
  if (!settings?.onboardingComplete) return <Onboarding onComplete={refresh} />
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="/" aria-label="Pocket Pulse home">
          <span className="brand-mark"><WalletCards size={22} /></span>
          <span>Pocket Pulse</span>
        </a>
        <nav aria-label="Main navigation">
          {nav.map(({ label, icon: Icon }, index) => (
            <button className={index === 0 ? 'nav-item active' : 'nav-item'} key={label} type="button">
              <Icon size={20} /> <span>{label}</span>
            </button>
          ))}
        </nav>
        <p className="privacy-note">Private by default<br />Your data starts on this device.</p>
      </aside>
      <main className="main-content">
        <header className="page-header">
          <div><p className="eyebrow">October overview</p><h1>Good morning</h1></div>
          <span className="status-pill"><i /> Saved on this device</span>
        </header>
        <section className="hero-card">
          <div><p>Safe to spend</p><strong>$0</strong><span>Set up your monthly plan to get started.</span></div>
          <button type="button">Start setup</button>
        </section>
        <section className="empty-card">
          <span className="empty-icon"><CreditCard /></span>
          <h2>A clearer month starts here</h2>
          <p>Add your plan and first expense. Pocket Pulse will keep the rest calm and simple.</p>
        </section>
      </main>
      <nav className="mobile-nav" aria-label="Mobile navigation">
        {nav.map(({ label, icon: Icon }, index) => (
          <button className={index === 0 ? 'active' : ''} key={label} type="button"><Icon size={20} /><span>{label}</span></button>
        ))}
      </nav>
    </div>
  )
}
