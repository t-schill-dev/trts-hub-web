// The short guide a client sees the first time they sign in: one page of the portal at a time, in calm words,
// with Skip on every card. Done or skipped, it does not come back on its own; Help and contact can start it again.
// Remembered in this browser only (it holds no project data).
import { reactive } from 'vue';

export interface TourStop {
  /** The menu item this card is about (highlighted while the card shows); none for the first and last card. */
  target: string | null;
  title: string;
  text: string;
}

export function tourStops(owner: string): TourStop[] {
  return [
    { target: null, title: 'A quick look around', text: `This short guide shows where things are in your portal. It takes about a minute. You can skip it at any time, and start it again from Help and contact.` },
    { target: 'home', title: 'Home', text: 'Home shows your one next step and where things stand. If you are not sure what to do, start here.' },
    { target: 'getting-started', title: 'Getting started', text: 'Your onboarding steps, in order, with what each one needs. Nothing here is timed. Go at your own pace.' },
    { target: 'project', title: 'Your project', text: `Once the work begins, each part of your course shows here to review. You can approve it or ask for changes.` },
    { target: 'actions', title: 'Actions', text: 'Things to do outside the portal, such as signing or paying. A number shows here when one is open.' },
    { target: 'messages', title: 'Messages', text: `Write to ${owner} here. When ${owner} replies, a number shows beside Messages.` },
    { target: 'files', title: 'Files', text: 'Upload your documents, rename them, and add links such as a shared folder. Tick what you have ready, as your own checklist.' },
    { target: 'requirements', title: 'Requirements and invoices', text: 'Add anything the course needs to include, and find your invoices in one place.' },
    { target: 'updates', title: 'Updates, help and your account', text: `Updates lists other changes. Help and contact has ${owner}'s details. You can sign out from Your account.` },
    { target: null, title: "That's it", text: 'You can start this guide again any time from Help and contact.' },
  ];
}

const KEY = (email: string) => `trts-portal-tour-done:${email.toLowerCase()}`;
export const tour = reactive({ open: false, index: 0 });

export function tourSeen(email: string): boolean {
  try {
    return localStorage.getItem(KEY(email)) === '1';
  } catch {
    return true; // storage blocked: never nag
  }
}
export function markTourSeen(email: string): void {
  try {
    localStorage.setItem(KEY(email), '1');
  } catch {
    // nothing to do
  }
}
export function startTour(): void {
  tour.index = 0;
  tour.open = true;
}
