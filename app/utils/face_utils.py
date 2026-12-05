"""
Low-level face utilities: InsightFace model lifecycle, embedding extraction,
and cosine similarity.

The FaceAnalysis model is initialized once at application startup and reused
for every request. Raw images are never stored.
"""

from __future__ import annotations

import logging
from typing import Any, Dict, Tuple

import cv2
import numpy as np

logger = logging.getLogger(__name__)

# Module-level singleton – set by init_face_app() during startup
_face_app = None
MODEL_NAME = "buffalo_l"
EMBEDDING_DIM = 512


def init_face_app(ctx_id: int = -1, det_size: Tuple[int, int] = (640, 640)) -> None:
    """
    Initialize InsightFace FaceAnalysis once.

    ctx_id = -1  → CPU
    ctx_id >= 0  → GPU device index
    """
    global _face_app
    if _face_app is not None:
        logger.info("InsightFace model already initialized – skipping")
        return

    try:
        from insightface.app import FaceAnalysis

        app = FaceAnalysis(
            name=MODEL_NAME,
            providers=["CPUExecutionProvider"],
        )
        app.prepare(ctx_id=ctx_id, det_size=det_size)
        _face_app = app
        logger.info("InsightFace model '%s' loaded successfully (ctx_id=%s)", MODEL_NAME, ctx_id)
    except Exception as exc:
        logger.exception("Failed to initialize InsightFace: %s", exc)
        raise RuntimeError(
            "Could not initialize InsightFace. "
            "Ensure insightface, onnxruntime, opencv-python and numpy are installed."
        ) from exc


def get_face_app():
    """Return the shared FaceAnalysis instance. Raises if not initialized."""
    if _face_app is None:
        raise RuntimeError(
            "InsightFace model is not initialized. "
            "Call init_face_app() during application startup."
        )
    return _face_app


def decode_image(image_bytes: bytes) -> np.ndarray:
    """Decode raw image bytes into a BGR OpenCV ndarray."""
    if not image_bytes:
        raise ValueError("Empty image data")

    arr = np.frombuffer(image_bytes, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Could not decode image. Provide a valid JPEG or PNG.")
    return img


def _prepare_image(image_bytes: bytes, max_image_side: int) -> np.ndarray:
    img = decode_image(image_bytes)
    h, w = img.shape[:2]
    longest = max(h, w)
    if longest > max_image_side:
        scale = max_image_side / float(longest)
        img = cv2.resize(
            img,
            (int(w * scale), int(h * scale)),
            interpolation=cv2.INTER_AREA,
        )
    return img


def detect_faces(
    image_bytes: bytes,
    max_image_side: int = 1280,
) -> Dict[str, Any]:
    """Return face bounding boxes for an image without looking up identities."""
    img = _prepare_image(image_bytes, max_image_side)
    h, w = img.shape[:2]
    faces = get_face_app().get(img)
    return {
        "width": w,
        "height": h,
        "faces": [
            {
                "bbox": face.bbox.astype(float).tolist(),
                "det_score": float(face.det_score) if face.det_score is not None else 0.0,
            }
            for face in faces
            if face.bbox is not None
        ],
    }


def extract_multi_embeddings(
    image_bytes: bytes,
    max_image_side: int = 1920,
) -> Dict[str, Any]:
    """
    Detect every face in an image and extract a separate normalized 512-D
    embedding for each face.
    """
    img = _prepare_image(image_bytes, max_image_side)
    h, w = img.shape[:2]
    faces = get_face_app().get(img)

    detected: list[Dict[str, Any]] = []
    for face in faces:
        bbox = face.bbox.astype(float).tolist() if face.bbox is not None else None
        det_score = float(face.det_score) if face.det_score is not None else 0.0
        if bbox is None or det_score < 0.3:
            continue
        embedding = face.normed_embedding
        if embedding is None:
            raw = face.embedding
            if raw is None:
                continue
            norm = np.linalg.norm(raw)
            if norm < 1e-6:
                continue
            embedding = raw / norm
        embedding = np.asarray(embedding, dtype=np.float64).ravel()
        if embedding.shape != (EMBEDDING_DIM,) or not np.isfinite(embedding).all():
            continue
        embedding = embedding / max(float(np.linalg.norm(embedding)), 1e-12)
        detected.append(
            {
                "bbox": bbox,
                "det_score": det_score,
                "embedding": embedding.tolist(),
            }
        )

    return {"width": w, "height": h, "faces": detected}


def extract_embedding(
    image_bytes: bytes,
    max_image_side: int = 1920,
) -> Dict[str, Any]:
    """
    Detect faces and extract a single L2-normalized embedding.

    Returns:
      {
        "embedding": List[float],  # 512-d L2-normalized
        "num_faces": int,
        "det_score": float,
        "bbox": List[float],
      }

    Raises ValueError if 0 or >1 faces, or invalid image.
    """
    img = _prepare_image(image_bytes, max_image_side)

    app = get_face_app()
    faces = app.get(img)
    num_faces = len(faces)

    if num_faces == 0:
        raise ValueError("No face detected. Ensure the face is clearly visible and well-lit.")
    if num_faces > 1:
        raise ValueError(
            f"Multiple faces detected ({num_faces}). "
            "Only one person should be in the frame."
        )

    face = faces[0]
    embedding = face.normed_embedding
    if embedding is None or len(embedding) != EMBEDDING_DIM:
        raw = face.embedding
        if raw is None:
            raise ValueError("Face detected but embedding could not be extracted.")
        norm = np.linalg.norm(raw)
        if norm < 1e-6:
            raise ValueError("Invalid embedding (near-zero norm).")
        embedding = raw / norm

    embedding_list = embedding.astype(float).tolist()
    bbox = face.bbox.astype(float).tolist() if face.bbox is not None else []
    det_score = float(face.det_score) if face.det_score is not None else 0.0

    return {
        "embedding": embedding_list,
        "num_faces": num_faces,
        "det_score": det_score,
        "bbox": bbox,
    }


def cosine_similarity(a: np.ndarray, b: np.ndarray) -> float:
    """
    Cosine similarity between two vectors.
    For L2-normalized embeddings this equals the dot product.
    Returns a float in roughly [-1, 1]; higher means more similar.
    """
    a = np.asarray(a, dtype=np.float64).ravel()
    b = np.asarray(b, dtype=np.float64).ravel()
    if a.shape != b.shape:
        raise ValueError("Embedding dimensions do not match")
    na = np.linalg.norm(a)
    nb = np.linalg.norm(b)
    if na < 1e-12 or nb < 1e-12:
        return 0.0
    return float(np.dot(a, b) / (na * nb))


def cosine_similarity_matrix(query: np.ndarray, gallery: np.ndarray) -> np.ndarray:
    """
    Vectorized cosine similarities between one query vector and many gallery vectors.

    query:   shape (D,)
    gallery: shape (N, D)
    returns: shape (N,) of cosine similarities
    """
    query = np.asarray(query, dtype=np.float64).ravel()
    gallery = np.asarray(gallery, dtype=np.float64)
    if gallery.ndim != 2:
        raise ValueError("gallery must be 2-D (N, D)")
    if gallery.shape[0] == 0:
        return np.array([], dtype=np.float64)

    qn = np.linalg.norm(query)
    if qn < 1e-12:
        return np.zeros(gallery.shape[0], dtype=np.float64)
    query = query / qn

    gn = np.linalg.norm(gallery, axis=1, keepdims=True)
    gn = np.maximum(gn, 1e-12)
    gallery_n = gallery / gn

    return gallery_n @ query