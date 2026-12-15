export default function manifest() {
  return {
    name: 'MCQ Exam Portal',
    short_name: 'MCQ Exams',
    description: 'Timed multiple-choice exams',
    start_url: '/',
    display: 'standalone',
    background_color: '#f3f7fb',
    theme_color: '#ff5a36',
    icons: [{ src: '/icon', sizes: '512x512', type: 'image/png' }],
  };
}
