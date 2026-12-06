/**
 * Logo resmi UlinOde (mark UO <> transparan dari /logo-mark.png).
 * - variant="light" (navbar & permukaan terang): polos tanpa lingkaran/bingkai.
 * - variant="dark" (footer gelap, sidebar & login admin): alas cream tipis agar huruf U tetap kontras.
 */
export function BrandLogo({ size = 'md', variant = 'light', className = '' }) {
  const isDarkSurface = variant === 'dark';

  const boxSize = isDarkSurface
    ? size === 'lg'
      ? 'h-11 w-11 rounded-2xl p-1.5'
      : size === 'sm'
      ? 'h-8 w-8 rounded-lg p-1'
      : 'h-10 w-10 rounded-xl p-1.5'
    : size === 'lg'
    ? 'h-12 w-12'
    : size === 'sm'
    ? 'h-8 w-8'
    : 'h-11 w-11';

  const surface = isDarkSurface
    ? 'bg-[#FCF8EE] ring-1 ring-white/20 shadow-md shadow-black/30'
    : '';

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center transition duration-300 ${boxSize} ${surface} ${className}`}
    >
      <img
        src="/logo-mark.png"
        alt="UlinOde"
        className="h-full w-full object-contain"
        draggable={false}
      />
    </span>
  );
}
