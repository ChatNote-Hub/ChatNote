import jsQR from "jsqr";

export function parsePronoteQr(text) {
  try {
    const data = JSON.parse(text);
    if (typeof data?.url === "string" && typeof data?.login === "string" && typeof data?.jeton === "string") {
      return { raw: text, host: new URL(data.url).hostname };
    }
  } catch {
    return null;
  }
  return null;
}

function decodeFromCanvas(canvas, context) {
  const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
  return jsQR(data, width, height, { inversionAttempts: "attemptBoth" })?.data ?? null;
}

export function decodeImageFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);
      const context = canvas.getContext("2d", { willReadFrequently: true });
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(decodeFromCanvas(canvas, context));
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Image illisible."));
    };
    image.src = url;
  });
}

export function scanVideo(video, onResult) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { willReadFrequently: true });
  let frame = 0;
  let stopped = false;

  const tick = () => {
    if (stopped) {
      return;
    }
    if (video.readyState === video.HAVE_ENOUGH_DATA && frame++ % 6 === 0) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const text = decodeFromCanvas(canvas, context);
      if (text && onResult(text)) {
        stopped = true;
        return;
      }
    }
    window.requestAnimationFrame(tick);
  };

  window.requestAnimationFrame(tick);
  return () => {
    stopped = true;
  };
}
