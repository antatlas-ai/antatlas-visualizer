import { audit } from './audit.ts';

export interface Settings {
  name: string;
}

// This code runs only when a file loads this module at run time. An import of types only does not.
audit('settings loaded');
