import { Redirect } from 'expo-router'
import { useSession } from '../store/session'

export default function Index() {
  const user = useSession((state) => state.user)
  const isGuest = useSession((state) => state.isGuest)
  const hydrated = useSession((state) => state.hydrated)

  if (!hydrated) return null

  if (user || isGuest) {
    return <Redirect href="/subjects" />
  }

  return <Redirect href="/(auth)/login" />
}
