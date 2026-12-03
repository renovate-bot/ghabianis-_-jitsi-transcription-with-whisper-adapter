import { Injectable } from '@nestjs/common';
import { createHmac } from 'node:crypto';

interface JitsiTokenPayload {
  room: string;
  userId: string;
  moderator: boolean;
  tenantId: string;
}

@Injectable()
export class JitsiTokenService {
  generate(payload: JitsiTokenPayload): { token: string; expiresAt: string } {
    const appId = process.env.JITSI_JWT_APP_ID;
    const secret = process.env.JITSI_JWT_APP_SECRET;
    const domain = process.env.JITSI_DOMAIN;
    if (!appId || !secret || !domain) {
      throw new Error('JITSI_JWT_APP_ID, JITSI_JWT_APP_SECRET, and JITSI_DOMAIN are required');
    }

    const now = Math.floor(Date.now() / 1000);
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const configuredTtl = Number(process.env.JITSI_JWT_TTL_SECONDS ?? 86400);
    const ttlSeconds = Number.isFinite(configuredTtl) && configuredTtl >= 60
      ? Math.floor(configuredTtl)
      : 86400;
    const expiresAt = now + ttlSeconds;
    const unsigned = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({
      aud: 'jitsi',
      iss: appId,
      sub: domain,
      room: payload.room,
      iat: now,
      nbf: now,
      exp: expiresAt,
      context: {
        user: { id: payload.userId, name: payload.userId, moderator: payload.moderator },
        tenantId: payload.tenantId,
      },
    })}`;
    const signature = createHmac('sha256', secret).update(unsigned).digest('base64url');
    return {
      token: `${unsigned}.${signature}`,
      expiresAt: new Date(expiresAt * 1000).toISOString(),
    };
  }
}
