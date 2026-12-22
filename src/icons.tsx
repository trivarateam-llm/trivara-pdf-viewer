const paths = {
  back: 'M15 5l-7 7 7 7',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16.2 16.2L20.5 20.5',
  more: 'M12 5.5v.01M12 12v.01M12 18.5v.01',
  pages: 'M4 4h6.5v7H4zM13.5 4H20v7h-6.5zM4 14h6.5v6H4zM13.5 14H20v6h-6.5z',
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  close: 'M6 6l12 12M18 6L6 18',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z',
  rotate: 'M20 12a8 8 0 1 1-2.4-5.7M20 3.5V8h-4.5',
  width: 'M3 5v14M21 5v14M7 12h10M9.5 9L6.5 12l3 3M14.5 9l3 3-3 3',
  share: 'M12 15V4M8 7.5L12 3.5l4 4M5 12v8h14v-8',
  file: 'M6 3h8l5 5v13H6zM14 3v5h5',
  check: 'M5 12.5l4.5 4.5L19 7.5',
};

export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={paths[name]} strokeWidth={name === 'more' ? 3 : 1.8} />
    </svg>
  );
}
