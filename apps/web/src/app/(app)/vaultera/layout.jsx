import './vaultera.css';

export default function VaulteraLayout({ children }) {
  return (
    <div className="vaultera-scope">
      <div className="mx-auto min-h-full w-full max-w-[90rem] px-4 pb-6 pt-2 sm:px-6 lg:px-9 xl:px-11">
        {children}
      </div>
    </div>
  );
}
