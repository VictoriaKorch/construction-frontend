import { FC, useEffect, FormEvent, useState, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import type { AppDispatch, RootState } from "../store";
import {
  getConstructionsList,
  setMinPrice,
  setMaxPrice,
  deleteConstructionAsync,
} from "../store/constructionSlice";
import { ConstructionCard } from "../components/ConstructionCard";
import { ConstructionFilter } from "../components/ConstructionFilter";
import { ConstructionImageSearch } from "../components/ConstructionImageSearch";
import { IS_TAURI } from "../native/config";

export const ConstructionCatalogPage: FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();

  const { items, minPrice, maxPrice, sliderMin, sliderMax, loading } = useSelector(
    (state: RootState) => state.constructions
  );
  const isAuthenticated = useSelector((state: RootState) => state.user.isAuthenticated);

  const [imageScores, setImageScores] = useState<Record<number, number> | null>(null);

  const handleSearch = (e?: FormEvent) => {
    if (e) e.preventDefault();
    dispatch(getConstructionsList(false));
  };

  const handleImageResults = useCallback((scores: Record<number, number> | null) => {
    setImageScores(scores);
  }, []);

  const handleImageReset = useCallback(() => {
    setImageScores(null);
  }, []);

  useEffect(() => {
    if (sliderMax === 0) {
      dispatch(getConstructionsList(true));
    }
  }, [dispatch, sliderMax]);

  const displayedItems = useMemo(() => {
    if (!imageScores) {
      return items;
    }

    return items
      .filter((item) => imageScores[item.id] !== undefined)
      .sort((a, b) => (imageScores[b.id] ?? 0) - (imageScores[a.id] ?? 0));
  }, [items, imageScores]);

  return (
    <div className="tile-container">
      <h1 className="tile-title">Укрупненные показатели стоимости</h1>

      <ConstructionFilter
        minPrice={minPrice}
        maxPrice={maxPrice}
        sliderMin={sliderMin}
        sliderMax={sliderMax}
        setMinPrice={(val) => dispatch(setMinPrice(val))}
        setMaxPrice={(val) => dispatch(setMaxPrice(val))}
        onSearch={handleSearch}
      />

      <ConstructionImageSearch
        items={items}
        onResults={handleImageResults}
        onReset={handleImageReset}
      />

      {loading ? (
        <div style={{ textAlign: "center", padding: "20px" }}>Загрузка...</div>
      ) : (
        <div className="services-grid">
          {displayedItems.map((item) => (
            <ConstructionCard
              key={item.id}
              {...item}
              similarity={imageScores ? imageScores[item.id] : undefined}
              isCreator={!IS_TAURI && isAuthenticated === 1 ? item.isCreator : 0}
              onClick={() => navigate(`/construction/feed/${item.id}`)}
              onDelete={(id) => dispatch(deleteConstructionAsync(id))}
            />
          ))}
          {displayedItems.length === 0 && (
            <p style={{ gridColumn: "1 / -1", textAlign: "center" }}>
              {imageScores
                ? "Похожие услуги не найдены (попробуйте уменьшить порог)"
                : "Нет услуг по фильтру"}
            </p>
          )}
        </div>
      )}
    </div>
  );
};