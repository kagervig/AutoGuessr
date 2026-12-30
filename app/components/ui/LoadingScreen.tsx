// Full-page spinner with a label, shown while a page's data loads.
interface Props {
  label?: string;
  children?: React.ReactNode;
}

export function LoadingScreen({ label = "Loading", children }: Props) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-background px-4">
      <div role="status" className="text-center space-y-4">
        <div className="w-12 h-12 rounded-full border-2 border-primary border-t-transparent animate-spin mx-auto" />
        <p className="text-muted-foreground font-mono tracking-widest text-sm uppercase">{label}</p>
      </div>
      {children}
    </main>
  );
}
