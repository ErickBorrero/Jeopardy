// Phones that can't reach the TV directly need a relay. On the game night of 2026-12-24 that happened again and again.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { CLOCK, closeAll, pass, show } from './play.jsx';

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

  it('the one that’s set up in Netlify doesn’t change these checks', () => {
    expect(Object.keys(process.env).filter((key) => key.startsWith('VITE_'))).toEqual([]);
  });

  it('isn’t there when nobody set one up', async () => {
    const peer = await load({});
    await peer.loadRelay();
    expect(peer.wantsRelay).toBe(false);
    expect(servers(peer)).toEqual([]);
  });

  it('works with a login, however its address was copied', async () => {
    for (const address of ['relay1.expressturn.com', ' relay1.expressturn.com:3478 ', 'turn:relay1.expressturn.com:3478?transport=udp']) {
      const peer = await load({ VITE_TURN_SERVER: address, VITE_TURN_USERNAME: 'fam ', VITE_TURN_PASSWORD: 'word' });
      expect(peer.wantsRelay).toBe(true);
      expect(servers(peer)).toEqual([{ urls: ['turn:relay1.expressturn.com:3478?transport=udp', 'turn:relay1.expressturn.com:3478?transport=tcp'], username: 'fam', credential: 'word' }]);
    }
  });

  it('works with an address that gives out the logins', async () => {
    const theirs = [{ urls: 'stun:stun.relay.metered.ca:80' }, { urls: 'turn:global.relay.metered.ca:80', username: 'u', credential: 'c' }];
    const peer = await load({ VITE_TURN_CREDENTIALS_URL: 'https://family.metered.live/api/v1/turn/credentials?apiKey=k' });
    globalThis.fetch = vi.fn(async () => ({ ok: true, json: async () => theirs }));
    await peer.loadRelay();
    expect(peer.wantsRelay).toBe(true);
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
    expect(servers(peer)).toEqual([]);
  });

  describe('the 📱 panel tells whether it works', () => {
    // works: the relay gives this browser a way in.
    const panel = async (works, settings = { VITE_TURN_SERVER: 'free.expressturn.com:3478', VITE_TURN_USERNAME: 'fam', VITE_TURN_PASSWORD: 'word' }) => {
      const asked = [];
      vi.stubGlobal('RTCPeerConnection', class {
        constructor(options) {
          asked.push(options);
        }
        createDataChannel() {}
        async setLocalDescription() {
          if (works) setTimeout(() => this.onicecandidate({ candidate: { candidate: 'candidate:1 1 udp 1 1.2.3.4 5 typ relay' } }), 5);
        }
        close() {}
      });
      await load(settings);
      const { default: Connections } = await import('../shared/components/Connections.jsx');
      vi.useFakeTimers({ toFake: CLOCK });
      const tv = show(createElement(Connections));
      await pass(20);
      const box = tv.box.querySelector('details');
      box.open = true;
      box.dispatchEvent(new Event('toggle'));
      await pass(9000);
      return { text: tv.text(), asked };
    };
    afterEach(async () => {
      vi.useRealTimers();
      await closeAll();
      vi.unstubAllGlobals();
    });

    it('it does', async () => {
      const { text, asked } = await panel(true);
      expect(text).toContain('The relay 🟢 works');
      // Only through the relay, or it would say so without one.
      expect(asked).toEqual([{ iceTransportPolicy: 'relay', iceServers: [expect.objectContaining({ username: 'fam', credential: 'word' })] }]);
    });
    it('it doesn’t', async () => {
      expect((await panel(false)).text).toContain('The relay 🔴 doesn\'t answer');
    });
    it('a login is missing', async () => {
      const { text, asked } = await panel(true, { VITE_TURN_SERVER: 'free.expressturn.com:3478' });
      expect(text).toContain('The relay 🔴 doesn\'t answer');
      expect(asked).toEqual([]);
    });
    it('nobody set one up', async () => {
      const { text } = await panel(true, {});
      expect(text).toContain('This computer');
      expect(text).not.toContain('The relay');
    });
  });
});
