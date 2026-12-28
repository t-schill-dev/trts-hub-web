// Files (Phase 4). Three steps, same for the client and the owner:
//   1. ask the API for an upload link (it checks name, size and type)
//   2. send the file straight to private storage with that link
//   3. tell the API it arrived; the API checks size and content, then it shows as Ready
// Downloads work the same way: ask, get a link that works 5 minutes, open it.
import type { z } from 'zod';
import { api, ApiError } from './api';
import * as c from '../contract';

export type FileRecord = z.output<typeof c.fileRecord>;
export type OutstandingFile = z.output<typeof c.outstandingFile>;
export type DownloadEntry = z.output<typeof c.downloadLogResponse>['downloads'][number];
export type ClientLink = z.output<typeof c.clientLink>;

export interface FilesApi {
  list(): Promise<FileRecord[]>;
  /** The list plus the documents still asked for. Optional so a list-only source keeps working. */
  overview?(): Promise<{ files: FileRecord[]; outstanding: OutstandingFile[] }>;
  /** Upload one file; `onProgress` gets 0 to 1. Rejects with an ApiError whose code says what was wrong. */
  upload(file: File, options: { itemId?: string; folder?: 'from_owner' | 'signed'; purpose?: 'proposal' | 'signed_agreement' | 'invoice' }, onProgress: (p: number) => void): Promise<string | void>;
  /** A link that opens the file for 5 minutes. */
  downloadUrl(id: string): Promise<string>;
  remove?(id: string): Promise<void>;
  /** Give a file a new name (the client's own team's uploads). Answers with the name as saved: the ending stays. */
  rename?(id: string, name: string): Promise<string>;
  /** Links in Files (a shared folder, a video, a page), newest first. */
  links?(): Promise<ClientLink[]>;
  addLink?(title: string, url: string): Promise<ClientLink>;
  removeLink?(id: string): Promise<void>;
  /** The client team's own checklist of documents asked for. The owner never sees these ticks. */
  ticks?(): Promise<string[]>;
  setTick?(itemId: string, ticked: boolean): Promise<void>;
}

/** Send the bytes to the storage link. XMLHttpRequest, because fetch cannot report upload progress. */
export function putFile(url: string, file: File, contentType: string, onProgress: (p: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('Content-Type', contentType);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(e.loaded / e.total);
    };
    // Say which kind of failure it was, so a report from a phone says more than "did not finish".
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new ApiError(xhr.status, 'upload_refused')));
    xhr.onerror = () => reject(new ApiError(0, 'upload_connection_lost'));
    xhr.onabort = () => reject(new ApiError(0, 'upload_connection_lost'));
    try {
      xhr.send(file);
    } catch (e) {
      // The phone could not read the file at all (for example a video that is only in the cloud).
      console.error('upload: the browser could not read the file', e);
      reject(new ApiError(0, 'upload_file_unreadable'));
    }
  });
}

/** Name the step that failed, unless the API already gave a specific reason. */
async function step<T>(code: string, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (e) {
    if (e instanceof ApiError && e.code !== 'unknown_error' && e.code !== 'unexpected_response') throw e;
    console.error(`upload: ${code}`, e);
    throw new ApiError(e instanceof ApiError ? e.status : 0, code);
  }
}

function make(base: { list: string; start: string; complete: (id: string) => string; download: (id: string) => string }): FilesApi {
  return {
    async list() {
      return (await api(base.list, {}, c.filesResponse)).files;
    },
    async overview() {
      const r = await api(base.list, {}, c.filesResponse);
      return { files: r.files, outstanding: r.outstanding ?? [] };
    },
    async upload(file, options, onProgress) {
      const started = await step('upload_start_failed', () =>
        api(base.start, { method: 'POST', body: { name: file.name, size: file.size, ...options } }, c.startUploadResponse),
      );
      await putFile(started.uploadUrl, file, started.contentType, onProgress);
      await step('upload_check_failed', () => api(base.complete(started.documentId), { method: 'POST', body: {} }, c.okResponse));
      return started.documentId;
    },
    async downloadUrl(id) {
      return (await api(base.download(id), {}, c.downloadResponse)).url;
    },
  };
}

export const clientFiles: FilesApi = {
  ...make({
    list: '/me/files',
    start: '/me/files/upload',
    complete: (id) => `/me/files/${id}/complete`,
    download: (id) => `/me/files/${id}/download`,
  }),
  async remove(id) {
    await api(`/me/files/${id}`, { method: 'DELETE' }, c.okResponse);
  },
  async rename(id, name) {
    return (await api(`/me/files/${id}/name`, { method: 'PUT', body: { name } }, c.renameFileResponse)).name;
  },
  async links() {
    return (await api('/me/links', {}, c.linksResponse)).links;
  },
  async addLink(title, url) {
    return api('/me/links', { method: 'POST', body: { title, url } }, c.clientLink);
  },
  async removeLink(id) {
    await api(`/me/links/${id}`, { method: 'DELETE' }, c.okResponse);
  },
  async ticks() {
    return (await api('/me/ticks', {}, c.ticksResponse)).itemIds;
  },
  async setTick(itemId, ticked) {
    await api(`/me/ticks/${itemId}`, { method: 'PUT', body: { ticked } }, c.okResponse);
  },
};

export function adminFiles(organizationId: string): FilesApi {
  return {
    ...make({
      list: `/admin/organizations/${organizationId}/files`,
      start: `/admin/organizations/${organizationId}/files/upload`,
      complete: (id) => `/admin/files/${id}/complete`,
      download: (id) => `/admin/files/${id}/download`,
    }),
    async remove(id) {
      await api(`/admin/files/${id}`, { method: 'DELETE' }, c.okResponse);
    },
    async links() {
      return (await api(`/admin/organizations/${organizationId}/links`, {}, c.linksResponse)).links;
    },
    async removeLink(id) {
      await api(`/admin/links/${id}`, { method: 'DELETE' }, c.okResponse);
    },
  };
}

export const adminDownloadLog = async (organizationId: string): Promise<DownloadEntry[]> =>
  (await api(`/admin/organizations/${organizationId}/downloads`, {}, c.downloadLogResponse)).downloads;

export const clientProposal = async () => (await api('/me/proposal', {}, c.proposalResponse)).proposal;
export const clientDownloadUrl = (id: string) => clientFiles.downloadUrl(id);
