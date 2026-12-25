import '@fontsource-variable/bricolage-grotesque';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource-variable/noto-sans-bengali';
import '@fontsource-variable/jetbrains-mono';
import 'katex/dist/katex.min.css';
import './tailwind.css';
import './globals.css';
import { NumberingProvider } from '@/components/NumberingProvider';

export const metadata = {
  title: 'MCQ Exam Portal — Focused Online Assessments',
  description: 'Timed English & Bengali multiple-choice exams with instant grading, math typesetting, PDF reports, and integrity controls.',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#faf8ef' },
    { media: '(prefers-color-scheme: dark)', color: '#0b201d' },
  ],
};

// Runs before first paint: applies saved theme and safely clamps saved zoom factor.
const themeScript = `try{var t=localStorage.getItem('theme');if(t!=='dark'&&t!=='light'){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.dataset.theme=t;var z=parseFloat(localStorage.getItem('zoom'));if(isFinite(z)&&z>=0.85&&z<=1.5)document.documentElement.style.setProperty('--zoom',String(z))}catch(e){}`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <NumberingProvider>{children}</NumberingProvider>
      </body>
    </html>
  );
}
