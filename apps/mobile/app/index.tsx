import { Redirect } from 'expo-router'
import { useSession } from '../src/store/session'

export default function Index() {
  const user = useSession((state) => state.user)
  const isGuest = useSession((state) => state.isGuest)

  if (user || isGuest) {
    return <Redirect href="/subjects" />
  }

  return <Redirect href="/(auth)/login" />
}
