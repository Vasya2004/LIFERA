import "./doit.css";

export default function DoitLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="doit-scope">
      <main className="mx-auto w-full max-w-4xl px-5 py-8 sm:px-8 lg:py-11">{children}</main>
    </div>
  );
}
