import { env as transformers } from "@huggingface/transformers";
import { KokoroTTS, env } from "kokoro-js";
// The package doesn't export this asset as a subpath. Vite fingerprints it
// alongside the worker; keep the runtime and its WASM binary in lockstep.
import wasm from "../../node_modules/@huggingface/transformers/dist/ort-wasm-simd-threaded.jsep.wasm?url";

export type VoiceRequest = { id: number; text: string };
export type VoiceEvent =
  | { kind: "ready"; device: string }
  | { kind: "audio"; id: number; samples: Float32Array; rate: number }
  | { kind: "error"; id?: number; reason: string };

function send(event: VoiceEvent, transfer: Transferable[] = []) {
  self.postMessage(event, { transfer });
}

async function load() {
  transformers.allowLocalModels = false;
  env.wasmPaths = { wasm: new URL(wasm, self.location.href).href };
  const adapter = await navigator.gpu?.requestAdapter().catch(() => null);
  const device = adapter ? "webgpu" : "wasm";
  const tts = await KokoroTTS.from_pretrained(
    "onnx-community/Kokoro-82M-v1.0-ONNX",
    {
      device,
      dtype: adapter ? "fp32" : "q8",
    }
  );
  const generate = (text: string) => tts.generate(text, { voice: "af_heart" });
  // Fetch the voice and initialize the phonemizer before timing real speech.
  await generate("Hi.");
  self.onmessage = async ({
    data: { id, text },
  }: MessageEvent<VoiceRequest>) => {
    try {
      const { audio, sampling_rate } = await generate(text);
      const samples = new Float32Array(audio);
      send({ kind: "audio", id, samples, rate: sampling_rate }, [
        samples.buffer,
      ]);
    } catch {
      send({ kind: "error", id, reason: "synthesis failed" });
    }
  };
  send({ kind: "ready", device });
}
void load().catch(error =>
  send({
    kind: "error",
    reason: `load failed (${error instanceof Error ? error.name : "error"})`,
  })
);
