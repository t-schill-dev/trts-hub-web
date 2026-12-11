import type { InjectionKey } from 'vue';
import type { FilesApi } from './filesApi';

/** The Files list the Files screen shows. The client app provides none and uses the client's own list. */
export const FILES_SOURCE: InjectionKey<FilesApi> = Symbol('files-source');
