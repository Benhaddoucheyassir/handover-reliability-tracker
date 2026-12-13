import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Handover Reliability Tracker — AI Escalation & HITL Audit Workbench',
  description:
    'Audit customer-care AI agent handovers with OpenTelemetry/Langfuse span waterfalls, escalation confusion matrices, queue SLA diagnostics, and counterfactual threshold tuning.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap"
        />
      </head>
      <body className="bg-surface-0 text-zinc-100 font-sans antialiased selection:bg-sky-500/30 selection:text-sky-100">
        {children}
      </body>
    </html>
  );
}
