import {
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
  type OnModuleDestroy,
} from "@nestjs/common";
import { deleteApp, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type DecodedIdToken } from "firebase-admin/auth";

export const PROJECT = "demo-siryaxis";
export const DAY = 24 * 60 * 60 * 1000;
export function pilotEnabled(): boolean {
  const host = process.env.FIREBASE_AUTH_EMULATOR_HOST;
  if (!host) return false;
  if (
    !["development", "test"].includes(process.env.NODE_ENV ?? "") ||
    host !== "127.0.0.1:9099" ||
    [process.env.GCLOUD_PROJECT, process.env.GOOGLE_CLOUD_PROJECT].some(
      (id) => id && id !== PROJECT,
    )
  ) {
    throw new Error(
      "Configuración de identidad local incompatible con este entorno",
    );
  }
  return true;
}
@Injectable()
export class IdentityService implements OnModuleDestroy {
  private readonly app?: App;
  constructor() {
    if (pilotEnabled())
      this.app = initializeApp({ projectId: PROJECT }, "siryaxis-auth");
  }
  private get auth() {
    if (!this.app || !pilotEnabled())
      throw new ServiceUnavailableException("Identidad local no disponible");
    return getAuth(this.app);
  }
  async verify(value: string, cookie: boolean): Promise<DecodedIdToken> {
    const auth = this.auth;
    let token: DecodedIdToken;
    try {
      token = cookie
        ? await auth.verifySessionCookie(value, true)
        : await auth.verifyIdToken(value, true);
    } catch {
      throw new UnauthorizedException();
    }
    const issuer = cookie
      ? "https://session.firebase.google.com/"
      : "https://securetoken.google.com/";
    const now = Date.now() / 1000;
    if (
      token.iss !== issuer + PROJECT ||
      token.aud !== PROJECT ||
      !token.uid ||
      token.uid.length > 128 ||
      !Number.isFinite(token.exp) ||
      token.exp <= now ||
      !Number.isInteger(token.auth_time) ||
      token.auth_time > now
    )
      throw new UnauthorizedException();
    return token;
  }
  async session(idToken: string) {
    const auth = this.auth;
    try {
      return await auth.createSessionCookie(idToken, { expiresIn: DAY });
    } catch {
      throw new ServiceUnavailableException("No se pudo iniciar la sesión");
    }
  }
  async revoke(uid: string) {
    const auth = this.auth;
    try {
      await auth.revokeRefreshTokens(uid);
    } catch {
      throw new ServiceUnavailableException(
        "No se pudo confirmar la revocación",
      );
    }
  }
  async onModuleDestroy() {
    if (this.app) await deleteApp(this.app);
  }
}
