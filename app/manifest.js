export default function manifest() {
  return {
    name: 'MCQ Exam Portal',
    short_name: 'MCQ Exams',
    description: 'Timed multiple-choice exams',
    start_url: '/',
    display: 'standalone',
    background_color: '#f5f6fb',
    theme_color: '#6254f0',
    icons: [{ src: '/icon', sizes: '512x512', type: 'image/png' }],
  };
}
