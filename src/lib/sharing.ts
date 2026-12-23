/**
 * Sharing a quiz: the days a teacher picks as the moments the server keeps, and an address as its
 * line of text and its QR code.
 */

import {
  EMAIL_DOMAINS_MOST,
  emailDomain,
  type QuizReveal,
  type QuizShare,
} from "@scholarkit/contracts";
import { qrPath } from "@scholarkit/account-menu/qr";
import { formatDate, msg, t } from "@scholarkit/i18n";
import { dateOf, dayOf } from "@scholarkit/degree/year";

/** A day a quiz opens on, as "2027-03-09", from its start here. */
export const opensOn = (day: string) => momentOn(day, 0, 0);

/** A day a quiz is due on, until its last minute here. */
export const dueOn = (day: string) => momentOn(day, 23, 59);

function momentOn(day: string, hours: number, minutes: number): string | null {
  if (!day) return null;
  const at = dateOf(day);
  at.setHours(hours, minutes, 0, 0);
  return at.toISOString();
}

/** The day a moment falls on here, or "" for none. */
export const dayAt = (moment: string | null) => (moment ? dayOf(new Date(moment)) : "");

/** "Mar 9", with the year when it isn't this one. */
export function shortDay(moment: string, now = new Date()): string {
  const at = new Date(moment);
  return formatDate(at, {
    day: "numeric",
    month: "short",
    ...(at.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
}

const REVEALS: Record<QuizReveal, string> = {
  each: msg("After each question"),
  end: msg("When they finish"),
  due: msg("After the due date"),
};
export const revealLabel = (reveal: QuizReveal) => t(REVEALS[reveal]);

/** Who a share is for, in the list of a quiz's shares. */
export const shareName = (share: Pick<QuizShare, "class">) =>
  share.class?.name ?? t("Anyone with the link");

/** Email domains as a teacher types them: "@student.example.edu, @example.edu". */
export const domainsLine = (domains: readonly string[]) =>
  domains.map((one) => `@${one}`).join(", ");

/** The domains in what was typed, or null when one of them isn't a domain. */
export function readDomains(text: string): string[] | null {
  const read = text
    .split(/[\s,;]+/)
    .filter(Boolean)
    .map((one) => emailDomain.safeParse(one));
  if (read.length > EMAIL_DOMAINS_MOST) return null;
  const domains = read.flatMap((one) => (one.success ? [one.data] : []));
  return domains.length === read.length ? [...new Set(domains)] : null;
}

/** An address as someone would type it: "scholark.it/@sam/regression-assumptions". */
export const addressLine = (url: string) => url.replace(/^https?:\/\//, "");

/** Saves an address's QR code as an SVG file, sharp at any size on a slide or a poster. */
export function saveQr(url: string) {
  const { size, d } = qrPath(url);
  const px = size * 16;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${px}" height="${px}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  link.download = `${url.slice(url.lastIndexOf("/") + 1)}-qr.svg`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1_000);
}
