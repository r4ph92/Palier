import type { FastifyReply, FastifyRequest, onRequestAsyncHookHandler } from 'fastify';
import { LOCAL_HOSTS } from '../config/localHosts.ts';
import { handleNotFound } from './handleNotFound.ts';

const LOOPBACK_IPV6 = '::1';
const IPV4_MAPPED_PREFIX = '::ffff:';
const LOOPBACK_IPV4 = /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/;
const HOST_WITH_OPTIONAL_PORT = /^(\[[^\]]*\]|[^:[\]]*)(:\d*)?$/;

// Test-only routes answer only this machine: anyone else, or a page that rebinds its own name to 127.0.0.1, gets the unknown-route 404.
export function requireLocalRequest(): onRequestAsyncHookHandler {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    if (!isLocalRequest(request)) {
      return handleNotFound(request, reply);
    }
  };
}

// The TCP peer, never request.ip: X-Forwarded-For must not count even if trustProxy is turned on later.
function isLocalRequest(request: FastifyRequest): boolean {
  return isLoopbackAddress(request.socket.remoteAddress) && isLocalHostHeader(request.headers.host);
}

export function isLoopbackAddress(address: string | undefined): boolean {
  if (address === undefined) {
    return false;
  }
  const unmapped = address.toLowerCase().startsWith(IPV4_MAPPED_PREFIX) ? address.slice(IPV4_MAPPED_PREFIX.length) : address;
  return unmapped === LOOPBACK_IPV6 || LOOPBACK_IPV4.test(unmapped);
}

// The port is ignored: the API may listen on any of them.
export function isLocalHostHeader(host: string | undefined): boolean {
  const hostname = host === undefined ? undefined : HOST_WITH_OPTIONAL_PORT.exec(host)?.[1];
  return hostname !== undefined && LOCAL_HOSTS.has(hostname.toLowerCase());
}
