import React, { useState, useEffect, useRef } from "react";
import { 
  X,
  ArrowLeft,
  Minus, 
  Plus, 
  Sparkles,
  Layers,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
} from "lucide-react";
import { Product } from "../types";
import { formatNTD, formatImageUrl } from "../utils/formatters";
import { useBodyScrollLock } from "../hooks/useBodyScrollLock";
import { ImageWithFallback } from "./ImageWithFallback";
import { ProductShareButton } from "./ProductShareButton";

interface ProductDetailModalProps {
  product: Product | null;
  isOpen: boolean;
  canViewPv: boolean;
  onClose: () => void;
  onAddToCart: (product: Product, quantity: number) => void;
  inCartCount: number;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  isOpen,
  canViewPv,
  onClose,
  onAddToCart,
}) => {
  const [selectedImgIndex, setSelectedImgIndex] = useState(0);
  const [qty, setQty] = useState(1);
  const [isImageViewerOpen, setIsImageViewerOpen] = useState(false);
  const [isPortraitImage, setIsPortraitImage] = useState(false);
  const [imageZoom, setImageZoom] = useState(1);
  const [imageOffset, setImageOffset] = useState({ x: 0, y: 0 });
  const contentScrollRef = useRef<HTMLDivElement | null>(null);

  // Swipe / Drag state
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const touchEndX = useRef<number | null>(null);
  const isDragging = useRef<boolean>(false);
  const pinchStartDistance = useRef<number | null>(null);
  const pinchStartZoom = useRef(1);
  const panStartPoint = useRef<{ x: number; y: number } | null>(null);
  const panStartOffset = useRef({ x: 0, y: 0 });
  const isViewerDragging = useRef(false);
  const didViewerDrag = useRef(false);
  const thumbnailsContainerRef = useRef<HTMLDivElement | null>(null);
  const activeThumbnailRef = useRef<HTMLButtonElement | null>(null);
  const images = product?.images && product.images.length > 0 ? product.images : [];
  const currentImg = formatImageUrl(images[selectedImgIndex]?.src);

  useBodyScrollLock(isOpen);

  // Reset states when product changes
  useEffect(() => {
    if (product) {
      setSelectedImgIndex(0);
      setQty(1);
      setIsImageViewerOpen(false);
      setIsPortraitImage(false);
      contentScrollRef.current?.scrollTo({ top: 0 });
    }
  }, [product?.id, isOpen]);

  // Scroll active thumbnail into view
  useEffect(() => {
    if (activeThumbnailRef.current && thumbnailsContainerRef.current) {
      activeThumbnailRef.current.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "center",
      });
    }
  }, [selectedImgIndex]);

  useEffect(() => {
    setIsPortraitImage(false);
    setImageZoom(1);
    setImageOffset({ x: 0, y: 0 });
  }, [selectedImgIndex]);

  useEffect(() => {
    if (!isImageViewerOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsImageViewerOpen(false);
      if (e.key === "ArrowLeft") {
        setSelectedImgIndex((prev) =>
          images.length > 0 ? (prev > 0 ? prev - 1 : images.length - 1) : prev
        );
      }
      if (e.key === "ArrowRight") {
        setSelectedImgIndex((prev) =>
          images.length > 0 ? (prev < images.length - 1 ? prev + 1 : 0) : prev
        );
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isImageViewerOpen, product?.id]);

  if (!isOpen || !product) return null;

  const handlePrevImage = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (images.length <= 1) return;
    setSelectedImgIndex((prev) => (prev > 0 ? prev - 1 : images.length - 1));
  };

  const handleNextImage = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (images.length <= 1) return;
    setSelectedImgIndex((prev) => (prev < images.length - 1 ? prev + 1 : 0));
  };

  // Touch handlers for mobile swipe
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.targetTouches[0].clientX;
    touchStartY.current = e.targetTouches[0].clientY;
    touchEndX.current = null;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    touchEndX.current = e.targetTouches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchEndX.current === null) return;
    
    const deltaX = touchStartX.current - touchEndX.current;
    const deltaY = touchStartY.current !== null && e.changedTouches[0] 
      ? Math.abs(touchStartY.current - e.changedTouches[0].clientY) 
      : 0;

    // Trigger only if horizontal swipe exceeds 35px and is predominantly horizontal
    if (Math.abs(deltaX) > 35 && Math.abs(deltaX) > deltaY * 1.2) {
      if (deltaX > 0) {
        // Swiped Left -> Next image
        handleNextImage();
      } else {
        // Swiped Right -> Previous image
        handlePrevImage();
      }
    }

    touchStartX.current = null;
    touchStartY.current = null;
    touchEndX.current = null;
  };

  const handleViewerTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length >= 2) {
      e.preventDefault();
      const first = e.touches[0];
      const second = e.touches[1];
      pinchStartDistance.current = Math.hypot(
        first.clientX - second.clientX,
        first.clientY - second.clientY
      );
      pinchStartZoom.current = imageZoom;
      touchStartX.current = null;
      touchEndX.current = null;
      return;
    }

    if (imageZoom > 1) {
      const touch = e.touches[0];
      panStartPoint.current = { x: touch.clientX, y: touch.clientY };
      panStartOffset.current = imageOffset;
      return;
    }

    handleTouchStart(e);
  };

  const handleViewerTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length >= 2 && pinchStartDistance.current !== null) {
      e.preventDefault();
      const first = e.touches[0];
      const second = e.touches[1];
      const distance = Math.hypot(
        first.clientX - second.clientX,
        first.clientY - second.clientY
      );
      const nextZoom = Math.min(4, Math.max(1, pinchStartZoom.current * distance / pinchStartDistance.current));
      setImageZoom(nextZoom);
      if (nextZoom === 1) setImageOffset({ x: 0, y: 0 });
      return;
    }

    if (imageZoom > 1 && panStartPoint.current && e.touches.length === 1) {
      e.preventDefault();
      const touch = e.touches[0];
      setImageOffset({
        x: panStartOffset.current.x + touch.clientX - panStartPoint.current.x,
        y: panStartOffset.current.y + touch.clientY - panStartPoint.current.y,
      });
      return;
    }

    handleTouchMove(e);
  };

  const handleViewerTouchEnd = (e: React.TouchEvent) => {
    if (pinchStartDistance.current !== null) {
      pinchStartDistance.current = null;
      panStartPoint.current = null;
      touchStartX.current = null;
      touchEndX.current = null;
      return;
    }

    panStartPoint.current = null;
    if (imageZoom === 1) handleTouchEnd(e);
  };

  const changeImageZoom = (amount: number) => {
    const nextZoom = Math.min(4, Math.max(1, imageZoom + amount));
    setImageZoom(nextZoom);
    if (nextZoom === 1) setImageOffset({ x: 0, y: 0 });
  };

  const handleViewerMouseDown = (e: React.MouseEvent<HTMLImageElement | HTMLDivElement>) => {
    if (imageZoom <= 1 || e.button !== 0) return;
    e.preventDefault();
    isViewerDragging.current = true;
    didViewerDrag.current = false;
    panStartPoint.current = { x: e.clientX, y: e.clientY };
    panStartOffset.current = imageOffset;
  };

  const handleViewerMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isViewerDragging.current || !panStartPoint.current) return;
    e.preventDefault();
    const deltaX = e.clientX - panStartPoint.current.x;
    const deltaY = e.clientY - panStartPoint.current.y;
    if (Math.hypot(deltaX, deltaY) > 3) didViewerDrag.current = true;
    setImageOffset({
      x: panStartOffset.current.x + deltaX,
      y: panStartOffset.current.y + deltaY,
    });
  };

  const handleViewerMouseUp = () => {
    isViewerDragging.current = false;
    panStartPoint.current = null;
  };

  const handleViewerClick = () => {
    if (didViewerDrag.current) {
      didViewerDrag.current = false;
      return;
    }
    setIsImageViewerOpen(false);
  };

  // Mouse drag handlers for desktop swipe
  const handleMouseDown = (e: React.MouseEvent) => {
    touchStartX.current = e.clientX;
    touchEndX.current = null;
    isDragging.current = true;
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging.current) return;
    touchEndX.current = e.clientX;
  };

  const handleMouseUp = () => {
    if (!isDragging.current) return;
    isDragging.current = false;
    if (touchStartX.current === null || touchEndX.current === null) return;

    const deltaX = touchStartX.current - touchEndX.current;
    if (Math.abs(deltaX) > 40) {
      if (deltaX > 0) {
        handleNextImage();
      } else {
        handlePrevImage();
      }
    }
    touchStartX.current = null;
    touchEndX.current = null;
  };

  const handleAdd = () => {
    if (!product.in_stock) return;

    onAddToCart(product, qty);
    setQty(1);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex h-[100dvh] w-full flex-col overflow-hidden overscroll-contain bg-[#FAF9F6] text-[#2D2D2D]">
      <div
        id="product-detail-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-detail-title"
        className="relative flex h-full w-full flex-col overflow-hidden select-text"
      >
        <header className="z-30 flex min-h-14 shrink-0 items-center gap-3 border-b border-[#E5E2D9] bg-[#FAF9F6]/95 px-3 shadow-xs backdrop-blur-md sm:px-6">
          <button
            id="close-detail-modal-btn"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-sm text-[#6E6A5E] transition hover:bg-[#F0EEE6] hover:text-[#2D2D2D]"
            aria-label="返回商品列表"
            title="返回"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 id="product-detail-title" className="text-sm font-medium sm:text-base">商品詳情</h1>
        </header>

        <div
          ref={contentScrollRef}
          className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain"
          style={{ WebkitOverflowScrolling: "touch" }}
        >
          {/* 1. Product Image Showcase with Swipe Support */}
          <div className="flex flex-col items-center border-b border-[#E5E2D9] bg-[#F0EEE6] p-4 sm:p-8">
            <div 
              className={`group relative flex w-full max-w-5xl touch-pan-y cursor-grab items-center justify-center overflow-hidden rounded-xs border border-[#E5E2D9] bg-white p-4 shadow-xs transition-[height] duration-300 active:cursor-grabbing ${isPortraitImage ? "h-[min(40vh,300px)] min-h-[200px]" : "h-[min(40vh,300px)] min-h-[200px]"} sm:h-[min(65vh,640px)] sm:p-8`}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
            >
              <ImageWithFallback
                key={`detail-img-${selectedImgIndex}-${currentImg}`}
                src={currentImg}
                alt={product.name}
                className="h-full w-full cursor-zoom-in object-contain animate-img-fade"
                fallbackClassName="flex h-full w-full items-center justify-center text-[#8A8576]"
                iconClassName="w-12 h-12 text-[#7C8B7C]"
                onClick={() => setIsImageViewerOpen(true)}
                onLoad={(event) => {
                  setIsPortraitImage(event.currentTarget.naturalHeight > event.currentTarget.naturalWidth);
                }}
                draggable={false}
              />

              <span
                aria-label={`第 ${selectedImgIndex + 1} 張，共 ${images.length} 張，點擊放大`}
                className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-[#2D2D2D]/65 px-2.5 py-1 text-[10px] text-white shadow-sm"
              >
                {images.length > 1 && (
                  <>
                    <span>{selectedImgIndex + 1} / {images.length}</span>
                    <span aria-hidden="true" className="h-3 border-l border-white/40" />
                  </>
                )}
                <ZoomIn className="h-3.5 w-3.5" />
                點擊放大
              </span>

              {product.isOnHot && (
                <span className="absolute top-3 left-3 px-2 py-0.5 text-xs sm:text-sm uppercase font-bold tracking-wider rounded-xs bg-rose-700 text-white">
                  熱銷推薦
                </span>
              )}
            </div>

            {/* Thumbnail list if multiple */}
            {canViewPv && images.length > 1 && (
              <div 
                ref={thumbnailsContainerRef}
                className="thumbnail-scroll mt-3 w-full max-w-5xl overflow-x-auto px-1 py-1 scroll-smooth sm:mt-4"
              >
                <div className="flex gap-2 w-max min-w-full justify-center px-1 pb-1">
                  {images.map((img, idx) => {
                    const isSelected = selectedImgIndex === idx;
                    return (
                      <button
                        key={`thumb-${idx}-${img.id || ''}`}
                        ref={isSelected ? activeThumbnailRef : null}
                        onClick={() => setSelectedImgIndex(idx)}
                        className={`w-12 h-12 sm:w-14 sm:h-14 rounded-xs p-1 bg-white border transition overflow-hidden cursor-pointer shrink-0 ${
                          isSelected
                            ? "border-[#7C8B7C] ring-2 ring-[#7C8B7C]/30"
                            : "border-[#E5E2D9] hover:border-[#D1C9BC] opacity-60 hover:opacity-100"
                        }`}
                        aria-label={`切換至第 ${idx + 1} 張圖片`}
                      >
                        <ImageWithFallback
                          src={formatImageUrl(img.src)}
                          alt="thumbnail"
                          className="w-full h-full object-contain pointer-events-none"
                          fallbackClassName="flex h-full w-full items-center justify-center text-[#8A8576]"
                          iconClassName="w-5 h-5 text-[#7C8B7C]"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 2. Product Details & Specifications */}
          <div className="mx-auto max-w-5xl space-y-5 px-4 py-5 text-[10px] sm:px-6 sm:py-8 sm:text-sm">
            {/* SKU, Category & Tags */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 font-mono rounded-xs bg-white text-[#8A8576] border border-[#E5E2D9]">
                {product.sku}
              </span>
              {product.categories.map((c, idx) => (
                <span
                  key={`cat-${idx}-${c.id || c.name}`}
                  className="px-2 py-0.5 uppercase tracking-wider font-semibold rounded-xs bg-white text-[#7C8B7C] border border-[#E5E2D9]"
                >
                  {c.name}
                </span>
              ))}
              {product.tags && product.tags.length > 0 && product.tags.map((t, idx) => (
                <span
                  key={`tag-${idx}-${t.id || t.name}`}
                  className="px-2 py-0.5 uppercase tracking-wider font-semibold rounded-xs bg-white text-[#8A8576] border border-dashed border-[#E5E2D9]"
                >
                  #{t.name}
                </span>
              ))}
            </div>

            {/* Title */}
            <h2 className="text-lg sm:text-xl font-light text-[#2D2D2D] leading-snug">
              {product.name}
            </h2>

            {/* Price Box */}
            <div className="bg-white p-3.5 sm:p-4 rounded-sm border border-[#E5E2D9] shadow-xs">
              <div className="flex items-baseline gap-3">                
                {product.regular_price > product.price && (
                  <span className="text-base sm:text-xl font-mono text-[#8A8576] line-through">
                    {formatNTD(product.regular_price)}
                  </span>
                )}
                <span className="text-xl sm:text-2xl font-mono font-bold text-[#2D2D2D] tracking-tight">
                  {formatNTD(product.price)}
                </span>                
                {canViewPv && (
                  <div className="flex items-center gap-2 whitespace-nowrap">
                    <span className="text-sm sm:text-base text-[#7C8B7C] font-medium">
                      {product.pv_usd ?? 0}PV
                    </span>
                    <span className="text-sm sm:text-base text-[#B06F73] font-medium">
                      {product.pv_ntd ?? 0}PV
                    </span>
                  </div>
                )}
              </div>
              {!product.in_stock && (
                <div className="mt-2 text-xs font-medium text-rose-700">
                  目前缺貨，暫停加入諮詢清單
                </div>
              )}
              
            </div>

            {/* Description & Key Features */}
            <div className="space-y-2">
              <h4 className="text-xs sm:text-sm font-semibold text-[#2D2D2D] uppercase tracking-[0.15em] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#7C8B7C]" />
                商品介紹
              </h4>

              <div className="bg-white p-4 sm:p-5 rounded-sm border border-[#E5E2D9] shadow-xs space-y-3">
                {product.short_description && (
                  <p className="text-xs sm:text-sm text-[#2D2D2D] leading-relaxed font-normal pb-3 border-b border-[#E5E2D9]/80">
                    {product.short_description}
                  </p>
                )}

                {/* Bulleted Feature List */}
                <ul className="space-y-2.5">
                  {(product.features && product.features.length > 0
                    ? product.features
                    : (product.description || "").split("\n").map(s => s.replace(/^[•\-\*\s]+/, "").trim()).filter(Boolean)
                  ).map((feature, idx) => (
                    <li key={`feat-${idx}`} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#6E6A5E] leading-relaxed">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#7C8B7C] shrink-0 mt-2" />
                      <span className="flex-1">{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Attributes / Specifications */}
            {product.attributes && product.attributes.length > 0 && (
              <div className="space-y-1.5">
                <h4 className="text-xs sm:text-sm font-semibold text-[#2D2D2D] uppercase tracking-[0.15em] flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#7C8B7C]" />
                  商品規格
                </h4>
                <div className="overflow-hidden rounded-xs border border-[#E5E2D9] bg-white text-xs sm:text-sm divide-y divide-[#E5E2D9]">
                  {product.attributes.map((attr, idx) => (
                    <div
                      key={`attr-${idx}-${attr.id || attr.name}`}
                      className="flex items-center justify-between gap-3 px-3 py-2"
                    >
                      <span className="shrink-0 font-medium text-[#8A8576]">{attr.name}</span>
                      <span className="min-w-0 break-words text-right font-mono text-[#2D2D2D]">{attr.terms.join(", ")}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 3. Sticky Bottom Action Bar */}
        <div className="z-20 shrink-0 border-t border-[#E5E2D9] bg-[#FAF9F6]/95 p-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] shadow-[0_-4px_16px_rgba(0,0,0,0.06)] backdrop-blur-md sm:p-4">
          <div className="mx-auto flex max-w-5xl items-center gap-2 sm:gap-3">
            {/* Quantity Selector */}
            <div className="flex shrink-0 items-center overflow-hidden rounded-sm border border-[#E5E2D9] bg-white text-[#2D2D2D] shadow-xs">
              <button
                type="button"
                onClick={() => setQty(Math.max(1, qty - 1))}
                disabled={!product.in_stock}
                className="flex h-8 w-7 cursor-pointer items-center justify-center text-xs text-[#8A8576] transition hover:bg-[#F0EEE6] hover:text-[#2D2D2D] disabled:cursor-not-allowed sm:text-sm"
                aria-label="減少數量"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="w-7 text-center font-mono text-xs font-bold sm:text-sm">
                {qty}
              </span>
              <button
                type="button"
                onClick={() => setQty(qty + 1)}
                disabled={!product.in_stock}
                className="flex h-8 w-7 cursor-pointer items-center justify-center text-xs text-[#8A8576] transition hover:bg-[#F0EEE6] hover:text-[#2D2D2D] disabled:cursor-not-allowed sm:text-sm"
                aria-label="增加數量"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            <ProductShareButton product={product} />

            {/* Add to Consultation List Button */}
            <button
              id="modal-add-to-quote-btn"
              onClick={handleAdd}
              disabled={!product.in_stock}
              className={`flex h-8 min-w-0 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-sm px-2 text-[11px] font-semibold uppercase tracking-wider shadow-xs transition-all active:scale-98 sm:px-3 sm:text-xs ${product.in_stock ? "bg-[#7C8B7C] text-white hover:bg-[#6A796A]" : "cursor-not-allowed bg-[#D1CEC4] text-[#8A8576]"}`}
            >
              <Plus className="h-3 w-3 shrink-0" />
              <span className="truncate">
                {product.in_stock ? `加入諮詢清單 (${formatNTD(product.price * qty)})` : "暫無供應"}
              </span>
            </button>
          </div>
        </div>

        {isImageViewerOpen && currentImg && (
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center touch-none bg-black/90 p-3 pb-14 sm:p-8 sm:pb-16"
            role="dialog"
            aria-modal="true"
            aria-label={`${product.name} 圖片瀏覽器`}
            onClick={handleViewerClick}
            onMouseMove={handleViewerMouseMove}
            onMouseUp={handleViewerMouseUp}
            onTouchStart={handleViewerTouchStart}
            onTouchMove={handleViewerTouchMove}
            onTouchEnd={handleViewerTouchEnd}
          >
            <button
              type="button"
              onClick={() => setIsImageViewerOpen(false)}
              className="absolute top-3 right-3 sm:top-6 sm:right-6 z-10 p-2.5 rounded-sm bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
              aria-label="關閉圖片瀏覽器"
            >
              <X className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handlePrevImage(e);
              }}
              className="hidden md:flex absolute left-3 lg:left-8 z-20 items-center justify-center w-10 h-10 lg:w-12 lg:h-12 rounded-full bg-[#2D2D2D]/85 hover:bg-[#2D2D2D] text-white shadow-lg transition cursor-pointer"
              aria-label="上一張圖片"
            >
              <ChevronLeft className="w-6 h-6 lg:w-7 lg:h-7" strokeWidth={2.5} />
            </button>

            <ImageWithFallback
              src={currentImg}
              alt={product.name}
              className={`max-w-full max-h-full object-contain select-none transition-transform duration-150 ${imageZoom > 1 ? "cursor-grab active:cursor-grabbing" : ""}`}
              fallbackClassName="flex max-w-full max-h-full items-center justify-center text-white"
              iconClassName="w-16 h-16"
              onClick={(e) => {
                e.stopPropagation();
                didViewerDrag.current = false;
              }}
              draggable={false}
              onMouseDown={handleViewerMouseDown}
              style={{
                transform: `translate(${imageOffset.x}px, ${imageOffset.y}px) scale(${imageZoom})`,
                transformOrigin: "center",
              }}
            />

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleNextImage(e);
              }}
              className="hidden md:flex absolute right-3 lg:right-8 z-20 items-center justify-center w-10 h-10 lg:w-12 lg:h-12 rounded-full bg-[#2D2D2D]/85 hover:bg-[#2D2D2D] text-white shadow-lg transition cursor-pointer"
              aria-label="下一張圖片"
            >
              <ChevronRight className="w-6 h-6 lg:w-7 lg:h-7" strokeWidth={2.5} />
            </button>

            <span className="absolute bottom-3 sm:bottom-5 left-1/2 z-20 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-xs text-white font-mono">
              {selectedImgIndex + 1} / {images.length}
            </span>

            <div className="absolute bottom-3 right-3 z-20 flex items-center gap-1 rounded-sm bg-black/60 p-1 text-white sm:bottom-5 sm:right-6">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  changeImageZoom(-0.5);
                }}
                disabled={imageZoom <= 1}
                className="flex h-9 w-9 items-center justify-center rounded-sm transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="縮小圖片"
              >
                <Minus className="h-5 w-5" />
              </button>
              <span className="min-w-12 text-center text-xs font-mono" aria-live="polite">
                {Math.round(imageZoom * 100)}%
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  changeImageZoom(0.5);
                }}
                disabled={imageZoom >= 4}
                className="flex h-9 w-9 items-center justify-center rounded-sm transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="放大圖片"
              >
                <Plus className="h-5 w-5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

