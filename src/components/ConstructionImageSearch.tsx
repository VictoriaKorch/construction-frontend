import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import type { AppDispatch, RootState } from '../store';
import { cacheEmbeddings, type CachedEmbedding } from '../store/constructionEmbeddingsSlice';
import type { ConstructionResponseDto } from '../modules/construction_mock';
import { cosineSimilarity } from '../modules/math';

interface Props {
  items: ConstructionResponseDto[];
  onResults: (scores: Record<number, number> | null) => void;
  onReset: () => void;
}

export function ConstructionImageSearch({ items, onResults, onReset }: Props) {
  const dispatch = useDispatch<AppDispatch>();
  const cache = useSelector((state: RootState) => state.constructionEmbeddings);

  const inputRef = useRef<HTMLInputElement>(null);
  const workerRef = useRef<Worker | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [threshold, setThreshold] = useState(0.54);
  const [topK, setTopK] = useState(2);
  const [raw, setRaw] = useState<Record<number, number> | null>(null);

  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      if (preview) {
        URL.revokeObjectURL(preview);
      }
    };
  }, [preview]);

  useEffect(() => {
    if (!raw) {
      onResults(null);
      return;
    }

    const ranked = Object.entries(raw)
      .map(([id, cosine]) => [Number(id), (cosine + 1) / 2] as const)
      .filter(([, score]) => score >= threshold)
      .sort((a, b) => b[1] - a[1])
      .slice(0, topK);

    onResults(Object.fromEntries(ranked));
  }, [raw, threshold, topK, onResults]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    if (preview) {
      URL.revokeObjectURL(preview);
    }

    setFile(selected);
    setPreview(URL.createObjectURL(selected));
    setMessage('');
  };

  const handleSearch = () => {
    if (!file || busy) return;

    const candidates = items.filter((item) => Boolean(item.description_en?.trim()));
    if (candidates.length === 0) {
      setMessage('Нет карточек с описанием на английском языке (description_en).');
      return;
    }

    setBusy(true);
    setMessage('Подготовка нейросети SigLIP...');

    if (!workerRef.current) {
      workerRef.current = new Worker(
        new URL('../workers/constructionSearch.worker.ts', import.meta.url),
        { type: 'module' }
      );
    }

    const worker = workerRef.current;
    const local: Record<string, CachedEmbedding> = { ...cache };

    const missing = candidates
      .filter((item) => local[String(item.id)]?.description !== item.description_en)
      .map((item) => ({
        id: String(item.id),
        description: item.description_en!,
      }));

    worker.onmessage = (e: MessageEvent) => {
      const data = e.data;

      if (data.type === 'progress') {
        const progress = data.data;
        if (progress?.status === 'progress' && typeof progress.progress === 'number') {
          setMessage(`Загрузка модели SigLIP: ${Math.round(progress.progress)}%`);
        }
        return;
      }

      if (data.type === 'text') {
        const next = data.embeddings as Record<string, CachedEmbedding>;
        Object.assign(local, next);
        dispatch(cacheEmbeddings(next));
        setMessage('Анализ загруженного изображения...');
        worker.postMessage({ type: 'image', data: file });
        return;
      }

      if (data.type === 'image') {
        const imageVector = data.embedding as number[];
        const scores: Record<number, number> = {};

        for (const item of candidates) {
          const textEmbed = local[String(item.id)];
          if (textEmbed) {
            scores[item.id] = cosineSimilarity(imageVector, textEmbed.vector);
          }
        }

        setRaw(scores);
        setBusy(false);
        setMessage('');
        return;
      }

      if (data.type === 'error') {
        setBusy(false);
        setMessage(`Ошибка нейросети: ${data.message}`);
      }
    };

    if (missing.length > 0) {
      setMessage('Вычисление и кэширование текстовых эмбеддингов...');
      worker.postMessage({ type: 'text', data: missing });
    } else {
      setMessage('Анализ загруженного изображения...');
      worker.postMessage({ type: 'image', data: file });
    }
  };

  const handleReset = () => {
    if (preview) {
      URL.revokeObjectURL(preview);
    }
    setFile(null);
    setPreview('');
    setRaw(null);
    setMessage('');
    if (inputRef.current) {
      inputRef.current.value = '';
    }
    onReset();
  };

  return (
    <div className="ai-search-panel">
      <div className="ai-search-controls">
        <div className="ai-search-left">
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />

          {preview && (
            <img src={preview} alt="Выбранное фото" className="ai-preview-thumb" />
          )}

          <button
            type="button"
            className="ai-action-btn"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
          >
            Выбрать фото
          </button>

          <button
            type="button"
            className="ai-action-btn primary"
            onClick={handleSearch}
            disabled={!file || busy}
          >
            {busy ? 'Поиск...' : 'Найти по фото'}
          </button>

          <button
            type="button"
            className="ai-action-btn"
            onClick={handleReset}
            disabled={busy || (!file && !raw)}
          >
            Сбросить
          </button>
        </div>

        <div className="ai-search-right">
          <label className="ai-param-label">
            Порог:
            <input
              type="number"
              min="0.4"
              max="0.9"
              step="0.01"
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="ai-threshold-input"
            />
          </label>

          <label className="ai-param-label">
            TopK:
            <select
              value={topK}
              onChange={(e) => setTopK(Number(e.target.value))}
              className="ai-topk-select"
            >
              <option value={1}>1</option>
              <option value={2}>2</option>
              <option value={3}>3</option>
              <option value={4}>4</option>
              <option value={5}>5</option>
            </select>
          </label>
        </div>
      </div>

      {message && <div className="ai-status-message">{message}</div>}
    </div>
  );
}