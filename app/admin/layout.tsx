import { headers } from 'next/headers';
import { requireAdmin } from '@/lib/auth/protect';
import { adminReturnPath, REQUEST_PATHNAME_HEADER } from '@/lib/auth/admin-return-path';
import AdminSidebar from './_components/AdminSidebar';
// The admin pages on a phone; every rule in it is for 760 pixels and narrower.
import './admin-phone.css';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // P10 platform-routing-db #6: middleware forwards the requested pathname
  // (always overwritten there) so a signed-out visitor on /admin/users is
  // sent to /login?next=%2Fadmin%2Fusers instead of a bare /login.
  // adminReturnPath() only accepts /admin paths; anything else falls back
  // to /admin.
  const requestHeaders = await headers();
  const returnTo = adminReturnPath(requestHeaders.get(REQUEST_PATHNAME_HEADER));

  // Redirects to /login?next=<returnTo> if not authenticated, to
  // /unauthorized if not admin, and an admin account in its deletion window
  // to the login form (signing in restores it; returnTo is kept) or, once the
  // purge may take it, to the login form's account-unavailable message.
  await requireAdmin(returnTo);

  return <AdminSidebar>{children}</AdminSidebar>;
}
