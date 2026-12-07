import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { COPYRIGHT_TERMS_VERSION } from '@aurawall/shared';
import { createApp } from '../app.js';

function createMinimalGifBytes(): Uint8Array {
  return new Uint8Array([
    0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00, 0x01, 0x00, 0x80, 0x00, 0x00, 0xff, 0xff,
    0xff, 0x00, 0x00, 0x00, 0x2c, 0x00, 0x00, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0x02,
    0x02, 0x44, 0x01, 0x00, 0x3b,
  ]);
}

function createMinimalMp4Bytes(): Uint8Array {
  return new Uint8Array([
    0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d, 0x00, 0x00, 0x02,
    0x00, 0x69, 0x73, 0x6f, 0x6d, 0x69, 0x73, 0x6f, 0x32, 0x00, 0x00, 0x00, 0x08, 0x6d, 0x64,
    0x61, 0x74,
  ]);
}

describe('AuraWall Community API', () => {
  let tempDir: string;
  let baseUrl: string;
  let closeServer: () => Promise<void>;

  beforeAll(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aurawall-api-test-'));
    const { app, repo } = createApp({
      dataDir: tempDir,
      maxUploadBytes: 5 * 1024 * 1024,
      adminApiKey: 'test-admin-secret',
    });
    const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const address = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
    closeServer = () =>
      new Promise<void>((resolve) => {
        server.close(() => {
          repo.close();
          resolve();
        });
      });
  });

  afterAll(async () => {
    await closeServer();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('responde raiz, healthcheck e termos de direitos autorais', async () => {
    const rootRes = await fetch(`${baseUrl}/`);
    expect(rootRes.status).toBe(200);
    const rootData = (await rootRes.json()) as { ok: boolean; health: string };
    expect(rootData.ok).toBe(true);
    expect(rootData.health).toBe('/api/health');

    const healthRes = await fetch(`${baseUrl}/api/health`);
    expect(healthRes.status).toBe(200);
    const health = (await healthRes.json()) as { ok: boolean };
    expect(health.ok).toBe(true);

    const termsRes = await fetch(`${baseUrl}/api/terms/copyright`);
    expect(termsRes.status).toBe(200);
    const terms = (await termsRes.json()) as { version: string; text: string };
    expect(terms.version).toBe(COPYRIGHT_TERMS_VERSION);
    expect(terms.text.length).toBeGreaterThan(100);
  });

  it('rejeita upload sem nome obrigatório, sem aceite de direitos autorais ou arquivo inválido', async () => {
    const gifBlob = new Blob([createMinimalGifBytes()], { type: 'image/gif' });

    const noName = new FormData();
    noName.append('file', gifBlob, 'test.gif');
    noName.append('copyrightAccepted', 'true');
    noName.append('copyrightTermsVersion', COPYRIGHT_TERMS_VERSION);
    const res1 = await fetch(`${baseUrl}/api/wallpapers`, { method: 'POST', body: noName });
    expect(res1.status).toBe(400);

    const noTerms = new FormData();
    noTerms.append('file', gifBlob, 'test.gif');
    noTerms.append('name', 'Sem Termos');
    noTerms.append('copyrightAccepted', 'false');
    noTerms.append('copyrightTermsVersion', COPYRIGHT_TERMS_VERSION);
    const res2 = await fetch(`${baseUrl}/api/wallpapers`, { method: 'POST', body: noTerms });
    expect(res2.status).toBe(400);

    const fakeFile = new FormData();
    fakeFile.append('file', new Blob(['texto-falso-nao-e-video'], { type: 'video/mp4' }), 'fake.mp4');
    fakeFile.append('name', 'Arquivo Falso');
    fakeFile.append('copyrightAccepted', 'true');
    fakeFile.append('copyrightTermsVersion', COPYRIGHT_TERMS_VERSION);
    const res3 = await fetch(`${baseUrl}/api/wallpapers`, { method: 'POST', body: fakeFile });
    expect(res3.status).toBe(400);
  });

  it('publica GIF com descrição/tags opcionais e MP4 apenas com nome obrigatório, depois busca, baixa e denuncia', async () => {
    const gifForm = new FormData();
    gifForm.append('file', new Blob([createMinimalGifBytes()], { type: 'image/gif' }), 'neon.gif');
    gifForm.append('name', 'Horizonte Neon');
    gifForm.append('description', 'Paisagem synthwave em loop');
    gifForm.append('tags', 'synthwave, neon, loop');
    gifForm.append('authorName', 'CriadorTeste');
    gifForm.append('recommendedPlaybackMode', 'boomerang');
    gifForm.append('copyrightAccepted', 'true');
    gifForm.append('copyrightTermsVersion', COPYRIGHT_TERMS_VERSION);

    const gifUploadRes = await fetch(`${baseUrl}/api/wallpapers`, {
      method: 'POST',
      body: gifForm,
    });
    expect(gifUploadRes.status).toBe(201);
    const gifDto = (await gifUploadRes.json()) as {
      id: string;
      name: string;
      tags: string[];
      mediaType: string;
      recommendedPlaybackMode: string;
    };
    expect(gifDto.name).toBe('Horizonte Neon');
    expect(gifDto.tags).toEqual(['synthwave', 'neon', 'loop']);
    expect(gifDto.mediaType).toBe('gif');
    expect(gifDto.recommendedPlaybackMode).toBe('boomerang');

    const mp4Form = new FormData();
    mp4Form.append('file', new Blob([createMinimalMp4Bytes()], { type: 'video/mp4' }), 'chuva.mp4');
    mp4Form.append('name', 'Chuva Minimalista');
    mp4Form.append('copyrightAccepted', 'true');
    mp4Form.append('copyrightTermsVersion', COPYRIGHT_TERMS_VERSION);

    const mp4UploadRes = await fetch(`${baseUrl}/api/wallpapers`, {
      method: 'POST',
      body: mp4Form,
    });
    expect(mp4UploadRes.status).toBe(201);
    const mp4Dto = (await mp4UploadRes.json()) as {
      id: string;
      description: string | null;
      tags: string[];
      mediaType: string;
    };
    expect(mp4Dto.description).toBeNull();
    expect(mp4Dto.tags).toEqual([]);
    expect(mp4Dto.mediaType).toBe('video');

    // Busca por tag
    const listRes = await fetch(`${baseUrl}/api/wallpapers?tag=synthwave`);
    const listData = (await listRes.json()) as { total: number; items: Array<{ id: string }> };
    expect(listData.total).toBe(1);
    expect(listData.items[0].id).toBe(gifDto.id);

    // Streaming com Range
    const rangeRes = await fetch(`${baseUrl}/api/wallpapers/${mp4Dto.id}/media`, {
      headers: { Range: 'bytes=0-7' },
    });
    expect(rangeRes.status).toBe(206);
    expect(rangeRes.headers.get('content-range')).toMatch(/^bytes 0-7\//);

    // Incremento de download e like
    const dlRes = await fetch(`${baseUrl}/api/wallpapers/${gifDto.id}/download`, { method: 'POST' });
    expect(dlRes.status).toBe(200);
    const dlData = (await dlRes.json()) as { downloadsCount: number };
    expect(dlData.downloadsCount).toBe(1);

    // Curtida única por cliente com toggle (curtir / descurtir)
    const likeRes1 = await fetch(`${baseUrl}/api/wallpapers/${gifDto.id}/like`, {
      method: 'POST',
      headers: { 'x-client-id': 'client-a-uuid' },
    });
    expect(likeRes1.status).toBe(200);
    const likeData1 = (await likeRes1.json()) as { likesCount: number; likedByMe?: boolean };
    expect(likeData1.likesCount).toBe(1);
    expect(likeData1.likedByMe).toBe(true);

    const likeRes2 = await fetch(`${baseUrl}/api/wallpapers/${gifDto.id}/like`, {
      method: 'POST',
      headers: { 'x-client-id': 'client-b-uuid' },
    });
    expect(likeRes2.status).toBe(200);
    const likeData2 = (await likeRes2.json()) as { likesCount: number; likedByMe?: boolean };
    expect(likeData2.likesCount).toBe(2);
    expect(likeData2.likedByMe).toBe(true);

    // Clicar novamente com client-a descurte
    const unlikeRes = await fetch(`${baseUrl}/api/wallpapers/${gifDto.id}/like`, {
      method: 'POST',
      headers: { 'x-client-id': 'client-a-uuid' },
    });
    expect(unlikeRes.status).toBe(200);
    const unlikeData = (await unlikeRes.json()) as { likesCount: number; likedByMe?: boolean };
    expect(unlikeData.likesCount).toBe(1);
    expect(unlikeData.likedByMe).toBe(false);

    // Listagem reflete likedByMe por cliente
    const listClientB = await fetch(`${baseUrl}/api/wallpapers?tag=synthwave`, {
      headers: { 'x-client-id': 'client-b-uuid' },
    });
    const listBData = (await listClientB.json()) as {
      items: Array<{ likedByMe?: boolean; likesCount: number }>;
    };
    expect(listBData.items[0].likesCount).toBe(1);
    expect(listBData.items[0].likedByMe).toBe(true);

    const listClientA = await fetch(`${baseUrl}/api/wallpapers?tag=synthwave`, {
      headers: { 'x-client-id': 'client-a-uuid' },
    });
    const listAData = (await listClientA.json()) as {
      items: Array<{ likedByMe?: boolean }>;
    };
    expect(listAData.items[0].likedByMe).toBe(false);

    // Denúncia de direitos autorais
    const reportRes = await fetch(`${baseUrl}/api/wallpapers/${gifDto.id}/report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Direitos autorais', details: 'Teste de denúncia' }),
    });
    expect(reportRes.status).toBe(201);

    // Anúncios ativos
    const adsRes = await fetch(`${baseUrl}/api/ads/placements`);
    expect(adsRes.status).toBe(200);
    const ads = (await adsRes.json()) as { items: unknown[] };
    expect(ads.items.length).toBeGreaterThan(0);
  });

  it('protege rotas admin e permite listar denúncias e remover wallpaper', async () => {
    const uploadForm = new FormData();
    uploadForm.append('file', new Blob([createMinimalGifBytes()], { type: 'image/gif' }), 'mod.gif');
    uploadForm.append('name', 'Para Moderação');
    uploadForm.append('copyrightAccepted', 'true');
    uploadForm.append('copyrightTermsVersion', COPYRIGHT_TERMS_VERSION);

    const uploadRes = await fetch(`${baseUrl}/api/wallpapers`, {
      method: 'POST',
      body: uploadForm,
    });
    expect(uploadRes.status).toBe(201);
    const created = (await uploadRes.json()) as { id: string };

    const reportRes = await fetch(`${baseUrl}/api/wallpapers/${created.id}/report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'DMCA', details: 'Conteúdo denunciado no teste' }),
    });
    expect(reportRes.status).toBe(201);

    const noKeyRes = await fetch(`${baseUrl}/api/admin/reports`);
    expect(noKeyRes.status).toBe(401);

    const wrongKeyRes = await fetch(`${baseUrl}/api/admin/reports`, {
      headers: { 'x-admin-key': 'wrong-secret' },
    });
    expect(wrongKeyRes.status).toBe(401);

    const reportsRes = await fetch(`${baseUrl}/api/admin/reports`, {
      headers: { 'x-admin-key': 'test-admin-secret' },
    });
    expect(reportsRes.status).toBe(200);
    const reportsBody = (await reportsRes.json()) as {
      items: Array<{ wallpaper_id: string; reason: string }>;
    };
    expect(reportsBody.items.some((r) => r.wallpaper_id === created.id && r.reason === 'DMCA')).toBe(
      true
    );

    const delRes = await fetch(`${baseUrl}/api/admin/wallpapers/${created.id}`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer test-admin-secret' },
    });
    expect(delRes.status).toBe(200);

    const afterDelGet = await fetch(`${baseUrl}/api/wallpapers/${created.id}`);
    expect(afterDelGet.status).toBe(404);
  });
});
