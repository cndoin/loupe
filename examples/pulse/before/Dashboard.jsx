import { useState } from 'react';

/**
 * "Pulse" - a habit-tracking dashboard. This is the file the demo review audits.
 * Written to contain realistic, ordinary defects an agent-generated SaaS screen has:
 * everything here is plausible, not sabotaged.
 */
export default function Dashboard() {
  const [activeTab, setActiveTab] = useState('overview');

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f3f4f6' }}>
      <aside style={{ width: '240px', background: '#111827', padding: '24px' }}>
        <div style={{ fontSize: '20px', fontWeight: 700, color: '#ffffff' }}>🚀 Pulse</div>
        <nav style={{ marginTop: '32px' }}>
          {['overview', 'habits', 'insights', 'settings'].map((item) => (
            <div
              key={item}
              onClick={() => setActiveTab(item)}
              style={{
                padding: '12px 16px',
                color: activeTab === item ? '#a3e635' : '#6b7280',
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                fontSize: '11px',
                cursor: 'pointer',
              }}
            >
              {item}
            </div>
          ))}
        </nav>
      </aside>

      <main style={{ flex: 1, padding: '32px', width: '390px' }}>
        <section
          style={{
            background: 'linear-gradient(135deg, #7c3aed, #6366f1)',
            borderRadius: '16px',
            padding: '32px',
            marginBottom: '32px',
          }}
        >
          <div style={{ color: '#ffffff', fontSize: '48px', fontWeight: 700 }}>10x</div>
          <div style={{ color: '#ffffff', fontSize: '12px' }}>faster than the competition</div>
        </section>

        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
          {['Streak', 'Focus', 'Energy'].map((metric) => (
            <div
              key={metric}
              style={{
                background: '#ffffff',
                border: '1px solid #e5e7eb',
                borderRadius: '12px',
                boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
                padding: '20px',
              }}
            >
              <div style={{ color: '#6b7280', fontSize: '12px' }}>{metric}</div>
              <div style={{ color: '#111827', fontSize: '28px', fontWeight: 600 }}>12</div>
            </div>
          ))}
        </section>

        <section style={{ marginTop: '32px' }}>
          <h2 style={{ color: '#111827', fontSize: '18px' }}>Quick actions</h2>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button onClick={() => {}} style={{ padding: '8px', border: 'none', background: 'none' }}>
              <svg width="20" height="20" viewBox="0 0 20 20" />
            </button>
            <button onClick={() => {}} style={{ padding: '8px', border: 'none', background: 'none' }}>
              <svg width="20" height="20" viewBox="0 0 20 20" />
            </button>
            <button onClick={() => {}} style={{ padding: '8px', border: 'none', background: 'none' }}>
              <svg width="20" height="20" viewBox="0 0 20 20" />
            </button>
          </div>
        </section>

        <section style={{ marginTop: '32px' }}>
          <h2 style={{ color: '#111827', fontSize: '18px' }}>Add a habit</h2>
          <input placeholder="Habit name" style={{ width: '100%', padding: '10px', marginBottom: '8px' }} />
          <input placeholder="Why it matters" style={{ width: '100%', padding: '10px', marginBottom: '8px' }} />
          <input placeholder="Reminder time" style={{ width: '100%', padding: '10px' }} />
          <button
            style={{
              marginTop: '16px',
              width: '100%',
              padding: '12px',
              background: '#a3e635',
              color: '#ffffff',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer',
            }}
          >
            Submit
          </button>
        </section>

        <section style={{ marginTop: '32px' }}>
          {[
            { n: '01', t: 'Plan your week' },
            { n: '02', t: 'Build a streak' },
            { n: '03', t: 'Review insights' },
          ].map((step) => (
            <div key={step.n} style={{ display: 'flex', gap: '12px', padding: '16px 0' }}>
              <span style={{ color: '#9ca3af', fontSize: '12px' }}>{step.n}</span>
              <span style={{ color: '#6b7280', fontSize: '14px' }}>{step.t}</span>
            </div>
          ))}
        </section>

        <footer style={{ marginTop: '48px', color: '#9ca3af', fontSize: '11px' }}>
          Trusted by thousands. 99.9% uptime.
        </footer>
      </main>
    </div>
  );
}
