import { FC } from "react";
import { IS_TAURI, MEDIA_BASE } from "../native/config";

interface Props {
  id: number;
  title: string;
  price: number | null;
  imageUrl: string | null;
  likesCount: number;
  isCreator: number;
  similarity?: number;
  onClick: () => void;
  onDelete: (id: number) => void;
}

const defaultImage = IS_TAURI ? "/default.jpg" : `${import.meta.env.BASE_URL}default.jpg`;

export const ConstructionCard: FC<Props> = ({
  id,
  title,
  price,
  imageUrl,
  likesCount,
  isCreator,
  similarity,
  onClick,
  onDelete,
}) => (
  <div className="service-card-wrapper">
    <div className="service-card" onClick={onClick}>
      <img
        src={imageUrl ? `${MEDIA_BASE}/${imageUrl}` : defaultImage}
        className="card-image"
        alt={title}
        loading="lazy"
      />
      <div className="card-content">
        <h3 className="card-title">{title}</h3>
        <div className="card-price">{price ? `${price} руб/м²` : "Не указана"}</div>
        {similarity !== undefined && (
          <div className="card-similarity">
            Сходство: {(similarity * 100).toFixed(1)}%
          </div>
        )}
      </div>
    </div>

    <div className="card-footer">
      <div className="card-likes">❤️ {likesCount}</div>
      {!IS_TAURI && isCreator === 1 && (
        <button
          className="tile-delete-btn"
          onClick={(e) => {
            e.stopPropagation();
            onDelete(id);
          }}
        >
          Удалить
        </button>
      )}
    </div>
  </div>
);