import "./doit.css";

export default function DoitLayout({ children }: { children: React.ReactNode }) {
  return <div className="doit-scope">{children}</div>;
}
