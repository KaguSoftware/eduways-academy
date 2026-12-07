/** Re-mounts on every admin navigation: a 140ms opacity fade of the content area only (sidebar lives in the layout and never re-renders). */
export default function AdminTemplate({ children }: { children: React.ReactNode }) {
  return <div className="adm-fade">{children}</div>;
}
