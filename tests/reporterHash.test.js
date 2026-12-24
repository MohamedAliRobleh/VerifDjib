import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeReporterHash } from '../lib/reporterHash.js';

function fakeReq({ ip, userAgent }) {
  return {
    headers: {
      'x-forwarded-for': ip,
      'user-agent': userAgent
    },
    socket: { remoteAddress: ip }
  };
}

test('la meme IP avec le meme user-agent donne la meme empreinte', () => {
  const a = computeReporterHash(fakeReq({ ip: '41.1.2.3', userAgent: 'UA-A' }));
  const b = computeReporterHash(fakeReq({ ip: '41.1.2.3', userAgent: 'UA-A' }));
  assert.equal(a, b);
});

// Le user-agent est entierement controle par le client : un seul attaquant peut en
// changer a chaque requete pour se faire passer pour plusieurs signaleurs distincts
// et contourner le seuil anti-abus (lib/store.js, CONFIRM_THRESHOLD). L'empreinte ne
// doit donc plus varier selon le user-agent.
test('la meme IP avec des user-agents differents donne la meme empreinte (anti-contournement)', () => {
  const a = computeReporterHash(fakeReq({ ip: '41.1.2.3', userAgent: 'UA-A' }));
  const b = computeReporterHash(fakeReq({ ip: '41.1.2.3', userAgent: 'UA-B' }));
  assert.equal(a, b, 'varier le user-agent ne doit pas produire un signaleur distinct');
});

test('des IP differentes donnent des empreintes differentes', () => {
  const a = computeReporterHash(fakeReq({ ip: '41.1.2.3', userAgent: 'UA-A' }));
  const b = computeReporterHash(fakeReq({ ip: '41.1.2.4', userAgent: 'UA-A' }));
  assert.notEqual(a, b);
});

test('un user-agent absent ne fait pas planter le calcul', () => {
  assert.doesNotThrow(() => computeReporterHash(fakeReq({ ip: '41.1.2.3', userAgent: undefined })));
});
