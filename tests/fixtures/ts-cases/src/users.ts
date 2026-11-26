import { audit } from './audit.ts';

export class User {
  static count = countUsers();

  static {
    audit('users ready');
  }

  readonly name: string;

  constructor(name: string) {
    this.name = normalize(name);
  }
}

export class Admin extends User {}

function countUsers(): number {
  return 0;
}

function normalize(name: string): string {
  return name.trim();
}
