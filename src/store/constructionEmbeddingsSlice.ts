import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export interface CachedEmbedding {
  description: string;
  vector: number[];
}

type EmbeddingsState = Record<string, CachedEmbedding>;

const initialState: EmbeddingsState = {};

const constructionEmbeddingsSlice = createSlice({
  name: 'constructionEmbeddings',
  initialState,
  reducers: {
    cacheEmbeddings(state, action: PayloadAction<Record<string, CachedEmbedding>>) {
      Object.assign(state, action.payload);
    },
    clearEmbeddingsCache() {
      return {};
    },
  },
});

export const { cacheEmbeddings, clearEmbeddingsCache } = constructionEmbeddingsSlice.actions;
export default constructionEmbeddingsSlice.reducer;