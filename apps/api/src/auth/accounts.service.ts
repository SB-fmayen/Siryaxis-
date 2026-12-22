import {
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import type { DecodedIdToken } from "firebase-admin/auth";
import { DatabaseService } from "../database/database.service.js";

export const TERMS = "demo-v1";
interface Account {
  role: "cliente";
  status: string;
  terms_version: string;
  logout_epoch: string;
}
@Injectable()
export class AccountsService {
  constructor(private readonly database: DatabaseService) {}
  private async query<T>(sql: string, parameters: string[]): Promise<T> {
    try {
      const db = await this.database.connect();
      return await db.query<T>(sql, parameters);
    } catch {
      throw new ServiceUnavailableException(
        "Servicio de cuentas no disponible",
      );
    }
  }
  async register(uid: string) {
    await this.query(
      "INSERT INTO siryaxis.client_account(uid, terms_version) VALUES ($1, $2) ON CONFLICT (uid) DO NOTHING",
      [uid, TERMS],
    );
  }
  async current(user: DecodedIdToken) {
    const [row] = await this.query<Account[]>(
      "SELECT role,status,terms_version,logout_epoch FROM siryaxis.client_account WHERE uid=$1",
      [user.uid],
    );
    if (!row || row.status !== "activa" || row.role !== "cliente")
      throw new ForbiddenException();
    if (user.auth_time <= Number(row.logout_epoch))
      throw new UnauthorizedException();
    return {
      role: row.role,
      termsVersion: row.terms_version,
      emailVerified: user.email_verified === true,
      phone502: /^\+502\d{8}$/.test(user.phone_number ?? ""),
    };
  }
  async endSessions(uid: string) {
    await this.query(
      "UPDATE siryaxis.client_account SET logout_epoch=GREATEST(logout_epoch, floor(extract(epoch from clock_timestamp()))::bigint) WHERE uid=$1",
      [uid],
    );
  }
}
