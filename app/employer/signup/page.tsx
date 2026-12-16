import { redirect } from 'next/navigation'
import { brand } from '@/config/brand'

export const metadata = {
  title: 'Employer Sign Up',
  description: `Create your employer account to start posting ${brand.niche.short} jobs`,
}

export default async function EmployerSignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ redirectTo?: string; next?: string }>
}) {
  const params = await searchParams
  const target = params.redirectTo ?? params.next
  redirect(
    target
      ? `/signup?role=employer&redirectTo=${encodeURIComponent(target)}`
      : '/signup?role=employer'
  )
}
