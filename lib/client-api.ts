import {
  parseCategory,
  parseEmailInvite,
  parseEmailInviteResult,
  parseEmailInvites,
  parseItem,
  parseList,
  parseListsPayload,
  parseMembersPayload,
  parseSnapshot,
  type EmailInvite,
  type EmailInviteResult,
  type InvitePreview,
  type ListMember,
  type ListSnapshot,
  type WishCategory,
  type WishItem,
  type WishList,
} from "./domain";
import { type ListSettingsBody } from "./list-settings";
import {
  parseNotifications,
  type NotificationScope,
  type NotificationsState,
} from "./notifications";
import {
  isStripeUrl,
  parseCheckoutResult,
  parseOffers,
  parsePlan,
  type CheckoutKind,
  type CheckoutResult,
  type Offers,
  type PaymentMethod,
  type PlanInfo,
} from "./plans";
import { parsePriceHistory, type PriceHistory } from "./price-history";
import { parseProfile, type Profile } from "./profile";
import { parseEvents, type EventSummary } from "./events";
import { parseOrganizerEvent, type OrganizerEvent } from "./custom-events";
import { fetchPublicInvitePreview } from "./public-client-api";
import {
  parseGroupList,
  parseOrganizerGroup,
  type GroupSummary,
  type OrganizerGroup,
} from "./secret-santa";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function bff(path: string, init?: RequestInit): Promise<unknown> {
  const headers = new Headers(init?.headers);
  headers.set("accept", "application/json");
  if (init?.body && !headers.has("content-type")) headers.set("content-type", "application/json");
  const response = await fetch(`/api/bff/${path}`, { ...init, headers });
  if (response.status === 401 && typeof window !== "undefined") {
    // The cookie is httpOnly, so only a navigation to the route handler can clear it.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/api/auth/clear";
  }
  if (response.status === 204) return null;
  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text) as unknown;
    } catch {
      data = null;
    }
  }
  if (!response.ok) {
    const record = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
    const detail = typeof record.detail === "string" ? record.detail : null;
    const message = detail || (typeof record.message === "string" ? record.message : null);
    throw new ApiError(message || "Não foi possível concluir agora.", response.status);
  }
  return data;
}

function json(body: unknown): RequestInit {
  return { body: JSON.stringify(body) };
}

export function fetchLists() {
  return bff("lists").then(parseListsPayload);
}

export function createList(name: string) {
  return bff("lists", { method: "POST", ...json({ name }) }).then((data) => {
    const list = parseList(data);
    if (!list) throw new ApiError("Resposta inesperada do servidor.", 502);
    return list;
  });
}

export function renameList(id: string, name: string) {
  return bff(`lists/${id}`, { method: "PATCH", ...json({ name }) }).then((data) => {
    const list = parseList(data);
    if (!list) throw new ApiError("Resposta inesperada do servidor.", 502);
    return list;
  });
}

export function deleteList(id: string) {
  return bff(`lists/${id}`, { method: "DELETE" });
}

export function fetchSnapshot(id: string): Promise<ListSnapshot> {
  return bff(`lists/${id}/items`).then(parseSnapshot);
}

export function createItem(listId: string, body: Record<string, unknown>) {
  return bff(`lists/${listId}/items`, { method: "POST", ...json(body) }).then(requireItem);
}

export function updateItem(id: string, body: Record<string, unknown>) {
  return bff(`items/${id}`, { method: "PATCH", ...json(body) }).then(requireItem);
}

export function deleteItem(id: string) {
  return bff(`items/${id}`, { method: "DELETE" });
}

export function refreshItem(id: string) {
  return bff(`items/${id}/refresh`, { method: "POST" }).then(requireItem);
}

export function updateProfile(body: {
  display_name?: string | null;
  email_price_alerts?: boolean;
}) {
  return bff("me", { method: "PATCH", ...json(body) });
}

export function fetchPlan(): Promise<PlanInfo> {
  return bff("me/plan").then((data) => {
    const plan = parsePlan(data);
    if (!plan) throw new ApiError("Resposta inesperada do servidor.", 502);
    return plan;
  });
}

/** Which own lists stay editable on the free plan once Plus ran out. */
export function saveEditableLists(listIds: string[]): Promise<PlanInfo> {
  return bff("me/plan/editable-lists", { method: "PUT", ...json({ list_ids: listIds }) }).then(
    (data) => {
      const plan = parsePlan(data);
      if (!plan) throw new ApiError("Resposta inesperada do servidor.", 502);
      return plan;
    },
  );
}

