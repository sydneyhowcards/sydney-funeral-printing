import React, { useState, useRef, useCallback, useEffect } from 'react';
import ReactCrop, { Crop, PixelCrop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import { normalizeUploadUrl } from '@/lib/image-url';
import { X, Check, ZoomIn, ZoomOut, RotateCcw, Crop as CropIcon, Square, RectangleHorizontal, Monitor, Smartphone } from 'lucide-react';

interface ImageCropModalProps {
  imageSrc: string;
  onCropComplete: (croppedImageSrc: string) => void;
  onCancel: () => void;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 5;
const ZOOM_STEP = 0.25;

interface CropOption {
  id: string;
  label: string;
  aspect?: number; // undefined = freeform
  icon: React.ReactNode;
}

const CROP_OPTIONS: CropOption[] = [
  { id: 'free', label: 'Free', aspect: undefined, icon: <CropIcon className="w-4 h-4" /> },
  { id: '1:1', label: '1:1', aspect: 1, icon: <Square className="w-4 h-4" /> },
  { id: '4:3', label: '4:3', aspect: 4 / 3, icon: <RectangleHorizontal className="w-4 h-4" /> },
  { id: '3:4', label: '3:4', aspect: 3 / 4, icon: <Smartphone className="w-4 h-4" /> },
  { id: '16:9', label: '16:9', aspect: 16 / 9, icon: <Monitor className="w-4 h-4" /> },
  { id: '9:16', label: '9:16', aspect: 9 / 16, icon: <Smartphone className="w-4 h-4" /> },
  { id: '3:2', label: '3:2', aspect: 3 / 2, icon: <RectangleHorizontal className="w-4 h-4" /> },
  { id: '2:3', label: '2:3', aspect: 2 / 3, icon: <Smartphone className="w-4 h-4" /> },
];

export function ImageCropModal({ imageSrc, onCropComplete, onCancel }: ImageCropModalProps) {
  const [crop, setCrop] = useState<Crop>();
  const [completedCrop, setCompletedCrop] = useState<PixelCrop>();
  const [zoom, setZoom] = useState(1);
  const [selectedCropType, setSelectedCropType] = useState<string | null>(null);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [baseWidth, setBaseWidth] = useState<number>(0);
  const imgRef = useRef<HTMLImageElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Calculate base width when image loads
  const handleImageLoad = useCallback(() => {
    if (imgRef.current && containerRef.current) {
      const naturalW = imgRef.current.naturalWidth;
      const naturalH = imgRef.current.naturalHeight;
      const containerW = containerRef.current.clientWidth - 32; // 16px padding on each side
      const containerH = containerRef.current.clientHeight - 32;

      // Calculate the scale needed to fit the image entirely within the container
      const scaleW = containerW / naturalW;
      const scaleH = containerH / naturalH;
      const scaleToFit = Math.min(scaleW, scaleH);
      
      // Don't scale up small images initially, but scale down large ones to fit
      const initialScale = Math.min(1, scaleToFit);

      setBaseWidth(naturalW * initialScale);
      setImageLoaded(true);
    }
  }, []);

  // Zoom with buttons only
  const handleZoomIn = useCallback(() => {
    setZoom(prev => {
      const next = Math.min(MAX_ZOOM, Math.round((prev + ZOOM_STEP) * 100) / 100);
      if (next !== prev) {
        setCrop(undefined);
        setCompletedCrop(undefined);
        setSelectedCropType(null);
      }
      return next;
    });
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoom(prev => {
      const next = Math.max(MIN_ZOOM, Math.round((prev - ZOOM_STEP) * 100) / 100);
      if (next !== prev) {
        setCrop(undefined);
        setCompletedCrop(undefined);
        setSelectedCropType(null);
      }
      return next;
    });
  }, []);

  const handleZoomReset = useCallback(() => {
    setZoom(1);
    setCrop(undefined);
    setCompletedCrop(undefined);
    setSelectedCropType(null);
  }, []);

  // Scroll handling: normal scroll = vertical, Ctrl+scroll = horizontal
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey) {
        // Ctrl + scroll => horizontal scroll
        e.preventDefault();
        container.scrollLeft += e.deltaY;
      }
      // Normal scroll (no ctrl) => default browser vertical scroll — do nothing, let it happen
    };

    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => container.removeEventListener('wheel', handleWheel);
  }, []);

  // When user selects a crop type, prepare for drawing
  const handleSelectCropType = useCallback((option: CropOption) => {
    if (!imgRef.current || !imageLoaded) return;

    // If already selected, deselect (remove crop)
    if (selectedCropType === option.id) {
      setSelectedCropType(null);
      setCrop(undefined);
      setCompletedCrop(undefined);
      return;
    }

    // Set the new crop type and clear any existing crop 
    // so the user can click and drag to draw their own
    setSelectedCropType(option.id);
    setCrop(undefined);
    setCompletedCrop(undefined);
  }, [selectedCropType, imageLoaded]);

  // Get aspect ratio for ReactCrop (locks aspect when dragging)
  const getAspect = (): number | undefined => {
    if (!selectedCropType) return undefined;
    const option = CROP_OPTIONS.find(o => o.id === selectedCropType);
    return option?.aspect;
  };

  const handleSave = async () => {
    if (!completedCrop || !imgRef.current) {
      onCancel();
      return;
    }

    if (completedCrop.width === 0 || completedCrop.height === 0) {
      onCancel();
      return;
    }

    const image = imgRef.current;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // image.width/height reflect the zoomed rendered size, so scaleX/Y
    // correctly maps pixel crop coords back to natural dimensions
    const scaleX = image.naturalWidth / image.width;
    const scaleY = image.naturalHeight / image.height;

    canvas.width = completedCrop.width * scaleX;
    canvas.height = completedCrop.height * scaleY;

    ctx.drawImage(
      image,
      completedCrop.x * scaleX,
      completedCrop.y * scaleY,
      completedCrop.width * scaleX,
      completedCrop.height * scaleY,
      0,
      0,
      canvas.width,
      canvas.height
    );

    const base64Image = canvas.toDataURL('image/jpeg', 0.9);
    onCropComplete(base64Image);
  };

  const zoomPercent = Math.round(zoom * 100);
  const currentWidth = baseWidth * zoom;

  return (
    <div className="fixed inset-0 z-[1100] bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl overflow-hidden w-[850px] max-w-full flex flex-col">
        {/* Header with zoom controls */}
        <div className="px-4 py-2.5 flex items-center justify-between bg-slate-800 border-b border-slate-700">
          <h3 className="text-sm font-semibold text-white">Crop Image</h3>

          <div className="flex items-center gap-2">
            <button
              onClick={handleZoomOut}
              disabled={zoom <= MIN_ZOOM}
              className="w-8 h-8 flex items-center justify-center rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-300 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>

            <span className="text-xs font-mono text-slate-300 min-w-[45px] text-center select-none bg-slate-700/60 px-2 py-1 rounded">
              {zoomPercent}%
            </span>

            <button
              onClick={handleZoomIn}
              disabled={zoom >= MAX_ZOOM}
              className="w-8 h-8 flex items-center justify-center rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-300 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>

            {zoom !== 1 && (
              <button
                onClick={handleZoomReset}
                className="w-8 h-8 flex items-center justify-center rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-300 hover:text-white transition-colors"
                title="Reset Zoom"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button onClick={onCancel} className="p-1.5 hover:bg-slate-700 rounded text-slate-400 hover:text-white transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Crop Canvas Area — scrollable */}
        <div
          ref={containerRef}
          className="w-full bg-slate-900 flex items-start justify-center overflow-auto"
          style={{ height: '55vh' }}
        >
          <div className="p-4 inline-flex items-center justify-center" style={{ minWidth: '100%', minHeight: '100%' }}>
            <ReactCrop
              crop={selectedCropType ? crop : undefined}
              onChange={c => {
                if (selectedCropType) setCrop(c);
              }}
              onComplete={c => {
                if (selectedCropType) setCompletedCrop(c);
              }}
              aspect={getAspect()}
              disabled={!selectedCropType}
              style={{ maxWidth: 'none', maxHeight: 'none' }}
            >
              <img
                ref={imgRef}
                src={normalizeUploadUrl(imageSrc)}
                crossOrigin="anonymous"
                alt="Crop target"
                onLoad={handleImageLoad}
                style={{
                  width: imageLoaded ? `${currentWidth}px` : undefined,
                  maxWidth: 'none',
                  maxHeight: 'none',
                  display: 'block',
                }}
                draggable={false}
              />
            </ReactCrop>
          </div>
        </div>

        {/* Crop Type Selector */}
        <div className="px-4 py-3 bg-slate-50 border-t border-slate-200">
          <div className="flex items-center gap-1.5 mb-3 flex-wrap">
            <span className="text-xs font-medium text-slate-500 mr-2">Crop Ratio:</span>
            {CROP_OPTIONS.map(option => (
              <button
                key={option.id}
                onClick={() => handleSelectCropType(option)}
                className={`
                  px-3 py-1.5 text-xs font-medium rounded-lg flex items-center gap-1.5 transition-all
                  ${selectedCropType === option.id
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'bg-white text-slate-600 border border-slate-300 hover:border-primary hover:text-primary'
                  }
                `}
              >
                {option.icon}
                {option.label}
              </button>
            ))}
          </div>

          {/* Action buttons */}
          <div className="flex items-center justify-between">
            <p className="text-[11px] text-slate-400">
              {!selectedCropType
                ? 'Select a crop ratio above to start cropping'
                : 'Drag to reposition the crop area. Use zoom buttons for precision.'
              }
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={onCancel}
                className="px-4 py-2 text-sm font-semibold text-slate-600 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={!selectedCropType || !completedCrop}
                className="px-4 py-2 text-sm font-semibold text-primary-foreground bg-primary rounded-lg hover:bg-primary/90 flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <Check className="w-4 h-4" />
                Apply Crop
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
