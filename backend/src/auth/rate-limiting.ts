// src/auth/rate-limiting.ts - PROPERLY FIXED VERSION
import rateLimit from 'express-rate-limit';
import { logger } from '../utils/logger';
import { SecurityConfig } from './security';

// Import the ipKeyGenerator helper to properly handle IPv6 addresses
const { ipKeyGenerator } = require('express-rate-limit');

const ANONYMOUS_GRAPHQL_LIMIT = 100;
const SIGNED_IN_GRAPHQL_LIMIT = 300;

// Who made a request, for limiting only: the account in a correctly signed, unexpired token, plus
// the token's session version and password fingerprint. Many phones can share one public address,
// so counting signed-in users by address would let a crowd on one mobile network use up each
// other's allowance. The version and fingerprint keep a token the server no longer accepts (the
// owner signed out other sessions or changed the password) from spending the owner's current
// allowance. A token that does not verify counts as no account, so a forged one gets neither a
// bigger allowance nor a bucket of its own. Each request's token is checked once.
const identities = new WeakMap<object, string | null>();

function signedInKey(req: { headers: Record<string, unknown> }): string | null {
  const known = identities.get(req);
  if (known !== undefined) return known;

  let key: string | null = null;
  const header = req.headers.authorization;
  if (typeof header === 'string' && header.startsWith('Bearer ')) {
    try {
      const { userId, pwf, sv } = SecurityConfig.verifyToken(header.slice('Bearer '.length));
      key = `user:${userId}:${pwf ?? ''}:${sv ?? 0}`;
    } catch {
      key = null;
    }
  }
  identities.set(req, key);
  return key;
}

export class RateLimitService {
  static getAuthLimiter() {
    return rateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 5, // Limit each IP to 5 requests per windowMs
      message: 'Too many authentication attempts, please try again later.',
      standardHeaders: true,
      legacyHeaders: false,
    });
  }

  static getGeneralLimiter() {
    return rateLimit({
      windowMs: 1 * 60 * 1000, // 1 minute
      max: 60, // Limit each IP to 60 requests per minute
      message: 'Too many requests, please try again later.',
      standardHeaders: true,
      legacyHeaders: false,
    });
  }

  static getGraphQLLimiter() {
    return rateLimit({
      windowMs: 1 * 60 * 1000, // 1 minute
      // 300 requests a minute per signed-in account (several screens poll for progress), 100 per
      // network address for everyone else.
      limit: (req) => (signedInKey(req) ? SIGNED_IN_GRAPHQL_LIMIT : ANONYMOUS_GRAPHQL_LIMIT),
      message: 'Too many GraphQL requests, please try again later.',
      standardHeaders: true,
      legacyHeaders: false,
      keyGenerator: (req) => {
        const accountKey = signedInKey(req);
        if (accountKey) return accountKey;
        // ipKeyGenerator takes the address text (and groups IPv6 by network). Handing it the whole
        // request returned the request object itself as the key, so every request got a bucket of
        // its own and nothing was ever limited.
        return ipKeyGenerator(req.ip ?? '');
      },
    });
  }

  // Remove Redis-related methods if not using Redis
  static initializeRedis() {
    logger.debug('[rate-limit] using memory store');
  }

  static async shutdown() {
    logger.debug('[rate-limit] shut down');
  }
}