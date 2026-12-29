'use client'
import { ArrowLeft } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Icon, Logo } from './kit'
import { useStore } from './store'
import './Login.css'

/** Heights of the blocks in the picture, one list for each term, like a degree seen from afar. */
const TERMS = [[1, 1, 2, 1], [2, 1, 1], [1, 2, 1, 1], [1, 1, 1, 2], [2, 1], [1, 1]]

/** Stands before every screen except the home page, and opens the one that was asked for. */
export function Login() {
  const { login, open } = useStore()
  const email = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  useEffect(() => { document.title = 'Log in | Pathway'; email.current?.focus() }, [])
  // Not a form, because an embedded preview may refuse to submit one.
  const enter = () => {
    if (email.current!.value.trim() && email.current!.checkValidity()) return login(email.current!.value)
    setError('Enter an email address, such as name@school.edu.')
    email.current!.focus()
  }
  return <div className="login">
    <main>
      <button type="button" className="btn plain login-back" onClick={() => open('home')}><Icon as={ArrowLeft} />Home</button>
      <div className="login-box">
        <Logo size={36} />
        <h1>Log In to Pathway</h1>
        <label className="field"><span>Email</span>
          <input ref={email} className="input" type="email" autoComplete="email" required aria-invalid={!!error} aria-describedby={error ? 'login-error' : undefined} onChange={() => setError('')} onKeyDown={(e) => { if (e.key === 'Enter') enter() }} /></label>
        {error && <p className="error" id="login-error" role="alert">{error}</p>}
        <button type="button" className="btn primary big" onClick={enter}>Log in</button>
        <p className="small soft">New here? Your email starts a new plan. There is no password yet: plans stay in this browser, and anyone who uses it can open them.</p>
      </div>
    </main>
    <div className="login-art" aria-hidden="true">{TERMS.map((t, i) => <div key={i}>{t.map((n, k) => <i key={k} className={`h${(i * 4 + k * 5) % 9}`} style={{ flexGrow: n }} />)}</div>)}</div>
  </div>
}