export function fetchOffers(): Promise<Offers> {
  return bff("billing/offers").then(parseOffers);
}

function stripeUrl(data: unknown): string {
  const url = data && typeof data === "object" ? (data as { url?: unknown }).url : null;
  if (!isStripeUrl(url)) throw new ApiError("Resposta inesperada do servidor.", 502);
  return url;
}

/**
 * Stripe's Checkout page for Wishly Plus or a pass. The caller sends the browser there.
 * `method` is always sent (the API's default is never relied on); `target_id` only for a pass.
 * `back: "plano"` makes a pass bought on /plano return there when the person gives up on Stripe.
 */
export function startCheckout(
  kind: CheckoutKind,
  targetId: string | null | undefined,
  method: PaymentMethod,
  options: { back?: "plano" } = {},
): Promise<string> {
  const body: Record<string, string> = targetId
    ? { kind, target_id: targetId, method }
    : { kind, method };
  if (options.back) body.back = options.back;
  return bff("billing/checkout", { method: "POST", ...json(body) }).then(stripeUrl);
}

/** Stripe's customer portal: cancel, change the card, see the receipts. */
export function openBillingPortal(): Promise<string> {
  return bff("billing/portal", { method: "POST" }).then(stripeUrl);
}

export function syncCheckout(sessionId: string): Promise<CheckoutResult> {
  return bff("billing/sync", { method: "POST", ...json({ session_id: sessionId }) }).then(
    (data) => {
      const result = parseCheckoutResult(data);
      if (!result) throw new ApiError("Resposta inesperada do servidor.", 502);
      return result;
    },
  );
}

export function uploadAvatar(photo: Blob) {
  return bff("me/avatar", {
    method: "PUT",
    body: photo,
    headers: { "content-type": photo.type || "image/jpeg" },
  });
}

export function deleteAvatar() {
  return bff("me/avatar", { method: "DELETE" });
}

// E-mail and password changes use dedicated route handlers: the backend issues a new JWT and the
// server stores it in the httpOnly cookie, so the browser never sees it.
async function credentialPost(path: string, body: Record<string, string>): Promise<unknown> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(body),
  });
  if (response.status === 401 && typeof window !== "undefined") {
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/api/auth/clear";
  }
  if (response.ok) return response.json().catch(() => null);
  let text = "";
  try {
    const data = (await response.json()) as { message?: unknown; detail?: unknown };
    text =
      typeof data.message === "string"
        ? data.message
        : typeof data.detail === "string"
          ? data.detail
          : "";
  } catch {
    text = "";
  }
  throw new ApiError(text || "Não foi possível concluir agora.", response.status);
}

export type EmailChangeStart = {
  pendingEmail: string;
  maskedEmail: string;
  resendAfter: number;
  emailSent: boolean;
};

/** Sends a code to the new address. The account keeps the old one until the code is confirmed. */
export async function startEmailChange(email: string, password: string): Promise<EmailChangeStart> {
  const data = (await credentialPost("/api/auth/email", {
    email,
    password,
  })) as Partial<EmailChangeStart> | null;
  return {
    pendingEmail: data?.pendingEmail ?? email,
    maskedEmail: data?.maskedEmail ?? email,
    resendAfter: data?.resendAfter ?? 60,
    emailSent: data?.emailSent !== false,
  };
}

export async function confirmEmailChange(code: string): Promise<void> {
  await credentialPost("/api/auth/email/confirm", { code });
}

function requireProfile(data: unknown): Profile {
  const profile = parseProfile(data);
  if (!profile) throw new ApiError("Resposta inesperada do servidor.", 502);
  return profile;
}

export function fetchProfile(): Promise<Profile> {
  return bff("me/profile").then(requireProfile);
}

export function saveProfile(body: {
  full_name?: string;
  birth_date?: string;
  gender?: string;
  cpf?: string;
  password?: string;
}): Promise<Profile> {
  return bff("me/profile", { method: "PATCH", ...json(body) }).then(requireProfile);
}

export function saveAddress(body: Record<string, string | null>): Promise<Profile> {
  return bff("me/address", { method: "PUT", ...json(body) }).then(requireProfile);
}

export function changePassword(currentPassword: string, newPassword: string) {
  return credentialPost("/api/auth/password", { currentPassword, newPassword });
}

