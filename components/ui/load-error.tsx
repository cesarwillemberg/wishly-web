import { Button } from "@/components/ui/button";

/**
 * The error state of anything that loads: the message, and "Tentar de novo" when asking again can
 * help. Leave `onRetry` out when it cannot (a link that was revoked, for example).
 */
export function LoadError({
  message,
  onRetry,
  variant = "ghost",
  size,
  className,
}: {
  message: string;
  onRetry?: () => void;
  variant?: "ghost" | "outline";
  size?: "sm";
  className?: string;
}) {
  return (
    <div role="alert" className={className}>
      <p className="text-danger">{message}</p>
      {onRetry ? (
        <Button type="button" className="mt-3" variant={variant} size={size} onClick={onRetry}>
          Tentar de novo
        </Button>
      ) : null}
    </div>
  );
}
