/**
 * Fixture "before": an ordinary agent-generated SaaS dashboard.
 *
 * This file is a regression fixture, not documentation. It contains the defects the
 * scanner is supposed to find, and `scripts/test.mjs` asserts the exact hit count and
 * rule set. If a rule stops matching, the test fails rather than the scanner quietly
 * getting weaker.
 *
 * Do not "fix" anything here. The corrected version is `after/Dashboard.jsx`.
 */
export default function Dashboard() {
  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f3f4f6' }}>
      <aside style={{ width: '240px', background: '#111827', padding: '24px' }}>
        <div style={{ fontSize: '20px', fontWeight: 700, color: '#ffffff' }}>🚀 Pulse</div>
        <nav>
          <div style={{ color: '#6b7280', textTransform: 'uppercase', fontSize: '11px' }}>overview</div>
        </nav>
      </aside>

      <main style={{ flex: 1, padding: '32px', width: '390px' }}>
        <section style={{ background: 'linear-gradient(135deg, #7c3aed, #6366f1)', borderRadius: '16px', padding: '32px' }}>
          <div style={{ color: '#ffffff', fontSize: '48px', fontWeight: 700 }}>10x</div>
          <div style={{ color: '#ffffff', fontSize: '12px' }}>faster than the competition</div>
        </section>

        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)' }}>
          {['Streak', 'Focus', 'Energy'].map((metric) => (
            <div key={metric} style={{ background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: '12px', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}>
              <div style={{ color: '#6b7280', fontSize: '12px' }}>{metric}</div>
              <div style={{ color: '#111827', fontSize: '28px' }}>12</div>
            </div>
          ))}
        </section>

        <section>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button onClick={() => {}} style={{ padding: '8px' }}>
              <svg width="20" height="20" viewBox="0 0 20 20" />
            </button>
          </div>
        </section>

        <section>
          <input placeholder="Habit name" style={{ width: '100%' }} />
          <input placeholder="Why it matters" style={{ width: '100%' }} />
          <input placeholder="Reminder time" style={{ width: '100%' }} />
          <button style={{ background: '#a3e635', color: '#ffffff', border: 'none' }}>Submit</button>
        </section>

        <section>
          {[
            { n: '01', t: 'Plan your week' },
            { n: '02', t: 'Build a streak' },
            { n: '03', t: 'Review insights' },
          ].map((step) => (
            <div key={step.n}>
              <span style={{ color: '#9ca3af' }}>{step.n}</span>
              <span style={{ color: '#6b7280' }}>{step.t}</span>
            </div>
          ))}
        </section>

        <footer style={{ color: '#9ca3af', fontSize: '11px' }}>
          Trusted by thousands. 99.9% uptime.
        </footer>
      </main>
    </div>
  );
}
