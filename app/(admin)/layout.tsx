import Providers from "@/contexts/providers";

// Only the CMS and its sign-in pages need the session. Public pages stay
// outside this layout, so visitors never cause requests to the auth backend.
export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <Providers>{children}</Providers>;
}
