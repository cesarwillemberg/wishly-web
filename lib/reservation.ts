export type ReservationState = { reserved: boolean; reservedByMe: boolean };

/**
 * Same rules as the Flutter app: only people who cannot edit reserve a gift, and they only release
 * their own reservation. Owners and editors can release any reservation but never reserve.
 */
export function reservationActions(input: ReservationState & { canEdit: boolean }): {
  canReserve: boolean;
  canRelease: boolean;
} {
  return {
    canReserve: !input.canEdit && !input.reserved,
    canRelease: input.reserved && (input.canEdit || input.reservedByMe),
  };
}

/** The label only names people the backend chose to reveal; otherwise it stays generic. */
export function reservationText(
  item: ReservationState & { reservedLabel: string | null },
): string | null {
  if (!item.reserved) return null;
  if (item.reservedByMe) return "Você marcou este item";
  return item.reservedLabel ? `Reservado por ${item.reservedLabel}` : "Reservado";
}
