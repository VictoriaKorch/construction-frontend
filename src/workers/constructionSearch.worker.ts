import {
  env,
  AutoTokenizer,
  AutoProcessor,
  SiglipTextModel,
  SiglipVisionModel,
  RawImage,
} from '@huggingface/transformers';

env.allowLocalModels = false;
env.allowRemoteModels = true;

const MODEL_ID = 'Xenova/siglip-base-patch16-224';

interface TextCandidate {
  id: string;
  description: string;
}

class SiglipService {
  static tokenizer: Awaited<ReturnType<typeof AutoTokenizer.from_pretrained>> | null = null;
  static processor: Awaited<ReturnType<typeof AutoProcessor.from_pretrained>> | null = null;
  static textModel: Awaited<ReturnType<typeof SiglipTextModel.from_pretrained>> | null = null;
  static visionModel: Awaited<ReturnType<typeof SiglipVisionModel.from_pretrained>> | null = null;

  static async init(progress_callback?: (data: unknown) => void) {
    if (!this.tokenizer || !this.processor || !this.textModel || !this.visionModel) {
      const options = { device: 'wasm', dtype: 'q8' } as const;

      this.tokenizer = await AutoTokenizer.from_pretrained(MODEL_ID, { progress_callback });
      this.processor = await AutoProcessor.from_pretrained(MODEL_ID, { progress_callback });
      this.textModel = await SiglipTextModel.from_pretrained(MODEL_ID, {
        ...options,
        progress_callback,
      });
      this.visionModel = await SiglipVisionModel.from_pretrained(MODEL_ID, {
        ...options,
        progress_callback,
      });
    }
  }
}

self.addEventListener('message', async (event: MessageEvent) => {
  const { type, data } = event.data;

  try {
    await SiglipService.init((msg) => {
      self.postMessage({ type: 'progress', data: msg });
    });

    if (type === 'text') {
      const items = data as TextCandidate[];
      const embeddings: Record<string, { description: string; vector: number[] }> = {};

      if (items.length > 0) {
        const descriptions = items.map((item) => item.description);
        const textInputs = await SiglipService.tokenizer!(descriptions, {
          padding: 'max_length',
          truncation: true,
        });

        const { pooler_output: textOutput } = await SiglipService.textModel!(textInputs);
        const embeddingSize = textOutput.dims[textOutput.dims.length - 1];

        for (let i = 0; i < items.length; i++) {
          const start = i * embeddingSize;
          const end = start + embeddingSize;
          const textVector = textOutput.data.slice(start, end);

          embeddings[items[i].id] = {
            description: items[i].description,
            vector: Array.from(textVector as Float32Array),
          };
        }
      }

      self.postMessage({ type: 'text', embeddings });
    }

    if (type === 'image') {
      const imageUrl = URL.createObjectURL(data as Blob);
      try {
        const image = await RawImage.read(imageUrl);
        const imageInputs = await SiglipService.processor!(image);
        const { pooler_output } = await SiglipService.visionModel!(imageInputs);

        self.postMessage({
          type: 'image',
          embedding: Array.from(pooler_output.data as Float32Array),
        });
      } finally {
        URL.revokeObjectURL(imageUrl);
      }
    }
  } catch (error) {
    console.error(error);
    self.postMessage({
      type: 'error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});