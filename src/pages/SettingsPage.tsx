import BackupCard from '@/components/settings/BackupCard'
import DeleteAccountCard from '@/components/settings/DeleteAccountCard'
import PasswordCard from '@/components/settings/PasswordCard'
import ProfileCard from '@/components/settings/ProfileCard'
import ThemeCard from '@/components/settings/ThemeCard'
import { hasPasswordProvider } from '@/firebase/account'
import { useAuth } from '@/hooks/useAuth'

export default function SettingsPage() {
  const { user } = useAuth()
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold">Einstellungen</h1>
      <BackupCard />
      <ThemeCard />
      <ProfileCard />
      {hasPasswordProvider(user) && <PasswordCard />}
      <DeleteAccountCard />
    </section>
  )
}
