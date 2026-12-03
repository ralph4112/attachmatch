import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

const steps = [
  {
    title: 'Build your base CV',
    description: 'Add your education, projects, experience and skills once. Reuse them for every application.',
  },
  {
    title: 'Paste the job posting',
    description: 'Add the role and its requirements. AttachMatch compares the posting with your CV and drafts a version for that role.',
  },
  {
    title: 'Review and download',
    description: 'Check the keyword match, edit your CV and cover letter, and download both as PDFs.',
  },
]

function WorkspacePreview() {
  const [showLetter, setShowLetter] = useState(false)

  return (
    <figure className="preview" aria-label="Example AttachMatch workspace">
      <div className="preview-toolbar">
        <div className="window-dots" aria-hidden="true"><i /><i /><i /></div>
        <span>Application preview</span>
        <span className="sample-label">Sample</span>
      </div>
      <div className="preview-body">
        <div className="preview-heading">
          <div className="preview-monogram" aria-hidden="true">N</div>
          <div>
            <p className="preview-role">Data Analyst Intern</p>
            <p className="preview-company">Northstar Analytics</p>
          </div>
        </div>
        <div className="preview-grid">
          <div className="preview-document">
            <div className="preview-switch" role="group" aria-label="Example document">
              <button type="button" aria-pressed={!showLetter} onClick={() => setShowLetter(false)}>CV</button>
              <button type="button" aria-pressed={showLetter} onClick={() => setShowLetter(true)}>Cover letter</button>
            </div>
            <div className="preview-paper">
              <strong>Amina Otieno</strong>
              <span>Statistics student · Nairobi</span>
              <hr />
              {showLetter ? (
                <>
                  <b>Dear Northstar Analytics team,</b>
                  <p>I’m applying for the Data Analyst Intern role. In my coursework, I used SQL and Excel to turn survey responses into a dashboard for my team.</p>
                </>
              ) : (
                <>
                  <b>Selected project</b>
                  <p>Analysed student survey data using SQL and built an Excel dashboard to share the results.</p>
                  <b>Skills</b>
                  <p>SQL · Excel · Data visualisation</p>
                </>
              )}
            </div>
          </div>
          <aside className="preview-match" aria-label="Example keyword match">
            <p className="match-title">Keyword match</p>
            <p className="match-score">86<span>%</span></p>
            <div className="match-track" aria-hidden="true"><span /></div>
            <p className="match-caption">58% on the base CV</p>
            <div className="match-keywords">
              <p>Matched skills</p>
              <div><span>SQL</span><span>Excel</span></div>
            </div>
          </aside>
        </div>
      </div>
    </figure>
  )
}

export default function Home() {
  const { user } = useAuth()
  const startUrl = user ? '/applications' : '/signup'
  const startLabel = user ? 'Open workspace' : 'Build my CV'

  return (
    <main id="main-content" tabIndex={-1} className="home">
      <section className="home-hero">
        <div className="site-width hero-grid">
          <div className="hero-copy">
            <p className="hero-label">For attachments & internships</p>
            <h1>Make your CV<br className="hero-break" /> <em>fit the role.</em></h1>
            <p className="hero-description">
              Tailor your CV and cover letter to the attachment you want. See which keywords match,
              edit the drafts, and download them when you’re ready.
            </p>
            <div className="hero-actions">
              <Link to={startUrl} className="button button-primary">{startLabel}</Link>
              <a href="#how-it-works" className="button button-secondary">How it works</a>
            </div>
            {!user && <p className="hero-note">Your first CV tailoring is free.</p>}
          </div>
          <WorkspacePreview />
        </div>
      </section>

      <section className="home-steps site-width" id="how-it-works">
        <h2>From job post to application</h2>
        <ol className="step-grid">
          {steps.map((step, index) => (
            <li key={step.title}>
              <span className="step-number" aria-hidden="true">{index + 1}</span>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="home-pricing site-width" id="pricing">
        <div>
          <h2>Tailor your first CV for free</h2>
          <p>Continue tailoring your CV for KES 2,600 per month, paid with M-Pesa.</p>
        </div>
        <Link to={startUrl} className="button button-primary">{startLabel}</Link>
      </section>

      <footer className="site-footer site-width">
        <Link to="/" className="footer-brand">AttachMatch</Link>
        <span>CV tailoring for Kenyan students</span>
      </footer>
    </main>
  )
}
