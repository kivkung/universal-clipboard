// Dedicated ports for this app so they do not collide with common dev servers
// (3000/3001). The Hub binds TCP_PORT but falls back to an OS-assigned free port
// if it is busy (see hub.js); the real port is announced via discovery/invitations.
// DISCOVERY_PORT is a fixed shared constant both peers must agree on for UDP discovery.
export const TCP_PORT = 47010;
export const DISCOVERY_PORT = 47011;
export const PROTOCOL = 'ucp/2';
export const CHUNK_SIZE = 64 * 1024;
export const MAX_FRAME_SIZE = 2 * 1024 * 1024;
export const MAX_IMAGE_SIZE = 32 * 1024 * 1024;
export const MAX_FILE_SIZE = 10 * 1024 ** 3;
