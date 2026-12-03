export async function uploadImageData(
  data: string,
  _scope?: string,
): Promise<string> {
  if (!/^data:image\/(png|jpeg|webp|gif);base64,/i.test(data))
    throw new Error("Formato de imagen no válido.");
  return data;
}
