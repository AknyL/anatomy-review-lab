/**
 * 静态服务器可能把 .gz 作为压缩响应发送，也可能作为普通 gzip 文件发送。
 * Fetch 已自动解码的响应不要重复解压，因此检查魔数后再决定是否解压。
 */
export async function decodeModelResponse(response: Response, expectedBytes: number, compressed: boolean): Promise<ArrayBuffer> {
  if (!response.ok) throw new Error('解剖模型文件加载失败，请刷新页面重试。');
  const payload = await response.arrayBuffer();
  const signature = new Uint8Array(payload, 0, Math.min(2, payload.byteLength));
  const gzip = compressed && signature[0] === 0x1f && signature[1] === 0x8b;
  const buffer = gzip
    ? await new Response(new Blob([payload]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    : payload;
  if (buffer.byteLength !== expectedBytes) throw new Error('解剖模型数据不完整，请刷新页面重试。');
  return buffer;
}
