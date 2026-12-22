import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { AccountsService } from "./accounts.service.js";
import { IdentityService } from "./identity.service.js";
import {
  credential,
  requireBrowserOrigin,
  type HttpHeaders,
} from "./credentials.js";

@Injectable()
export class CatalogEditorGuard implements CanActivate {
  constructor(
    private readonly identity: IdentityService,
    private readonly accounts: AccountsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<{ headers: HttpHeaders; method: string }>();
    const auth = credential(request.headers);
    if (auth.cookie && !["GET", "HEAD", "OPTIONS"].includes(request.method)) {
      requireBrowserOrigin(request.headers);
    }
    const user = await this.identity.verify(auth.value, auth.cookie);
    await this.accounts.requireCatalogEditor(user);
    return true;
  }
}
