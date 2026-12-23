// Every word a client sees when something goes wrong, in one place (plain language, calm, no blame, no codes).
// Components import from here instead of writing the wording inline. Business names and addresses never go in this
// file: the support address comes from .env through site.
import { site } from '../config/site';

const STORAGE_UNAVAILABLE = 'File storage is not available just now. Please try again later.';
const STORAGE_LOCAL_ONLY = 'File uploads do not work on a local copy of the portal. Please upload on the UAT portal instead.';
export const PROBLEMS = {
  offline: 'We could not reach the portal. Please check your internet connection and try again.',

  // Loading a page
  loadSteps: 'We could not load your steps just now. Please reload the page in a moment.',
  loadActions: 'We could not load your actions just now. Please reload the page in a moment.',
  loadProject: 'We could not load your project just now. Please reload the page in a moment.',
  loadUpdates: 'We could not load your updates. Please reload the page.',
  loadRequirements: 'We could not load the requirements. Please reload the page.',
  loadFiles: 'The file list did not load. Please refresh the page.',
  loadConversation: 'The conversation could not load just now. Please reload the page in a moment.',
  checkSignIn: 'We could not check your sign-in just now. Please reload the page in a moment.',

  // Saving and sending
  saveFailed: 'That did not save. Please try again.',
  decideFailed: 'That did not go through. Please try again in a moment.',
  actionFailed: 'That did not go through, so nothing was saved. Please try again.',
  commentFailed: 'That comment did not save. Your text is still here, so you can try again.',
  changeFailed: 'That change did not save just now. Please try again.',
  messageFailed: 'That message did not send. Your text is still here, so you can try again.',
  deleteFailed: 'That did not delete. Please try again.',
  requirementFailed: 'That did not save. Your text is still here, so you can try again.',

  // Opening and removing files
  fileOpenFailed: 'That file could not be opened just now. Please try again.',
  fileOpenFailedShort: 'The file could not be opened just now. Please try again.',
  fileDidNotOpen: 'That file did not open. Please try again.',
  invoiceOpenFailed: 'The invoice file could not be opened just now. Please try again.',
  fileNotRemoved: 'That file was not removed. Please try again.',

  // Uploads
  uploadFailedSimple: 'The upload did not finish. Nothing was saved; please try again.',
  uploadItem: {
    file_type_not_accepted: 'That file type is not accepted. Use PDF, Word, Excel, PowerPoint, PNG, JPG, text, CSV, MP4 or MP3.',
    file_rejected: 'The file did not match its name or size, so it was not saved. Please try again.',
    storage_unavailable: STORAGE_UNAVAILABLE,
    upload_file_unreadable: 'This phone could not read the file, so nothing was sent. If it is in iCloud, save it to the phone first, then try again.',
    upload_start_failed: 'The upload could not start, so nothing was sent. Please try again.',
    upload_check_failed: 'The file was sent, but the last check did not finish, so it was not saved. Please try again.',
    upload_refused: 'The file storage did not accept the upload, so nothing was saved. Please try again.',
    upload_connection_lost: 'The connection dropped while the file was sending, so nothing was saved. Please try again.',
    storage_local_only: STORAGE_LOCAL_ONLY,
  } satisfies Record<string, string>,
  /** Files page. {accepted} and {limit} are filled in by the page. */
  uploadFiles: {
    file_type_not_accepted: 'That file type is not accepted. Accepted: {accepted}.',
    file_rejected: 'The file that arrived did not match its name or size, so it was not saved. Please try again.',
    upload_missing: 'The file did not finish uploading. Please try again.',
    upload_failed: 'The upload did not finish. Check your connection and try again; nothing was saved.',
    upload_connection_lost: 'The connection dropped while the file was sending, so nothing was saved. Try again on Wi-Fi, and keep the screen on until it says the file was added.',
    upload_file_unreadable: 'This phone could not read the file, so nothing was sent. If the video is in iCloud, save it to the phone first, then try again.',
    upload_start_failed: 'The upload could not start, so nothing was sent. Please try again. If it fails again, let us know the time.',
    upload_check_failed: 'The file was sent, but the last check did not finish, so it was not saved. Please try again. If it fails again, let us know the time.',
    upload_refused: 'The file storage did not accept the upload, so nothing was saved. Please try again. If it fails again, let us know the time.',
    storage_unavailable: STORAGE_UNAVAILABLE,
    storage_local_only: STORAGE_LOCAL_ONLY,
    invalid_input: 'Choose a file up to {limit}.',
  } satisfies Record<string, string>,

  // Project decisions
  project: {
    not_approver: 'Only the person named to approve this project can decide. You can still add a comment.',
    round_closed: 'That round is already closed. Please reload the page.',
    comment_required: 'Please say what should change before you ask for changes.',
  } satisfies Record<string, string>,
  wrongPhaseMessages: 'This project is closed, so it takes no new messages.',

  // Used in more than one place in the app
  daysMustBeAWhole: 'Days must be a whole number from 0 to 60.',
  keepAtLeastOneOnboarding: 'Keep at least one onboarding step.',
  pleaseEnterTheProjectName: 'Please enter the project name.',
  thatChangeDidNotSave: 'That change did not save. Please try again.',
  thatDidNotSendPlease: 'That did not send. Please try again.',
  thatDidNotWorkPlease: 'That did not work. Please try again.',
  thatNoteDidNotSave: 'That note did not save. Your text is still here, so you can try again.',
  theMailboxIsNotConnected: 'The mailbox is not connected here yet.',
  typeATitleForThe: 'Type a title for the deliverable.',
  typeATitleForThe2: 'Type a title for the step.',
  typeThe6DigitCode: 'Type the 6-digit code. Only the numbers, no spaces.',
  typeTheValueAsA: 'Type the value as a number, for example 4200.',
  typeTheirEmailAddress: 'Type their email address.',
  weCouldNotSaveThat: 'We could not save that. Please try again.',
  weCouldNotSaveThe: 'We could not save the follow-up. Please try again.',
  writeYourMessageFirst: 'Write your message first.',

  typeWhatTheTaskIs: 'Type what the task is.',
  typeTheirNameFirst: 'Type their name first.',

  // Signing in
  tooMany: 'Too many tries in a short time. Please wait a minute, then try again.',
  sendCodeFailed: 'We could not send the code just now. Please try again in a moment.',
  invalidEmail: 'That email address does not look right. Please check it and try again.',
  captchaFailed: 'The security check did not pass. Please try it again.',
  codeFailed: 'That code did not work. Check the digits, or go back to ask for a new code.',
  sessionEnded: 'Your sign-in ended, so we signed you out to keep your account safe. Nothing was lost. Please sign in again.',
} as const;

/** The support note under a problem only we can fix, and the report flow. */
export const SUPPORT = {
  intro: 'We noticed an error on our side and we’ll look into it!',
  prompt: 'Press the button to send us the details.',
  openButton: 'Report problem',
  noteHint: 'Optional: tell us what you were doing. We send the details of the problem with it, and your name and email so we can reply.',
  noteLabel: 'What you were doing (optional)',
  sendButton: 'Send report',
  sending: 'Sending…',
  sent: 'Thank you. We got your report and will look into it. If you gave a note, we will reply to your email.',
  failedBefore: 'The report did not send. You can',
  failedLink: 'send it from your email app',
  failedAfter: () => `or write to ${site.supportEmail}.`,
} as const;

/** Fill {placeholders} in a wording from this file. */
export const fillCopy = (text: string, values: Record<string, string>) => text.replace(/\{(\w+)\}/g, (_, k: string) => values[k] ?? '');
