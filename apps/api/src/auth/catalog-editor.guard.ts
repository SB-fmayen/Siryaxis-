import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { AccountsService } from "./accounts.service.js";
import { IdentityService } from "./identity.service.js";
import type { DecodedIdToken } from "firebase-admin/auth";
import {
  credential,
  requireBrowserOrigin,
  type HttpHeaders,
} from "./credentials.js";

export interface CatalogEditorRequest {
  headers: HttpHeaders;
  method: string;
  catalogEditor?: DecodedIdToken;
}

@Injectable()
export class CatalogEditorGuard implements CanActivate {
  constructor(
    private readonly identity: IdentityService,
    private readonly accounts: AccountsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<CatalogEditorRequest>();
    const auth = credential(request.headers);
    if (auth.cookie && !["GET", "HEAD", "OPTIONS"].includes(request.method)) {
      requireBrowserOrigin(request.headers);
    }
    const user = await this.identity.verify(auth.value, auth.cookie);
    await this.accounts.requireCatalogEditor(user);
    request.catalogEditor = user;
    return true;
  }
}
