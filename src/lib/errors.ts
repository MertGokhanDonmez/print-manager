/** Kullanıcıya olduğu gibi gösterilebilecek iş kuralı hatası. */
export class UserError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UserError";
  }
}
