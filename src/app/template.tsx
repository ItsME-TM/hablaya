/** Re-mounts on every navigation, so each page fades in instead of hard-cutting. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="anim-page">{children}</div>;
}
