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
  title: 'MCQ Exam Portal',
  description: 'Timed multiple-choice exams',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f3f7fb' },
    { media: '(prefers-color-scheme: dark)', color: '#070e1c' },
  ],
};

// Runs before first paint: uses the saved theme, or the device setting.
const themeScript = `try{var t=localStorage.getItem('theme');if(!t){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.dataset.theme=t;var z=localStorage.getItem('zoom');if(z)document.documentElement.style.setProperty('--zoom',z)}catch(e){}`;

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
