import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import sharp from "sharp";

/**
 * A page with one image, on a real local server.
 *
 * `context.route` answers pages and the background's API calls, but not the request the offscreen
 * document makes for the image, so a stubbed origin leaves the first check without a picture.
 */
export interface ImagePage {
  url: string;
  close: () => Promise<void>;
}

/** The name an image generator leaves in the file, which the first check on the device flags. */
const AI_XMP = `<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmp:CreatorTool="Midjourney"/></rdf:RDF></x:xmpmeta>`;

/**
 * Serves the page; `flagged` says what the first check makes of its image. Its root size is not the
 * usual 16px, which must not change the menu.
 */
export async function serveImagePage({ flagged }: { flagged: boolean }): Promise<ImagePage> {
  const picture = sharp({
    create: { width: 480, height: 320, channels: 3, background: "#8888aa" },
  }).jpeg();
  const image = await (flagged ? picture.withXmp(AI_XMP) : picture).toBuffer();

  const server: Server = createServer((request, response) => {
    if (request.url === "/photo.jpg") {
      response.writeHead(200, { "content-type": "image/jpeg" }).end(image);
      return;
    }
    response
      .writeHead(200, { "content-type": "text/html" })
      .end('<!doctype html><html style="font-size:10px"><body><img src="/photo.jpg" width="480" height="320" alt="photo"></body>');
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));

  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`,
    close: () =>
      new Promise((resolve) => {
        server.close(() => resolve());
        // The browser keeps its connection open, which `close` alone would wait for
        server.closeAllConnections();
      }),
  };
}
