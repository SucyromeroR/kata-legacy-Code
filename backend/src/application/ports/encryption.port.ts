export interface EncryptionPort {
  decryptRequest(message: string): Promise<string>;
  encryptResponse(text: string, clientPublicKey: unknown): Promise<string>;
}
