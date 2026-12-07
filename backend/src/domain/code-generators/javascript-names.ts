const RESERVED = new Set(
  `abstract arguments async await boolean break byte case catch char class const continue debugger default delete do double
  else enum eval export extends false final finally float for function get goto if implements import in instanceof int
  interface let long native new null of package private protected public return set short static super switch synchronized
  this throw throws transient true try typeof undefined var void volatile while with yield logger require module exports`
    .trim()
    .split(/\s+/),
);

/** Convierte nombres COBOL en nombres JavaScript válidos y sin colisiones. */
export class JavaScriptNames {
  private readonly names = new Map<string, string>();
  private readonly used = new Set<string>();

  get(cobolName: string): string {
    const known = this.names.get(cobolName);
    if (known) return known;

    let name = cobolName
      .toLowerCase()
      .split(/[-_]/)
      .filter(Boolean)
      .map((word, i) => (i === 0 ? word : word[0]!.toUpperCase() + word.slice(1)))
      .join('');
    if (/^\d/.test(name)) name = `_${name}`;
    while (RESERVED.has(name) || this.used.has(name)) name += '_';

    this.names.set(cobolName, name);
    this.used.add(name);
    return name;
  }
}
