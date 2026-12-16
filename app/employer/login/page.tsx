import { redirect } from 'next/navigation'

export const metadata = {
  title: 'Employer Login',
  description: 'Log in to your employer dashboard to manage your job postings.',
}

export default async function EmployerLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirectTo?: string; next?: string }>
}) {
  const params = await searchParams
  const target = params.redirectTo ?? params.next
  redirect(
    target
      ? `/login?role=employer&redirectTo=${encodeURIComponent(target)}`
      : '/login?role=employer'
  )
}
