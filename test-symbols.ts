// Sample module to verify the auto-commit hook extracts real symbols.
import type { Request, Response } from 'express';

export class UserService {
  async login(req: Request): Promise<{ token: string }> {
    const validated = await this.validateCredentials(req);
    return { token: this.signToken(validated.id) };
  }

  async signOut(userId: string): Promise<void> {
    await this.sessions.invalidate(userId);
  }

  private async validateCredentials(req: Request): Promise<{ id: string }> {
    if (!req.body.email || !req.body.password) {
      throw new Error('missing credentials');
    }
    return { id: 'u_' + req.body.email };
  }

  private signToken(id: string): string {
    return Buffer.from(id).toString('base64');
  }
}

export async function handleRateLimit(
  req: Request,
  res: Response
): Promise<void> {
  const limit = await store.get(req.ip);
  if (limit > 100) {
    res.status(429).send('rate limited');
  }
}

interface AuthPayload {
  sub: string;
  exp: number;
}

const sessions = new Map<string, { id: string }>();
export const store = {
  async get(key: string): Promise<number> {
    return 0;
  },
};
