import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import type { DecodedIdToken } from "firebase-admin/auth";
import { AccountsService } from "../auth/accounts.service.js";
import { IdentityService } from "../auth/identity.service.js";
import {
  credential,
  requireBrowserOrigin,
  type HttpHeaders,
} from "../auth/credentials.js";

export interface ProviderRequest {
  headers: HttpHeaders;
  method: string;
  providerOwner?: DecodedIdToken;
}

@Injectable()
export class ProviderGuard implements CanActivate {
  constructor(
    private readonly identity: IdentityService,
    private readonly accounts: AccountsService,
  ) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<ProviderRequest>();
    const auth = credential(request.headers);
    if (auth.cookie && !["GET", "HEAD", "OPTIONS"].includes(request.method))
      requireBrowserOrigin(request.headers);
    const owner = await this.identity.verify(auth.value, auth.cookie);
    await this.accounts.requireActive(owner);
    request.providerOwner = owner;
    return true;
  }
}
