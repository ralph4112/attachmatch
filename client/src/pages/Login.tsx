import AuthForm from '../components/AuthForm'
import { useAuth } from '../auth/AuthContext'

export default function Login() {
  const { login, loginWithGoogle } = useAuth()

  return (
    <main id="main-content" tabIndex={-1} className="flex min-h-[calc(100svh-4.75rem)] items-center justify-center bg-canvas px-4 py-10">
      <AuthForm mode="login" onSubmit={login} onGoogle={loginWithGoogle} />
    </main>
  )
}
