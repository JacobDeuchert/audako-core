import { describe, expect, it } from 'vitest';
import { ProcessImageHttpService } from '../../lib/services/process-image-http.service.js';
import { stubContext } from './api-context-stub.js';

function createService(version: '4.23.0' | '5.0.0') {
  const { ctx, request } = stubContext(version);
  request.mockResolvedValue({ status: 200, data: '<svg/>', headers: {} });
  return { service: new ProcessImageHttpService(ctx), request: request };
}

describe('ProcessImageHttpService.uploadProcessImage', () => {
  const stored = {
    Id: 'p1',
    GroupId: 'g1',
    ChangedOn: '2026-12-01T08:49:02.632Z',
    CreatedOn: '2026-12-01T08:44:12.070Z',
    CreatedBy: 'u1',
    ImageFile: { Value: 'File(old)', OOAttributes: null },
  };
  const warning = { InstanceId: 'i1', BlockKey: 'pump', BlockId: null, Code: 'BlockUnavailable', Parameter: null };

  function stubV5() {
    const { ctx, request } = stubContext('5.0.0');
    request
      .mockResolvedValueOnce({ status: 200, data: stored, headers: {} })
      .mockResolvedValueOnce({ status: 200, data: { FileId: 'staged', Warnings: [warning] }, headers: {} })
      .mockResolvedValueOnce({ status: 200, data: { Root: stored, Ids: {} }, headers: {} });
    return { service: new ProcessImageHttpService(ctx), request: request };
  }

  async function decompress(body: ArrayBuffer): Promise<string> {
    return new Response(new Blob([body]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  }

  it('sends the SVG uncompressed through the rendering route on v4', async () => {
    const { service, request } = createService('4.23.0');

    await expect(service.uploadProcessImage('p1', '<svg/>', 'plant.svg')).resolves.toEqual([]);

    expect(request).toHaveBeenCalledTimes(1);
    const config = request.mock.calls[0][0];
    expect(config.method).toBe('PUT');
    expect(config.url).toBe('https://host/api/structure/processimagerender/upload/p1');
    expect(config.headers).toBeUndefined();
    const file = (config.data as FormData).get('file') as File;
    expect(file.name).toBe('plant.svg');
    expect(file.type).toBe('image/svg+xml');
    expect(await file.text()).toBe('<svg/>');
  });

  it('stages the SVG gzip-compressed in the image group on v5', async () => {
    const { service, request } = stubV5();

    await service.uploadProcessImage('p1', '<svg/>', 'plant.svg');

    const stage = request.mock.calls[1][0];
    expect(stage.method).toBe('POST');
    expect(stage.url).toBe('https://host/api/v1/structure/process-image-rendering/staged-images');
    expect(stage.headers['Content-Encoding']).toBe('gzip');
    const form = await new Response(await decompress(stage.data), {
      headers: { 'Content-Type': stage.headers['Content-Type'] },
    }).formData();
    const file = form.get('file') as File;
    expect(file.name).toBe('plant.svg');
    expect(file.type).toBe('image/svg+xml');
    expect(await file.text()).toBe('<svg/>');
    expect(form.get('groupId')).toBe('g1');
  });

  it('saves the staged file as the image file with a change set on v5', async () => {
    const { service, request } = stubV5();

    await expect(service.uploadProcessImage('p1', '<svg/>')).resolves.toEqual([warning]);

    expect(request.mock.calls[0][0]).toMatchObject({
      method: 'GET',
      url: 'https://host/api/v1/structure/process-images/p1',
    });
    const save = request.mock.calls[2][0];
    expect(save.method).toBe('POST');
    expect(save.url).toBe('https://host/api/v1/structure/process-images/change-sets');
    expect(save.data).toEqual({
      Root: {
        Id: 'p1',
        GroupId: 'g1',
        ChangedOn: '2026-12-01T08:49:02.632Z',
        ImageFile: { Value: 'File(staged)', OOAttributes: null },
      },
      Children: [],
      Deletes: [],
    });
  });
});

describe('ProcessImageHttpService.getProcessImageSvg', () => {
  it('reads the generic entity file on v4', async () => {
    const { service, request } = createService('4.23.0');

    await expect(service.getProcessImageSvg('p1')).resolves.toBe('<svg/>');

    const config = request.mock.calls[0][0];
    expect(config.method).toBe('GET');
    expect(config.url).toBe('https://host/api/structure/scada/ProcessImage/p1/file/image');
    expect(config.responseType).toBe('text');
  });

  it('reads the native process image route on v5', async () => {
    const { service, request } = createService('5.0.0');

    await expect(service.getProcessImageSvg('p1')).resolves.toBe('<svg/>');

    expect(request.mock.calls[0][0].url).toBe('https://host/api/v1/structure/process-images/p1/image');
  });
});

describe('ProcessImageHttpService.getRenderedProcessImage', () => {
  it('requests the stored render without a basetag', async () => {
    const { service, request } = createService('5.0.0');

    await expect(service.getRenderedProcessImage('p1')).resolves.toBe('<svg/>');

    const config = request.mock.calls[0][0];
    expect(config.method).toBe('PUT');
    expect(config.url).toBe('https://host/api/v1/structure/process-image-rendering/download/p1');
    expect(config.data).toEqual({ Basetag: null });
    expect(config.responseType).toBe('text');
  });

  it('sends the basetag in the body', async () => {
    const { service, request } = createService('4.23.0');

    await service.getRenderedProcessImage('p1', 'Plant.Line1');

    expect(request.mock.calls[0][0].url).toBe('https://host/api/structure/processimagerender/download/p1');
    expect(request.mock.calls[0][0].data).toEqual({ Basetag: 'Plant.Line1' });
  });
});