export function updateListSettings(listId: string, body: ListSettingsBody): Promise<WishList> {
  return bff(`lists/${listId}/settings`, { method: "PATCH", ...json(body) }).then((data) => {
    const list = parseList(data);
    if (!list) throw new ApiError("Resposta inesperada do servidor.", 502);
    return list;
  });
}

export function fetchPriceHistory(itemId: string): Promise<PriceHistory> {
  return bff(`items/${itemId}/prices`).then(parsePriceHistory);
}

export function fetchNotifications(
  scope: NotificationScope = "active",
): Promise<NotificationsState> {
  const query = scope === "trash" ? "?scope=trash&limit=100" : "?limit=100";
  return bff(`notifications${query}`).then(parseNotifications);
}

export function markNotificationRead(id: string) {
  return bff(`notifications/${id}/read`, { method: "POST" });
}

export function deleteNotification(id: string) {
  return bff(`notifications/${id}`, { method: "DELETE" });
}

export function restoreNotification(id: string) {
  return bff(`notifications/${id}/restore`, { method: "POST" });
}

export function purgeNotification(id: string) {
  return bff(`notifications/${id}/permanent`, { method: "DELETE" });
}

export function markNotificationsRead() {
  return bff("notifications/read", { method: "POST" });
}

export function reserveItem(id: string) {
  return bff(`items/${id}/reservation`, { method: "POST", ...json({}) }).then(requireItem);
}

export function releaseItemReservation(id: string) {
  return bff(`items/${id}/reservation`, { method: "DELETE" });
}

export function reorderItems(listId: string, ids: string[]) {
  return bff(`lists/${listId}/items/reorder`, { method: "POST", ...json({ ids }) });
}

/** Creates a category at the root, or inside `parentId` when given. */
export function createCategory(listId: string, name: string, parentId?: string | null) {
  const body = parentId ? { name, parent_id: parentId } : { name };
  return bff(`lists/${listId}/categories`, { method: "POST", ...json(body) }).then(requireCategory);
}

/** Renames and/or moves a category; `parentId: null` moves it to the root. */
export function updateCategory(id: string, changes: { name?: string; parentId?: string | null }) {
  const body: { name?: string; parent_id?: string | null } = {};
  if (changes.name !== undefined) body.name = changes.name;
  if (changes.parentId !== undefined) body.parent_id = changes.parentId;
  return bff(`categories/${id}`, { method: "PATCH", ...json(body) }).then(requireCategory);
}

export function deleteCategory(id: string) {
  return bff(`categories/${id}`, { method: "DELETE" });
}

/** Orders one level: the siblings under `parentId` (null for the top level). */
export function reorderCategories(listId: string, parentId: string | null, ids: string[]) {
  return bff(`lists/${listId}/categories/reorder`, {
    method: "POST",
    ...json({ parent_id: parentId, ids }),
  }).then((data) => {
    const raw =
      data && typeof data === "object" ? (data as { categories?: unknown }).categories : null;
    if (!Array.isArray(raw)) return [];
    return raw.flatMap((entry) => {
      const category = parseCategory(entry);
      return category ? [category] : [];
    });
  });
}

export function itemImageSrc(item: WishItem): string {
  return `/api/bff/items/${item.id}/image?v=${encodeURIComponent(item.updatedAt)}`;
}

export function createEmailInvite(
  listId: string,
  email: string,
  role: "editor" | "viewer",
): Promise<EmailInviteResult> {
  return bff(`lists/${listId}/email-invites`, {
    method: "POST",
    ...json({ email, role }),
  }).then((data) => {
    const result = parseEmailInviteResult(data);
    if (!result) throw new ApiError("Resposta inesperada do servidor.", 502);
    return result;
  });
}

export function fetchEmailInvites(listId: string): Promise<EmailInvite[]> {
  return bff(`lists/${listId}/email-invites`).then(parseEmailInvites);
}

export function resendEmailInvite(listId: string, inviteId: string): Promise<EmailInvite> {
  return bff(`lists/${listId}/email-invites/${inviteId}/resend`, { method: "POST" }).then(
    (data) => {
      const record = data && typeof data === "object" ? (data as { invite?: unknown }) : {};
      const invite = parseEmailInvite(record.invite);
      if (!invite) throw new ApiError("Resposta inesperada do servidor.", 502);
      return invite;
    },
  );
}

export function cancelEmailInvite(listId: string, inviteId: string): Promise<void> {
  return bff(`lists/${listId}/email-invites/${inviteId}`, { method: "DELETE" }).then(
    () => undefined,
  );
}

