const drawings = {
  book: <><path d="M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1z" /><path d="M12 6v14" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  pencil: <><path d="m4 16 11-11 4 4L8 20l-5 1zM13 7l4 4" /></>,
  award: <><circle cx="12" cy="9" r="6" /><path d="m8 14-2 7 6-3 6 3-2-7" /></>,
  layers: <><path d="m2 8 10-5 10 5-10 5zM3 12l9 5 9-5M3 16l9 5 9-5" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3 12h18" /></>,
  quill: <><path d="M3 21 16 8M7 17C5 10 13 2 21 3c0 8-6 15-14 14Z" /></>,
  arrow: <><path d="M4 12h15m-6-6 6 6-6 6" /></>,
};

export function StudyIcon({ name }: { name: keyof typeof drawings }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor"
    strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">{drawings[name]}</svg>;
}
