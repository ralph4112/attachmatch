import { useNavigate } from 'react-router-dom'
import AuthForm from '../components/AuthForm'
import { useAuth } from '../auth/AuthContext'

export default function Signup() {
  const { signup, loginWithGoogle } = useAuth()
  const navigate = useNavigate()

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6">
      <AuthForm
        mode="signup"
        onSubmit={async (email, password, name) => {
          await signup(email, password, name)
          navigate('/', { replace: true })
        }}
        onGoogle={async (credential) => {
          await loginWithGoogle(credential)
          navigate('/', { replace: true })
        }}
      />
    </main>
  )
}