export function fetchMembers(listId: string): Promise<ListMember[]> {
  return bff(`lists/${listId}/members`).then(parseMembersPayload);
}

export function updateMemberRole(
  listId: string,
  memberId: string,
  role: "editor" | "viewer",
): Promise<ListMember[]> {
  return bff(`lists/${listId}/members/${memberId}`, {
    method: "PATCH",
    ...json({ role }),
  }).then(parseMembersPayload);
}

export function removeMember(listId: string, memberId: string): Promise<ListMember[]> {
  return bff(`lists/${listId}/members/${memberId}`, { method: "DELETE" }).then(parseMembersPayload);
}

export function leaveList(listId: string): Promise<void> {
  return bff(`lists/${listId}/leave`, { method: "POST" }).then(() => undefined);
}

function requireList(data: unknown): WishList {
  const list = parseList(data);
  if (!list) throw new ApiError("Resposta inesperada do servidor.", 502);
  return list;
}

export function createRoleInvite(listId: string, role: "editor" | "viewer"): Promise<WishList> {
  return bff(`lists/${listId}/invites/${role}`, { method: "POST" }).then(requireList);
}

export function regenerateRoleInvite(listId: string, role: "editor" | "viewer"): Promise<WishList> {
  return bff(`lists/${listId}/invites/${role}/regenerate`, { method: "POST" }).then(requireList);
}

export function disableRoleInvite(listId: string, role: "editor" | "viewer"): Promise<WishList> {
  return bff(`lists/${listId}/invites/${role}`, { method: "DELETE" }).then(requireList);
}

export function createShare(listId: string): Promise<WishList> {
  return bff(`lists/${listId}/share`, { method: "POST" }).then(requireList);
}

export function regenerateShare(listId: string): Promise<WishList> {
  return bff(`lists/${listId}/share/regenerate`, { method: "POST" }).then(requireList);
}

export function revokeShare(listId: string): Promise<WishList> {
  return bff(`lists/${listId}/share`, { method: "DELETE" }).then(requireList);
}

export function fetchInvitePreview(token: string): Promise<InvitePreview> {
  return fetchPublicInvitePreview(token);
}

export function acceptInvite(token: string): Promise<WishList> {
  return bff(`invites/${token}/accept`, { method: "POST" }).then(requireList);
}

function requireItem(data: unknown): WishItem {
  const item = parseItem(data);
  if (!item) throw new ApiError("Resposta inesperada do servidor.", 502);
  return item;
}

function requireCategory(data: unknown): WishCategory {
  const category = parseCategory(data);
  if (!category) throw new ApiError("Resposta inesperada do servidor.", 502);
  return category;
}

export type { WishList };

// --- Secret Santa (organizer) ---

function santaGroup(data: unknown): OrganizerGroup {
  const group = parseOrganizerGroup(data);
  if (!group) throw new ApiError("Resposta inesperada do servidor.", 502);
  return group;
}

const santaPath = (groupId: string, ...rest: string[]) =>
  ["secret-santa", "groups", groupId, ...rest].map(encodeURIComponent).join("/");

export type CreateSantaGroupBody = {
  name: string;
  event_at: string | null;
  budget_min_cents: number | null;
  budget_max_cents: number | null;
  allow_self_join: boolean;
  avoid_reciprocal: boolean;
  participants: string[];
  exclusions: [number, number][];
  /** Position in `participants` of the organizer, when they take part. */
  organizer_index?: number | null;
};

export type UpdateSantaGroupBody = Partial<
  Pick<
    CreateSantaGroupBody,
    | "name"
    | "event_at"
    | "budget_min_cents"
    | "budget_max_cents"
    | "allow_self_join"
    | "avoid_reciprocal"
  >
>;

/** "Meus eventos": the events the account organizes or takes part in, in the API's order. */
export function fetchEvents(): Promise<EventSummary[]> {
  return bff("me/events").then(parseEvents);
}

// --- Custom events (organizer) ---

function organizerEvent(data: unknown): OrganizerEvent {
  const event = parseOrganizerEvent(data);
  if (!event) throw new ApiError("Resposta inesperada do servidor.", 502);
  return event;
}

function eventPath(eventId: string, ...rest: string[]): string {
  return ["events", eventId, ...rest].map(encodeURIComponent).join("/");
}

export function createCustomEvent(body: Record<string, unknown>): Promise<OrganizerEvent> {
  return bff("events", { method: "POST", ...json(body) }).then(organizerEvent);
}

