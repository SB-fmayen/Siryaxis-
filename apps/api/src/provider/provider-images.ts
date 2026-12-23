import { BadRequestException, ForbiddenException } from "@nestjs/common";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import sharp from "sharp";

export const MAX_UPLOAD = 2 * 1024 * 1024;
export const MAX_STORED = 1024 * 1024;
const LINK_SECONDS = 300;
export interface IncomingImage {
  buffer: Buffer;
  mimetype: string;
}

export async function normalizeImage(
  file: IncomingImage | undefined,
): Promise<Buffer> {
  if (
    !file ||
    !Buffer.isBuffer(file.buffer) ||
    file.buffer.length === 0 ||
    file.buffer.length > MAX_UPLOAD
  ) {
    throw new BadRequestException("Selecciona una imagen de hasta 2 MiB");
  }
  const bytes = file.buffer;
  const format =
    bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
      ? "jpeg"
      : bytes
            .subarray(0, 8)
            .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
        ? "png"
        : bytes.toString("ascii", 0, 4) === "RIFF" &&
            bytes.toString("ascii", 8, 12) === "WEBP"
          ? "webp"
          : undefined;
  if (!format || file.mimetype !== "image/" + format)
    throw new BadRequestException("El formato debe ser JPEG, PNG o WebP");
  try {
    const image = sharp(bytes, {
      limitInputPixels: 12000000,
      failOn: "warning",
    });
    const metadata = await image.metadata();
    if (
      metadata.format !== format ||
      !metadata.width ||
      !metadata.height ||
      metadata.width * metadata.height > 12000000 ||
      (metadata.pages ?? 1) !== 1
    )
      throw new Error();
    const result = await image
      .rotate()
      .resize({
        width: 1024,
        height: 1024,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 82 })
      .toBuffer();
    if (result.length > MAX_STORED) throw new Error();
    return result;
  } catch {
    throw new BadRequestException(
      "Imagen inválida, animada o superior a los límites",
    );
  }
}

// Clave aleatoria del proceso local; los enlaces pierden vigencia al reiniciarlo.
export class PhotoLinks {
  private readonly key = randomBytes(32);
  private signature(uid: string, id: string, expires: number): Buffer {
    return createHmac("sha256", this.key)
      .update(JSON.stringify([uid, id, expires]))
      .digest();
  }
  create(uid: string, id: string): string {
    const expires = Math.floor(Date.now() / 1000) + LINK_SECONDS;
    return (
      "/api/v1/provider/me/photos/" +
      id +
      "?expires=" +
      expires +
      "&signature=" +
      this.signature(uid, id, expires).toString("hex")
    );
  }
  verify(uid: string, id: string, expires: unknown, signature: unknown): void {
    if (
      typeof expires !== "string" ||
      !/^\d{1,12}$/.test(expires) ||
      typeof signature !== "string" ||
      !/^[0-9a-f]{64}$/.test(signature)
    )
      throw new ForbiddenException();
    const expiration = Number(expires);
    const now = Math.floor(Date.now() / 1000);
    if (
      expiration <= now ||
      expiration > now + LINK_SECONDS ||
      !timingSafeEqual(
        this.signature(uid, id, expiration),
        Buffer.from(signature, "hex"),
      )
    )
      throw new ForbiddenException();
  }
}
