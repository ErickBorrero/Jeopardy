// Phones that can't reach the TV directly need a relay. On the game night of 2026-12-24 that happened again and again.
import { afterEach, describe, expect, it, vi } from 'vitest';

describe('a relay for phones that can’t reach the TV', () => {
  const load = async (settings) => {
    Object.entries(settings).forEach(([k, v]) => vi.stubEnv(k, v));
    vi.resetModules();
    return import('../shared/phones/peer.js');
  };
  const servers = ({ Peer }) => new Peer().options.config.iceServers.filter((s) => s.username);
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it('isn’t there when nobody set one up', async () => {
    const peer = await load({});
    await peer.loadRelay();
    expect(peer.hasRelay()).toBe(false);
    expect(servers(peer)).toEqual([]);
  });

  it('works with a login, however its address was copied', async () => {
    for (const address of ['relay1.expressturn.com', ' relay1.expressturn.com:3478 ', 'turn:relay1.expressturn.com:3478?transport=udp']) {
      const peer = await load({ VITE_TURN_SERVER: address, VITE_TURN_USERNAME: 'fam ', VITE_TURN_PASSWORD: 'word' });
      expect(peer.hasRelay()).toBe(true);
      expect(servers(peer)).toEqual([{ urls: ['turn:relay1.expressturn.com:3478?transport=udp', 'turn:relay1.expressturn.com:3478?transport=tcp'], username: 'fam', credential: 'word' }]);
    }
  });

  it('works with an address that gives out the logins', async () => {
    const theirs = [{ urls: 'stun:stun.relay.metered.ca:80' }, { urls: 'turn:global.relay.metered.ca:80', username: 'u', credential: 'c' }];
    const peer = await load({ VITE_TURN_CREDENTIALS_URL: 'https://family.metered.live/api/v1/turn/credentials?apiKey=k' });
    globalThis.fetch = vi.fn(async () => ({ ok: true, json: async () => theirs }));
    await peer.loadRelay();
    expect(peer.hasRelay()).toBe(true);
    expect(servers(peer)).toEqual([theirs[1]]);
  });

  it('nobody waits for an address that doesn’t answer', async () => {
    const peer = await load({ VITE_TURN_CREDENTIALS_URL: 'https://family.metered.live/api/v1/turn/credentials?apiKey=k' });
    globalThis.fetch = () => new Promise(() => {});
    vi.useFakeTimers();
    const done = vi.fn();
    peer.loadRelay().then(done);
    await vi.advanceTimersByTimeAsync(5000);
    expect(done).toHaveBeenCalled();
    expect(peer.hasRelay()).toBe(false);
  });
});