export function fetchCustomEvent(eventId: string): Promise<OrganizerEvent> {
  return bff(eventPath(eventId)).then(organizerEvent);
}

export function updateCustomEvent(
  eventId: string,
  body: Record<string, unknown>,
): Promise<OrganizerEvent> {
  return bff(eventPath(eventId), { method: "PATCH", ...json(body) }).then(organizerEvent);
}

export async function deleteCustomEvent(eventId: string): Promise<void> {
  await bff(eventPath(eventId), { method: "DELETE" });
}

export function eventAction(
  eventId: string,
  action: "publish" | "close" | "reopen",
): Promise<OrganizerEvent> {
  return bff(eventPath(eventId, action), { method: "POST" }).then(organizerEvent);
}

export function linkEventList(eventId: string, listId: string | null): Promise<OrganizerEvent> {
  return bff(eventPath(eventId, "list"), { method: "PUT", ...json({ list_id: listId }) }).then(
    organizerEvent,
  );
}

export function newEventList(eventId: string): Promise<OrganizerEvent> {
  return bff(eventPath(eventId, "list", "new"), { method: "POST" }).then(organizerEvent);
}

export function removeGuestMessage(eventId: string, guestId: string): Promise<OrganizerEvent> {
  return bff(eventPath(eventId, "guests", guestId, "message"), { method: "DELETE" }).then(
    organizerEvent,
  );
}

export function removeGuest(eventId: string, guestId: string): Promise<OrganizerEvent> {
  return bff(eventPath(eventId, "guests", guestId), { method: "DELETE" }).then(organizerEvent);
}

export function fetchSantaGroups(): Promise<GroupSummary[]> {
  return bff("secret-santa/groups").then(parseGroupList);
}

export function createSantaGroup(body: CreateSantaGroupBody): Promise<OrganizerGroup> {
  return bff("secret-santa/groups", { method: "POST", ...json(body) }).then(santaGroup);
}

export function fetchSantaGroup(groupId: string): Promise<OrganizerGroup> {
  return bff(santaPath(groupId)).then(santaGroup);
}

export function updateSantaGroup(
  groupId: string,
  body: UpdateSantaGroupBody,
): Promise<OrganizerGroup> {
  return bff(santaPath(groupId), { method: "PATCH", ...json(body) }).then(santaGroup);
}

export async function deleteSantaGroup(groupId: string): Promise<void> {
  await bff(santaPath(groupId), { method: "DELETE" });
}

export function addSantaParticipant(groupId: string, name: string): Promise<OrganizerGroup> {
  return bff(santaPath(groupId, "participants"), { method: "POST", ...json({ name }) }).then(
    santaGroup,
  );
}

export function renameSantaParticipant(
  groupId: string,
  participantId: string,
  name: string,
): Promise<OrganizerGroup> {
  return bff(santaPath(groupId, "participants", participantId), {
    method: "PATCH",
    ...json({ name }),
  }).then(santaGroup);
}

export function removeSantaParticipant(
  groupId: string,
  participantId: string,
): Promise<OrganizerGroup> {
  return bff(santaPath(groupId, "participants", participantId), { method: "DELETE" }).then(
    santaGroup,
  );
}

export function releaseSantaParticipant(
  groupId: string,
  participantId: string,
): Promise<OrganizerGroup> {
  return bff(santaPath(groupId, "participants", participantId, "release"), {
    method: "POST",
  }).then(santaGroup);
}

export function replaceSantaExclusions(
  groupId: string,
  pairs: [string, string][],
): Promise<OrganizerGroup> {
  return bff(santaPath(groupId, "exclusions"), { method: "PUT", ...json({ pairs }) }).then(
    santaGroup,
  );
}

export function drawSantaGroup(
  groupId: string,
  expectedVersion: number,
  redo: boolean,
): Promise<OrganizerGroup> {
  return bff(santaPath(groupId, "draw"), {
    method: "POST",
    ...json({ expected_version: expectedVersion, redo }),
  }).then(santaGroup);
}

/** "Esse sou eu": ties the account to a person of the group, or unties it with null. */
export function setOwnSantaParticipant(
  groupId: string,
  participantId: string | null,
): Promise<OrganizerGroup> {
  return bff(santaPath(groupId, "me"), {
    method: "PUT",
    ...json({ participant_id: participantId }),
  }).then(santaGroup);
}

export function reopenSantaGroup(groupId: string): Promise<OrganizerGroup> {
  return bff(santaPath(groupId, "reopen"), { method: "POST" }).then(santaGroup);
}
