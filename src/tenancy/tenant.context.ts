// src/tenancy/tenant.context.ts
import { Injectable, Scope } from '@nestjs/common';
import { AsyncLocalStorage } from 'async_hooks';

@Injectable({ scope: Scope.REQUEST })
export class TenantContext {
  private static als = new AsyncLocalStorage<string>();

  static run<T>(tenantId: string, fn: () => T): T {
    return TenantContext.als.run(tenantId, fn);
  }

  get tenantId(): string {
    const id = TenantContext.als.getStore();
    if (!id) throw new Error('Tenant context not set');
    return id;
  }
}