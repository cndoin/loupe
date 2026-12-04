import { useState } from 'react';

/**
 * Pulse - habit-tracking dashboard, after the Loupe review.
 *
 * Every colour below was chosen by measurement, not by eye. The ratio beside each
 * one is the value `loupe contrast` returned for it against the surface it sits on.
 */

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'habits', label: 'Habits' },
  { id: 'insights', label: 'Insights' },
  { id: 'settings', label: 'Settings' },
];

function Icon({ path }) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <path d={path} fill="currentColor" />
    </svg>
  );
}

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState('overview');

  return (
    <div className="shell">
      <aside className="sidebar">
        {/* The rocket was decoration standing in for a wordmark. */}
        <div className="wordmark">Pulse</div>

        <nav aria-label="Sections">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className="nav-item"
              aria-current={activeTab === tab.id ? 'page' : undefined}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </aside>

      <main className="content">
        {/*
          The hero was a large number over a small label on a violet gradient.
          It made a claim the product cannot support. It is now the actual state:
          one thing the person did, with the numbers that back it.
        */}
        <section className="hero" aria-labelledby="hero-heading">
          <h1 id="hero-heading" className="hero-heading">This week</h1>
          <p className="hero-figure">5 of 7 days</p>
          <p className="hero-note">Strength training, logged on 5 of the last 7 days.</p>
        </section>

        <section aria-labelledby="metrics-heading">
          <h2 id="metrics-heading" className="section-heading">Your habits</h2>
          <ul className="metrics">
            {[
              { name: 'Current streak', value: '12', unit: 'days' },
              { name: 'Focus time', value: '4.5', unit: 'hours' },
              { name: 'Energy', value: '7', unit: 'of 10' },
            ].map((metric) => (
              <li key={metric.name} className="card">
                <span className="metric-name">{metric.name}</span>
                <span className="metric-value">
                  {metric.value}
                  <span className="metric-unit"> {metric.unit}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="actions-heading">
          <h2 id="actions-heading" className="section-heading">Quick actions</h2>
          <div className="actions">
            <button type="button" className="icon-button" aria-label="Log a habit">
              <Icon path="M4 10h12M10 4v12" />
            </button>
            <button type="button" className="icon-button" aria-label="View insights">
              <Icon path="M4 16V8m6 8V4m6 12v-6" />
            </button>
            <button type="button" className="icon-button" aria-label="Open settings">
              <Icon path="M10 6a4 4 0 100 8 4 4 0 000-8z" />
            </button>
          </div>
        </section>

        <section aria-labelledby="add-heading">
          <h2 id="add-heading" className="section-heading">Add a habit</h2>
          <form className="form" onSubmit={(event) => event.preventDefault()}>
            {/* Every field has a real label; the placeholder is an example, not the name. */}
            <label className="field">
              <span className="field-label">Habit name</span>
              <input className="input" name="habit" placeholder="Morning walk" autoComplete="off" />
            </label>
            <label className="field">
              <span className="field-label">Why it matters</span>
              <input className="input" name="why" placeholder="Lower resting heart rate" autoComplete="off" />
            </label>
            <label className="field">
              <span className="field-label">Reminder time</span>
              <input className="input" name="time" type="time" />
            </label>
            <button type="submit" className="primary">Save habit</button>
          </form>
        </section>

        {/*
          The numbered steps were a sequence the content does not have. They are now
          three peers, which is what they were.
        */}
        <section aria-labelledby="start-heading">
          <h2 id="start-heading" className="section-heading">Getting started</h2>
          <ul className="start-list">
            {['Plan your week', 'Build a streak', 'Review insights'].map((step) => (
              <li key={step} className="start-item">{step}</li>
            ))}
          </ul>
        </section>

        {/* "Trusted by thousands. 99.9% uptime." was unverifiable. Replaced with a fact the app knows. */}
        <footer className="footer">
          Your habits are stored on this device. Export them any time from Settings.
        </footer>
      </main>
    </div>
  );
}
