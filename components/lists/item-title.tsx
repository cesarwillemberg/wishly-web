/** Card title; opens the product page in a new tab when the item has a usable store link. */
export function ItemTitle({ name, href }: { name: string; href: string | null }) {
  if (!href) return <span className="line-clamp-2">{name}</span>;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title="Abrir na loja"
      className="line-clamp-2 rounded-sm underline-offset-4 hover:underline focus-visible:ring-[1.4px] focus-visible:ring-accent focus-visible:outline-none"
    >
      {name}
    </a>
  );
}
