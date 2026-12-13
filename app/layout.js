import 'katex/dist/katex.min.css';
import './globals.css';
import { NumberingProvider } from '@/components/NumberingProvider';

export const metadata = {
  title: 'MCQ Exam Portal',
  description: 'Timed multiple-choice exams',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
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
