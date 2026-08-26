import { useLocation, useNavigate } from 'react-router-dom'
import AuthForm from '../components/AuthForm'
import { useAuth } from '../auth/AuthContext'

export default function Login() {
  const { login, loginWithGoogle } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6">
      <AuthForm
        mode="login"
        onSubmit={async (email, password) => {
          await login(email, password)
          navigate(from, { replace: true })
        }}
        onGoogle={async (credential) => {
          await loginWithGoogle(credential)
          navigate(from, { replace: true })
        }}
      />
    </main>
  )
}
