export function readFileAsDataOrBlobUrl(
  file: File,
  onReady: (info: { name: string; url: string; mimeType: string }) => void,
) {
  const mimeType =
    file.type ||
    (file.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "application/octet-stream");

  if (file.size <= 1_500_000 && typeof FileReader !== "undefined") {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onReady({ name: file.name, url: reader.result, mimeType });
      }
    };
    reader.readAsDataURL(file);
    return;
  }

  if (typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
    onReady({ name: file.name, url: URL.createObjectURL(file), mimeType });
  }
}
