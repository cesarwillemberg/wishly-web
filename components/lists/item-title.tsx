import { trackClick, type ClickSource } from "@/lib/clicks";

/**
 * Card title; opens the product page in a new tab when the item has a usable store link. With
 * `itemId` the click is counted (only the store's domain is kept).
 */
export function ItemTitle({
  name,
  href,
  itemId,
  source = "member",
}: {
  name: string;
  href: string | null;
  itemId?: string;
  source?: ClickSource;
}) {
  if (!href) return <span className="line-clamp-2">{name}</span>;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title="Abrir na loja"
      onClick={itemId ? () => trackClick(itemId, source) : undefined}
      className="line-clamp-2 rounded-sm underline-offset-4 hover:underline focus-visible:ring-[1.4px] focus-visible:ring-accent focus-visible:outline-none"
    >
      {name}
    </a>
  );
}
