/// <reference types="vite/client" />
declare module '*.vue' {
  import type { DefineComponent } from 'vue';
  const component: DefineComponent<object, object, unknown>;
  export default component;
}

interface ImportMetaEnv {
  readonly VITE_BRAND_NAME: string;
  readonly VITE_OWNER_NAME: string;
  readonly VITE_REPLY_BUSINESS_DAYS: string;
  readonly VITE_TIME_ZONE: string;
  readonly VITE_PORTAL_VARIANT: string;
}
