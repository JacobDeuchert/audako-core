import { ApiContext } from '../api/api-context.js';
import { EntityType } from '../models/entities/configuration-entity.model.js';
import { BlockInstanceWarning } from '../models/process-image-block.model.js';

const SVG_MIME_TYPE = 'image/svg+xml';
const GZIP = 'gzip';

interface StagedProcessImage {
  FileId: string;
  Warnings: BlockInstanceWarning[];
}

export class ProcessImageHttpService {
  constructor(public readonly ctx: ApiContext) {}

  /**
   * Replaces the image's SVG and renders it.
   *
   * - v4: the rendering route stores the SVG as `ImageFile` and its render as `RenderedFile`.
   * - v5: the SVG is staged gzip-compressed and saved with a change set, which also fills in the
   *   block instances.
   *
   * @returns The block instance warnings of the upload; always empty on v4.
   */
  public async uploadProcessImage(
    id: string,
    svg: string,
    name: string = 'process-image.svg',
  ): Promise<BlockInstanceWarning[]> {
    const formData = new FormData();
    formData.append('file', new Blob([svg], { type: SVG_MIME_TYPE }), name);

    const versionInfo = await this.ctx.getVersionInfo();
    if (versionInfo.isV4) {
      await this.ctx.request<void>({ name: 'processImageUpload', id: id }, { data: formData });
      return [];
    }

    const response = await this.ctx.request<Record<string, any>>(
      { name: 'entityById', entityType: EntityType.ProcessImage, id: id },
      { method: 'GET' },
    );
    const { CreatedOn, CreatedBy, ...image } = response.data;
    formData.append('groupId', image.GroupId);
    const staged = await this._stage(formData);

    await this.ctx.request(
      { name: 'entityChangeSet', entityType: EntityType.ProcessImage },
      {
        data: {
          Root: { ...image, ImageFile: { ...image.ImageFile, Value: `File(${staged.FileId})` } },
          Children: [],
          Deletes: [],
        },
      },
    );
    return staged.Warnings;
  }

  /**
   * The uploaded SVG, without rendering. On v5 it is the upload with block instances filled in,
   * so it only matches the uploaded bytes when the image uses no blocks.
   */
  public async getProcessImageSvg(id: string): Promise<string> {
    const response = await this.ctx.request<string>({ name: 'processImageFile', id: id }, { responseType: 'text' });
    return response.data;
  }

  /**
   * The rendered SVG. With a `basetag` the image is rendered dynamically against that basetag
   * (cached server side); without one the stored render is returned.
   */
  public async getRenderedProcessImage(id: string, basetag?: string): Promise<string> {
    const response = await this.ctx.request<string>(
      { name: 'processImageRendered', id: id },
      { data: { Basetag: basetag ?? null }, responseType: 'text' },
    );
    return response.data;
  }

  // SVG text shrinks to a tenth or less; the v5 proxy decompresses the body. The content type comes
  // from the headers, not Blob.type: Blob.type is lowercased, and the multipart boundary is
  // case-sensitive.
  private async _stage(formData: FormData): Promise<StagedProcessImage> {
    const multipart = new Response(formData);
    const body = await new Response(multipart.body!.pipeThrough(new CompressionStream(GZIP))).arrayBuffer();
    const response = await this.ctx.request<StagedProcessImage>(
      { name: 'processImageStage' },
      { data: body, headers: { 'Content-Type': multipart.headers.get('Content-Type')!, 'Content-Encoding': GZIP } },
    );
    return response.data;
  }
}
