import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NEWSAGENT",
  description: "Aggregated tech and world news, fast.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <div className="app-shell">
          <header className="app-header">
            <div className="container">
              <h1 className="brand">NEWSAGENT</h1>
              <p className="tag">Curated feeds. Unified search. Real-time.</p>
            </div>
          </header>
          <main className="container">{children}</main>
          <footer className="app-footer">
            <div className="container">Made with Next.js ? Deployed on Vercel</div>
          </footer>
        </div>
      </body>
    </html>
  );
}
