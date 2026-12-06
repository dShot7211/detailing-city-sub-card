import '@fontsource-variable/inter';
import './styles.css';

export const metadata = {
  title: 'The Detailing City | Subscription Portal',
  description: 'Manage customer subscription cards for The Detailing City.',
};

export default function Layout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: "try { document.documentElement.dataset.theme = localStorage.getItem('tdc_theme') === 'light' ? 'light' : 'dark'; } catch {}" }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
