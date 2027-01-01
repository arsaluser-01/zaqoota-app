import { OwnerMessage, ownerProgress } from './OwnerMessage';
import { DishOptionsEditor } from './DishOptionsEditor';
import React, { useState, useEffect, useRef } from 'react';
import {
  OwnerCategory,
  OwnerMenuItem,
  OwnerItemPhoto,
  OwnerDishModel,
  DishFormData,
} from '../../types/owner';
import {
  X,
  Box,
  AlertCircle,
  Sparkles,
  Camera,
  Upload,
  RefreshCw,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  ImageIcon,
  ArrowLeft,
  ArrowRight,
  Star,
  Info,
  ExternalLink,
} from 'lucide-react';
import {
  validatePhotoFile,
  uploadDishPhoto,
  uploadGalleryPhoto,
  fetchDishGalleryPhotos,
  deleteDishGalleryPhoto,
  updateGalleryPhotosOrder,
  updateDishPosterPath,
  updateMenuItem,
  createMenuItem,
  copyGalleryPhotoToPosters,
  copyPosterToGalleryPhotos,
  reconcileDishPhotosRpc,
  fetchOwnerMenuItemById,
  fetchDishActiveModel,
  uploadAndPublishDishModel,
  ModelUploadDiagnostic,
  normalizeIngredients,
  formatIngredientsForInput,
} from '../../lib/ownerApi';
import {
  getPosterUrl,
  getItemPhotoUrl,
  createItemPhotoSignedUrl,
  createOwnerModelSignedUrl,
} from '../../lib/supabase';
import { validateDishOptionGroups } from '../../lib/dishOptions';
import type { DishOptionGroup } from '../../types/menu';

export interface ModalPhotoItem {
  id: string; // unique client id
  isExisting: boolean;
  isCover: boolean;
  // If existing:
  existingType?: 'poster' | 'gallery';
  existingPath?: string;
  existingGalleryId?: string;
  // If newly selected:
  file?: File;
  previewUrl: string;
  fileName?: string;
  fileSize?: number;
  // Upload lifecycle:
  uploadStatus: 'idle' | 'uploading' | 'success' | 'failed';
  uploadedPath?: string;
  uploadedGalleryId?: string;
  uploadError?: string;
  // Display state (distinguishes successful uploads from display failures):
  displayError?: string;
  isDisplayBroken?: boolean;
}

interface DishModalProps {
  isOpen: boolean;
  onClose: () => void;
  categories: OwnerCategory[];
  initialItem: OwnerMenuItem | null;
  defaultCategoryId?: string | number | null;
  currency: string;
  restaurantId: string;
  onSave?: (
    formData: DishFormData,
    photoFile: File | null
  ) => Promise<{
    success: boolean;
    error?: string;
    createdItem?: OwnerMenuItem;
    photoUploadError?: string;
  }>;
  onPhotoUploadedAfterRetry?: (itemId: string | number, posterPath: string) => void;
  onDishSaved?: (savedItem: OwnerMenuItem) => void;
}

export const DishModal: React.FC<DishModalProps> = ({
  isOpen,
  onClose,
  categories,
  initialItem,
  defaultCategoryId,
  currency,
  restaurantId,
  onDishSaved,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [nameUr, setNameUr] = useState('');
  const [descriptionUr, setDescriptionUr] = useState('');
  const [price, setPrice] = useState('');
  const [categoryId, setCategoryId] = useState<string | number>('');
  const [ingredients, setIngredients] = useState('');
  const [portionSize, setPortionSize] = useState('');
  const [orderOptions, setOrderOptions] = useState<DishOptionGroup[]>([]);
  const [prepTime, setPrepTime] = useState('');
  const [isArchived, setIsArchived] = useState(false);

  // Photos management state
  const [photos, setPhotos] = useState<ModalPhotoItem[]>([]);
  const [removedGalleryPhotos, setRemovedGalleryPhotos] = useState<
    { id: string; storage_path: string }[]
  >([]);
  const [fileErrors, setFileErrors] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // 3D / AR section state (Stage 3A: Manual 3D Model Uploads)
  const [activeModel, setActiveModel] = useState<OwnerDishModel | null>(null);
  const [selectedGlb, setSelectedGlb] = useState<File | null>(null);
  const [selectedUsdz, setSelectedUsdz] = useState<File | null>(null);
  const [modelFileErrors, setModelFileErrors] = useState<string[]>([]);
  const [isUploadingModel, setIsUploadingModel] = useState(false);
  const [modelUploadStep, setModelUploadStep] = useState<string | null>(null);
  const [modelUploadError, setModelUploadError] = useState<string | null>(null);
  const [modelUploadSuccess, setModelUploadSuccess] = useState<string | null>(null);
  const [modelDiagnostic, setModelDiagnostic] = useState<ModelUploadDiagnostic | null>(null);
  const glbInputRef = useRef<HTMLInputElement | null>(null);
  const usdzInputRef = useRef<HTMLInputElement | null>(null);

  // Status & error states
  const [isSaving, setIsSaving] = useState(false);
  const [savingStep, setSavingStep] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savedItemId, setSavedItemId] = useState<string | number | null>(null);

  const inspectModel = async (path: string) => {
    const preview = window.open('about:blank', '_blank');
    if (!preview) { setModelUploadError('Allow popups to inspect your model.'); return; }
    preview.opener = null;
    const url = await createOwnerModelSignedUrl(path);
    if (url) preview.location.replace(url);
    else { preview.close(); setModelUploadError('Could not authorize this file. Check your connection and try again.'); }
  };

  // Clean up object URLs on unmount or reset
  const cleanupBlobUrls = (items: ModalPhotoItem[]) => {
    items.forEach((p) => {
      if (p.previewUrl && p.previewUrl.startsWith('blob:')) {
        try {
          URL.revokeObjectURL(p.previewUrl);
        } catch {
          // ignore
        }
      }
    });
  };

  useEffect(() => {
    if (isOpen) {
      if (initialItem) {
        setName(initialItem.name || '');
        setDescription(initialItem.description || '');
        setNameUr(initialItem.name_ur ?? '');
        setDescriptionUr(initialItem.description_ur ?? '');
        setPrice(initialItem.price !== undefined ? String(initialItem.price) : '');
        setCategoryId(initialItem.category_id || (categories[0]?.id ?? ''));
        setIngredients(formatIngredientsForInput(initialItem.ingredients));
        setPortionSize(initialItem.portion_size || '');
        setOrderOptions(initialItem.order_options ?? []);
        setPrepTime(
          typeof initialItem.preparation_time_minutes === 'number' && initialItem.preparation_time_minutes > 0
            ? String(initialItem.preparation_time_minutes)
            : ''
        );
        setIsArchived(Boolean(initialItem.is_archived));
        setSavedItemId(initialItem.id);

        // Build initial photos list
        const initialPhotos: ModalPhotoItem[] = [];

        // 1. Existing cover photo (poster_path)
        if (initialItem.poster_path) {
          const rawPoster = initialItem.poster_path;
          const isItemPhotoBucket = rawPoster.startsWith('item-photos/');
          const initialPreview = getPosterUrl(rawPoster) || '';

          initialPhotos.push({
            id: 'cover_existing',
            isExisting: true,
            isCover: true,
            existingType: isItemPhotoBucket ? 'gallery' : 'poster',
            existingPath: rawPoster,
            previewUrl: initialPreview,
            uploadStatus: 'success',
            uploadedPath: undefined,
          });

          // If the cover was saved to the private item-photos bucket, generate a signed URL
          // so the owner preview renders immediately instead of showing a broken image or private read error.
          createItemPhotoSignedUrl(rawPoster).then((signed) => {
            if (signed) {
              setPhotos((prev) =>
                prev.map((p) =>
                  p.id === 'cover_existing'
                    ? { ...p, previewUrl: signed, isDisplayBroken: false, displayError: undefined }
                    : p
                )
              );
            }
          });
        }

        setPhotos(initialPhotos);

        // 2. Fetch existing gallery photos from item_photos table
        fetchDishGalleryPhotos(restaurantId, initialItem.id).then(({ data, error }) => {
          if (!error && data && data.length > 0) {
            setPhotos((prev) => {
              const galleryItems: ModalPhotoItem[] = data.map((gp: OwnerItemPhoto) => ({
                id: `gallery_${gp.id}`,
                isExisting: true,
                isCover: false,
                existingType: 'gallery',
                existingPath: gp.storage_path,
                existingGalleryId: gp.id,
                previewUrl: gp.signed_url || getItemPhotoUrl(gp.storage_path) || '',
                uploadStatus: 'success',
                uploadedPath: undefined,
                uploadedGalleryId: gp.id,
                displayError: gp.load_error,
                isDisplayBroken: false,
              }));

              // If no cover photo was set, make the first gallery photo cover
              if (!prev.some((p) => p.isCover) && galleryItems.length > 0) {
                galleryItems[0].isCover = true;
              }

              return [...prev, ...galleryItems];
            });
          }
        });

        // Stage 3A: Load active 3D model for this dish
        fetchDishActiveModel(restaurantId, initialItem.id, initialItem.active_model_id).then((res) => {
          if (res.data) {
            setActiveModel(res.data);
          } else {
            setActiveModel(null);
          }
        });
      } else {
        setName('');
        setDescription('');
        setNameUr('');
        setDescriptionUr('');
        setPrice('');
        setCategoryId(defaultCategoryId || (categories[0]?.id ?? ''));
        setIngredients('');
        setPortionSize('');
        setOrderOptions([]);
        setPrepTime('');
        setIsArchived(false);
        setSavedItemId(null);
        setPhotos([]);
        setActiveModel(null);
      }

      setRemovedGalleryPhotos([]);
      setFileErrors([]);
      setErrorMessage(null);
      setIsSaving(false);
      setSavingStep(null);
      setSelectedGlb(null);
      setSelectedUsdz(null);
      setModelFileErrors([]);
      setIsUploadingModel(false);
      setModelUploadStep(null);
      setModelUploadError(null);
      setModelUploadSuccess(null);
      setModelDiagnostic(null);
      if (glbInputRef.current) glbInputRef.current.value = '';
      if (usdzInputRef.current) usdzInputRef.current.value = '';
    } else {
      cleanupBlobUrls(photos);
    }
    // Not `categories`: a menu reload while the dialog is open must not discard unsaved edits.
  }, [initialItem, defaultCategoryId, isOpen, restaurantId]);

  // Clean up object URLs on component unmount
  useEffect(() => {
    return () => {
      cleanupBlobUrls(photos);
    };
  }, []);

  if (!isOpen) return null;

  // Handle multiple photo selection
  const handlePhotoFilesSelect = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    const newErrors: string[] = [];
    const newItems: ModalPhotoItem[] = [];

    Array.from(fileList).forEach((file, index) => {
      const validation = validatePhotoFile(file);
      if (!validation.valid) {
        newErrors.push(`${file.name}: ${validation.error || 'Invalid photo file'}`);
        return;
      }

      const previewUrl = URL.createObjectURL(file);
      const uniqueId = `new_${Date.now()}_${index}_${Math.random().toString(36).substring(2, 6)}`;

      newItems.push({
        id: uniqueId,
        isExisting: false,
        isCover: false,
        file,
        previewUrl,
        fileName: file.name,
        fileSize: file.size,
        uploadStatus: 'idle',
      });
    });

    setFileErrors(newErrors);

    if (newItems.length > 0) {
      setPhotos((prev) => {
        const combined = [...prev, ...newItems];
        // If there's currently no cover photo, set the first item as cover
        if (!combined.some((p) => p.isCover) && combined.length > 0) {
          combined[0].isCover = true;
        }
        return combined;
      });
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Set designated cover photo
  const handleSetCoverPhoto = (photoId: string) => {
    setPhotos((prev) => {
      const selected = prev.find((p) => p.id === photoId);
      if (!selected) return prev;
      const updated = prev.map((p) => ({
        ...p,
        isCover: p.id === photoId,
      }));
      const cover = updated.find((p) => p.isCover);
      const rest = updated.filter((p) => !p.isCover);
      return cover ? [cover, ...rest] : updated;
    });
  };

  // Reorder photos
  const handleMovePhoto = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= photos.length) return;

    setPhotos((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[targetIndex];
      next[targetIndex] = temp;
      return next;
    });
  };

  // Remove a photo
  const handleRemovePhoto = (photoId: string) => {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === photoId);
      if (!target) return prev;

      if (target.previewUrl && target.previewUrl.startsWith('blob:')) {
        try {
          URL.revokeObjectURL(target.previewUrl);
        } catch {
          // ignore
        }
      }

      if (target.isExisting && target.existingType === 'gallery' && target.existingGalleryId) {
        setRemovedGalleryPhotos((r) => [
          ...r,
          { id: target.existingGalleryId!, storage_path: target.existingPath || '' },
        ]);
      }

      const remaining = prev.filter((p) => p.id !== photoId);

      // If removed item was cover photo, assign first remaining photo as cover
      if (target.isCover && remaining.length > 0) {
        remaining[0].isCover = true;
      }

      return remaining;
    });
  };

  // Stage 3A: 3D Model file selection handlers and validation
  const MAX_MODEL_FILE_SIZE = 50 * 1024 * 1024; // 50 MB limit

  const handleGlbSelect = (file: File | null) => {
    setModelFileErrors([]);
    setModelUploadError(null);
    setModelUploadSuccess(null);
    setModelDiagnostic(null);

    if (!file) {
      setSelectedGlb(null);
      return;
    }

    const errors: string[] = [];
    if (!/\.glb$/i.test(file.name)) {
      errors.push(`Invalid file format "${file.name}". Only .glb binary models are accepted.`);
    }
    if (file.size > MAX_MODEL_FILE_SIZE) {
      errors.push(
        `File "${file.name}" exceeds the 50 MB limit (${(file.size / (1024 * 1024)).toFixed(2)} MB).`
      );
    }

    if (errors.length > 0) {
      setModelFileErrors(errors);
      setSelectedGlb(null);
      if (glbInputRef.current) glbInputRef.current.value = '';
      return;
    }

    setSelectedGlb(file);
  };

  const handleUsdzSelect = (file: File | null) => {
    setModelFileErrors([]);
    setModelUploadError(null);
    setModelUploadSuccess(null);
    setModelDiagnostic(null);

    if (!file) {
      setSelectedUsdz(null);
      return;
    }

    const errors: string[] = [];
    if (!/\.usdz$/i.test(file.name)) {
      errors.push(`Invalid file format "${file.name}". Only .usdz models are accepted for iOS AR Quick Look.`);
    }
    if (file.size > MAX_MODEL_FILE_SIZE) {
      errors.push(
        `File "${file.name}" exceeds the 50 MB limit (${(file.size / (1024 * 1024)).toFixed(2)} MB).`
      );
    }

    if (errors.length > 0) {
      setModelFileErrors(errors);
      setSelectedUsdz(null);
      if (usdzInputRef.current) usdzInputRef.current.value = '';
      return;
    }

    setSelectedUsdz(file);
  };

  // Stage 3A: Standalone 3D Model Upload & Publication
  const handleUploadAndPublishModel = async () => {
    const currentItemId = savedItemId || initialItem?.id;
    if (!currentItemId) {
      setModelUploadError('Please save the dish first before uploading 3D model files.');
      return;
    }

    if (!selectedGlb) {
      setModelUploadError('A GLB model file is required to publish a 3D model.');
      return;
    }

    if (isUploadingModel || isSaving) return; // Prevent double submissions

    setIsUploadingModel(true);
    setModelUploadError(null);
    setModelUploadSuccess(null);
    setModelDiagnostic(null);
    setModelFileErrors([]);

    try {
      const res = await uploadAndPublishDishModel({
        restaurantId,
        itemId: currentItemId,
        glbFile: selectedGlb,
        usdzFile: selectedUsdz,
        onProgress: (step) => setModelUploadStep(step),
      });

      if (!res.success || res.error) {
        setModelUploadError(res.error || 'Failed to publish 3D model.');
        setModelDiagnostic(res.diagnostic || null);
        setIsUploadingModel(false);
        setModelUploadStep(null);
        return;
      }

      setModelUploadSuccess('3D model successfully published and active for this dish!');
      setModelDiagnostic(null);
      setSelectedGlb(null);
      setSelectedUsdz(null);
      if (glbInputRef.current) glbInputRef.current.value = '';
      if (usdzInputRef.current) usdzInputRef.current.value = '';

      // Reload authoritative model from Supabase
      if (res.model) {
        setActiveModel(res.model);
      } else {
        const refreshedModel = await fetchDishActiveModel(restaurantId, currentItemId, res.result?.model_id);
        setActiveModel(refreshedModel.data);
      }

      // Reload authoritative dish from Supabase so dashboard state gets updated active_model_id
      const refreshedDish = await fetchOwnerMenuItemById(restaurantId, currentItemId);
      if (refreshedDish.data && onDishSaved) {
        onDishSaved(refreshedDish.data);
      }
    } catch (err: any) {
      setModelUploadError(err?.message || 'Unexpected error publishing 3D model.');
    } finally {
      setIsUploadingModel(false);
      setModelUploadStep(null);
    }
  };

  // Single-Click Save Workflow (Requirements 9, 10, 11, 12)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return; // Prevent double clicks

    if (!name.trim()) {
      setErrorMessage('Dish name is required.');
      return;
    }

    const numPrice = parseFloat(price);
    if (isNaN(numPrice) || numPrice < 0) {
      setErrorMessage('Please enter a valid price (greater than or equal to 0).');
      return;
    }

    if (!categoryId) {
      setErrorMessage('Please select a category.');
      return;
    }

    const optionErrors = validateDishOptionGroups(orderOptions);
    if (optionErrors.length) {
      setErrorMessage(optionErrors[0]);
      return;
    }

    setErrorMessage(null);
    setFileErrors([]);
    setIsSaving(true);

    try {
      let currentItemId = savedItemId;
      let dishRecord: OwnerMenuItem | null = initialItem;
      const preciseErrors: string[] = [];

      const parsedPrepTime = prepTime.trim() ? parseInt(prepTime, 10) : null;
      const validPrepTime =
        parsedPrepTime && !isNaN(parsedPrepTime) && parsedPrepTime > 0 ? parsedPrepTime : null;

      const ingredientsArray = normalizeIngredients(ingredients);

      // STEP 1: Save dish details first internally (Requirement 9)
      if (currentItemId && initialItem) {
        setSavingStep('Updating dish details...');
        const { data, error } = await updateMenuItem(currentItemId, restaurantId, {
          name: name.trim(),
          description: description.trim(),
          name_ur: nameUr,
          description_ur: descriptionUr,
          price: numPrice,
          category_id: categoryId,
          ingredients: ingredientsArray,
          portion_size: portionSize.trim() || undefined,
          order_options: orderOptions,
          preparation_time_minutes: validPrepTime,
          is_archived: isArchived,
        });

        if (error) {
          setIsSaving(false);
          setSavingStep(null);
          setErrorMessage(`Failed to update dish details: ${error}`);
          return;
        }
        dishRecord = data;
      } else if (!currentItemId) {
        setSavingStep('Creating dish record...');
        const { data, error } = await createMenuItem(
          restaurantId,
          {
            name: name.trim(),
            description: description.trim(),
            name_ur: nameUr,
            description_ur: descriptionUr,
            price: numPrice,
            category_id: categoryId,
            ingredients: ingredientsArray,
            portion_size: portionSize.trim() || undefined,
            order_options: orderOptions,
            preparation_time_minutes: validPrepTime,
            is_archived: isArchived,
          },
          1
        );

        if (error || !data) {
          setIsSaving(false);
          setSavingStep(null);
          setErrorMessage(`Failed to create dish: ${error || 'Unknown error'}`);
          return;
        }

        dishRecord = data;
        currentItemId = data.id;
        setSavedItemId(data.id);
      }

      if (!currentItemId || !dishRecord) {
        setIsSaving(false);
        setSavingStep(null);
        setErrorMessage('Failed to resolve dish ID for photo association.');
        return;
      }

      // STEP 2: Process Cover Photo & Gallery Photos
      const designatedCover = photos.find((p) => p.isCover);
      const galleryPhotosList = photos.filter((p) => !p.isCover);

      let anyUploadFailed = false;
      const updatedPhotos = [...photos];

      // A. Process Cover Photo
      // Requirement: Cover photo paths must always refer to files in the posters bucket.
      // Requirement: When changing the cover, preserve the previous cover until the new one is successfully saved.
      const previousCoverPath = dishRecord.poster_path || null;
      let resolvedPosterPath: string | null = previousCoverPath;
      let coverSaveFailed = false;
      let isCoverPromotionHandledViaRpc = false;

      if (designatedCover) {
        let newPosterPathToSet: string | null = null;

        // Sub-case 1: Newly selected file that needs uploading to posters bucket
        if (!designatedCover.isExisting && designatedCover.file && designatedCover.uploadStatus !== 'success') {
          setSavingStep('Uploading cover photo to posters bucket...');
          const coverIndex = updatedPhotos.findIndex((p) => p.id === designatedCover.id);
          if (coverIndex !== -1) {
            updatedPhotos[coverIndex].uploadStatus = 'uploading';
            setPhotos([...updatedPhotos]);
          }

          const { posterPath, error: coverUploadErr } = await uploadDishPhoto(
            restaurantId,
            currentItemId,
            designatedCover.file
          );

          if (coverUploadErr || !posterPath) {
            coverSaveFailed = true;
            anyUploadFailed = true;
            const errDetail = coverUploadErr || 'Upload to posters bucket failed';
            preciseErrors.push(`Cover photo "${designatedCover.fileName || 'cover'}": ${errDetail}`);
            if (coverIndex !== -1) {
              updatedPhotos[coverIndex].uploadStatus = 'failed';
              updatedPhotos[coverIndex].uploadError = errDetail;
            }
          } else {
            newPosterPathToSet = posterPath;
            if (coverIndex !== -1) {
              updatedPhotos[coverIndex].uploadedPath = posterPath;
            }
          }
        }
        // Sub-case 2: Already uploaded to posters bucket in a previous attempt
        else if (!designatedCover.isExisting && (designatedCover.uploadedPath || designatedCover.uploadStatus === 'success')) {
          newPosterPathToSet = designatedCover.uploadedPath || null;
        }

        // Sub-case 3: Existing gallery photo promoted to cover
        // Requirement 3: When promoting an existing gallery image to cover:
        //   - Copy the selected image into the public posters bucket.
        //   - Preserve the previous cover by copying it into the private item-photos bucket.
        //   - Reconcile the promoted photo's previous gallery record.
        //   - Preserve all other gallery photos.
        // Requirement 4: Complete required Storage transfers before changing database references.
        // Requirement 5: Use a transactional Supabase RPC for the related database changes if one is already available.
        //   If not, do not invent an RPC or silently assume multiple client writes are atomic. Report the missing backend requirement.
        else if (designatedCover.isExisting && designatedCover.existingType === 'gallery' && designatedCover.existingPath) {
          isCoverPromotionHandledViaRpc = true;
          const coverIndex = updatedPhotos.findIndex((p) => p.id === designatedCover.id);

          // 1. Storage transfer for promoted cover -> public posters bucket
          let copiedPath: string | null = null;
          if (designatedCover.uploadedPath && !designatedCover.uploadedPath.startsWith('item-photos/')) {
            copiedPath = designatedCover.uploadedPath;
          } else {
            setSavingStep('Promoting gallery photo to posters bucket...');
            if (coverIndex !== -1) {
              updatedPhotos[coverIndex].uploadStatus = 'uploading';
              setPhotos([...updatedPhotos]);
            }

            const { posterPath: resPosterPath, error: copyErr } = await copyGalleryPhotoToPosters(
              restaurantId,
              currentItemId,
              designatedCover.existingPath
            );

            if (copyErr || !resPosterPath) {
              coverSaveFailed = true;
              anyUploadFailed = true;
              const errDetail = copyErr || 'Failed to copy gallery photo to posters bucket';
              preciseErrors.push(`Promote cover photo: ${errDetail}`);
              if (coverIndex !== -1) {
                updatedPhotos[coverIndex].uploadStatus = 'failed';
                updatedPhotos[coverIndex].uploadError = errDetail;
              }
            } else {
              copiedPath = resPosterPath;
              if (coverIndex !== -1) {
                updatedPhotos[coverIndex].uploadedPath = resPosterPath;
              }
            }
          }
          newPosterPathToSet = copiedPath;

          // 2. Storage transfer for demoted previous cover -> private item-photos bucket
          const demotedCover = updatedPhotos.find((p) => !p.isCover && p.existingType === 'poster');
          let demotedGalleryPath: string | null = null;

          if (!coverSaveFailed && demotedCover && demotedCover.existingPath) {
            if (demotedCover.uploadedPath && !demotedCover.uploadedPath.startsWith('posters/')) {
              demotedGalleryPath = demotedCover.uploadedPath;
            } else {
              setSavingStep('Preserving previous cover in item-photos bucket...');
              const demotedIndex = updatedPhotos.findIndex((p) => p.id === demotedCover.id);
              if (demotedIndex !== -1) {
                updatedPhotos[demotedIndex].uploadStatus = 'uploading';
                setPhotos([...updatedPhotos]);
              }

              const { storagePath: copiedDemotedPath, error: demoteErr } = await copyPosterToGalleryPhotos(
                restaurantId,
                currentItemId,
                demotedCover.existingPath
              );

              if (demoteErr || !copiedDemotedPath) {
                coverSaveFailed = true;
                anyUploadFailed = true;
                const errDetail = demoteErr || 'Failed to preserve previous cover in item-photos bucket';
                preciseErrors.push(`Preserve previous cover: ${errDetail}`);
                if (demotedIndex !== -1) {
                  updatedPhotos[demotedIndex].uploadStatus = 'failed';
                  updatedPhotos[demotedIndex].uploadError = errDetail;
                }
              } else {
                demotedGalleryPath = copiedDemotedPath;
                if (demotedIndex !== -1) {
                  updatedPhotos[demotedIndex].uploadedPath = copiedDemotedPath;
                  updatedPhotos[demotedIndex].existingPath = copiedDemotedPath;
                  updatedPhotos[demotedIndex].existingType = 'gallery';
                  updatedPhotos[demotedIndex].uploadStatus = 'success';
                }
              }
            }
          }

          // 3. Database reconciliation: invoke transactional RPC if available (Requirement 5)
          if (!coverSaveFailed && newPosterPathToSet) {
            setSavingStep('Reconciling cover and gallery via transactional RPC...');

            // Requirement: p_gallery_orders must contain every remaining existing gallery record
            // except the promoted photo and the newly demoted cover.
            // Never send the promoted photo's old gallery ID in p_gallery_orders.
            const remainingExistingGallery = updatedPhotos.filter((p) => {
              if (p.isCover) return false;
              if (p.id === designatedCover.id) return false;
              if (designatedCover.existingGalleryId && p.existingGalleryId === designatedCover.existingGalleryId) return false;
              if (demotedCover && p.id === demotedCover.id) return false;
              return !!p.existingGalleryId;
            });

            // The RPC assigns sort_order = 1 to the demoted cover if present.
            // Remaining gallery records sequentially receive sort_order starting at 2 (or 1 if no demoted cover).
            const startOrder = demotedGalleryPath ? 2 : 1;
            const targetGalleryOrders = remainingExistingGallery.map((p, idx) => ({
              id: p.existingGalleryId!,
              sort_order: idx + startOrder,
            }));

            const rpcResult = await reconcileDishPhotosRpc({
              restaurantId,
              itemId: currentItemId,
              newPosterPath: newPosterPathToSet,
              promotedGalleryId: designatedCover.existingGalleryId || null,
              demotedStoragePath: demotedGalleryPath,
              galleryOrders: targetGalleryOrders,
            });

            if (rpcResult.isRpcMissing) {
              coverSaveFailed = true;
              anyUploadFailed = true;
              preciseErrors.push(
                'Missing backend requirement: The transactional Supabase RPC "public.reconcile_dish_photos" is required for atomic cover switching and is not yet deployed on the backend. Storage transfers completed successfully and all files are preserved in Storage, but database reconciliation was safely halted to prevent non-atomic data corruption.'
              );
            } else if (rpcResult.error || !rpcResult.data?.success) {
              coverSaveFailed = true;
              anyUploadFailed = true;
              preciseErrors.push(`Database reconciliation failed: ${rpcResult.error || 'The RPC did not report success.'}`);
            } else {
              resolvedPosterPath = rpcResult.data.new_poster_path || newPosterPathToSet;
              if (coverIndex !== -1) {
                updatedPhotos[coverIndex].uploadStatus = 'success';
                updatedPhotos[coverIndex].isExisting = true;
                updatedPhotos[coverIndex].existingType = 'poster';
                updatedPhotos[coverIndex].existingPath = resolvedPosterPath;
                updatedPhotos[coverIndex].uploadedPath = resolvedPosterPath;
                updatedPhotos[coverIndex].uploadError = undefined;
                updatedPhotos[coverIndex].previewUrl = getPosterUrl(resolvedPosterPath) || updatedPhotos[coverIndex].previewUrl;
                updatedPhotos[coverIndex].isDisplayBroken = false;
                updatedPhotos[coverIndex].displayError = undefined;
              }
              if (demotedCover) {
                const demotedIndex = updatedPhotos.findIndex((p) => p.id === demotedCover.id);
                if (demotedIndex !== -1) {
                  updatedPhotos[demotedIndex].existingGalleryId = rpcResult.data.new_gallery_id || updatedPhotos[demotedIndex].existingGalleryId;
                  updatedPhotos[demotedIndex].existingType = 'gallery';
                  updatedPhotos[demotedIndex].uploadStatus = 'success';
                  updatedPhotos[demotedIndex].uploadError = undefined;
                }
              }
            }
          }
        }
        // Sub-case 4: Existing poster cover preserved
        else if (designatedCover.isExisting && designatedCover.existingType === 'poster') {
          // If the stored path in menu_items was an item-photos path (e.g. from the previous bug),
          // migrate it by copying to posters bucket now!
          if (designatedCover.existingPath && (designatedCover.existingPath.startsWith('item-photos/') || designatedCover.isDisplayBroken)) {
            setSavingStep('Migrating cover photo to posters bucket...');
            const { posterPath: migratedPath, error: migErr } = await copyGalleryPhotoToPosters(
              restaurantId,
              currentItemId,
              designatedCover.existingPath
            );
            if (!migErr && migratedPath) {
              newPosterPathToSet = migratedPath;
            } else {
              newPosterPathToSet = designatedCover.existingPath;
            }
          } else {
            newPosterPathToSet = designatedCover.existingPath || null;
          }
        }

        // Apply poster_path database update for non-promotion cases if a verified path exists and no upload failure occurred
        if (!isCoverPromotionHandledViaRpc && !coverSaveFailed && newPosterPathToSet) {
          if (newPosterPathToSet !== previousCoverPath) {
            setSavingStep('Updating dish cover reference in database...');
            const { error: patchErr } = await updateDishPosterPath(currentItemId, restaurantId, newPosterPathToSet);
            if (patchErr) {
              coverSaveFailed = true;
              anyUploadFailed = true;
              preciseErrors.push(`Failed to link cover photo in database: ${patchErr}`);
              const coverIndex = updatedPhotos.findIndex((p) => p.id === designatedCover.id);
              if (coverIndex !== -1) {
                updatedPhotos[coverIndex].uploadStatus = 'failed';
                updatedPhotos[coverIndex].uploadError = patchErr;
              }
            } else {
              resolvedPosterPath = newPosterPathToSet;
              const coverIndex = updatedPhotos.findIndex((p) => p.id === designatedCover.id);
              if (coverIndex !== -1) {
                updatedPhotos[coverIndex].uploadStatus = 'success';
                updatedPhotos[coverIndex].isExisting = true;
                updatedPhotos[coverIndex].existingType = 'poster';
                updatedPhotos[coverIndex].existingPath = newPosterPathToSet;
                updatedPhotos[coverIndex].uploadedPath = newPosterPathToSet;
                updatedPhotos[coverIndex].uploadError = undefined;
                updatedPhotos[coverIndex].previewUrl = getPosterUrl(newPosterPathToSet) || updatedPhotos[coverIndex].previewUrl;
                updatedPhotos[coverIndex].isDisplayBroken = false;
                updatedPhotos[coverIndex].displayError = undefined;
              }
            }
          } else {
            resolvedPosterPath = newPosterPathToSet;
            const coverIndex = updatedPhotos.findIndex((p) => p.id === designatedCover.id);
            if (coverIndex !== -1) {
              updatedPhotos[coverIndex].uploadStatus = 'success';
              updatedPhotos[coverIndex].isExisting = true;
              updatedPhotos[coverIndex].existingType = 'poster';
              updatedPhotos[coverIndex].existingPath = newPosterPathToSet;
              updatedPhotos[coverIndex].uploadError = undefined;
            }
          }
        }
      } else {
        // User explicitly cleared cover photo
        if (previousCoverPath !== null) {
          setSavingStep('Clearing cover photo reference in database...');
          const { error: clearErr } = await updateDishPosterPath(currentItemId, restaurantId, null);
          if (clearErr) {
            preciseErrors.push(`Clearing cover photo failed: ${clearErr}`);
          } else {
            resolvedPosterPath = null;
          }
        }
      }

      // B. Process Gallery Photos (only if cover promotion didn't fail or get halted)
      let anyNewGalleryPhotosUploaded = false;
      if (!coverSaveFailed) {
      // Requirement: Gallery photo paths must refer to files in the item-photos bucket.
      for (let i = 0; i < galleryPhotosList.length; i++) {
        const item = galleryPhotosList[i];
        const globalIndex = updatedPhotos.findIndex((p) => p.id === item.id);
        const targetOrder = i + 1;

        // Skip if already successfully uploaded or existing
        if (!item.isExisting && item.uploadStatus !== 'success' && item.file) {
          setSavingStep(`Uploading gallery photo ${i + 1} of ${galleryPhotosList.length}...`);

          if (globalIndex !== -1) {
            updatedPhotos[globalIndex].uploadStatus = 'uploading';
            setPhotos([...updatedPhotos]);
          }

          const { data: galleryRecord, error: galleryUploadErr } = await uploadGalleryPhoto(
            restaurantId,
            currentItemId,
            item.file,
            targetOrder
          );

          if (galleryUploadErr || !galleryRecord) {
            anyUploadFailed = true;
            const errDetail = galleryUploadErr || 'Gallery upload failed';
            preciseErrors.push(`Gallery photo "${item.fileName || `Photo #${i + 1}`}": ${errDetail}`);
            if (globalIndex !== -1) {
              updatedPhotos[globalIndex].uploadStatus = 'failed';
              updatedPhotos[globalIndex].uploadError = errDetail;
            }
          } else {
            anyNewGalleryPhotosUploaded = true;
            if (globalIndex !== -1) {
              updatedPhotos[globalIndex].uploadStatus = 'success';
              updatedPhotos[globalIndex].isExisting = true;
              updatedPhotos[globalIndex].existingType = 'gallery';
              updatedPhotos[globalIndex].existingPath = galleryRecord.storage_path;
              updatedPhotos[globalIndex].existingGalleryId = galleryRecord.id;
              updatedPhotos[globalIndex].uploadedPath = galleryRecord.storage_path;
              updatedPhotos[globalIndex].uploadedGalleryId = galleryRecord.id;
              updatedPhotos[globalIndex].uploadError = undefined;
              if (galleryRecord.signed_url) {
                updatedPhotos[globalIndex].previewUrl = galleryRecord.signed_url;
              }
              updatedPhotos[globalIndex].isDisplayBroken = false;
              updatedPhotos[globalIndex].displayError = undefined;
            }
          }
        }
      }

      // C. Persist gallery order as unique sequential values across ALL gallery items
      // Requirement: Do not use separate client-side database writes for the cover-switch reconciliation.
      // When cover promotion was handled via the transactional RPC and no new gallery items were uploaded,
      // the RPC has already updated all gallery records and sort orders in a single atomic transaction.
      const shouldUpdateGalleryOrder = !isCoverPromotionHandledViaRpc || anyNewGalleryPhotosUploaded;
      if (shouldUpdateGalleryOrder) {
        const allGalleryWithRecords = updatedPhotos
          .filter((p) => !p.isCover && (p.existingGalleryId || p.uploadedGalleryId))
          .map((p, idx) => ({
            id: (p.existingGalleryId || p.uploadedGalleryId)!,
            sort_order: idx + 1, // Guaranteed unique sequential 1, 2, 3...
          }));

        if (allGalleryWithRecords.length > 0) {
          setSavingStep('Updating gallery sort order...');
          const { error: orderErr } = await updateGalleryPhotosOrder(restaurantId, allGalleryWithRecords);
          if (orderErr) {
            preciseErrors.push(`Failed to update photo sort order: ${orderErr}`);
          }
        }
      }

      // D. Clean up removed gallery photos
      if (removedGalleryPhotos.length > 0) {
        setSavingStep('Cleaning up removed gallery photos...');
        for (const rem of removedGalleryPhotos) {
          const { error: delErr } = await deleteDishGalleryPhoto(rem.id, restaurantId);
          if (delErr) {
            preciseErrors.push(`Failed to delete removed photo: ${delErr}`);
          }
        }
        setRemovedGalleryPhotos([]);
      }
      }

      // STEP 2.5: If 3D model (GLB) was selected, upload and activate via RPC
      if (selectedGlb && currentItemId) {
        setSavingStep('Uploading and activating 3D model...');
        const modelRes = await uploadAndPublishDishModel({
          restaurantId,
          itemId: currentItemId,
          glbFile: selectedGlb,
          usdzFile: selectedUsdz,
          onProgress: (step) => setSavingStep(step),
        });

        if (!modelRes.success) {
          preciseErrors.push(`3D Model publication failed: ${modelRes.error}`);
        } else {
          setSelectedGlb(null);
          setSelectedUsdz(null);
          if (glbInputRef.current) glbInputRef.current.value = '';
          if (usdzInputRef.current) usdzInputRef.current.value = '';
          if (modelRes.model) {
            setActiveModel(modelRes.model);
          }
        }
      }

      // STEP 3: Refresh authoritative state from database (Requirement: Reload authoritative database state)
      setSavingStep('Refreshing saved records from database...');
      const [freshGalleryRes, authoritativeDishRes] = await Promise.all([
        fetchDishGalleryPhotos(restaurantId, currentItemId),
        fetchOwnerMenuItemById(restaurantId, currentItemId),
      ]);

      const freshGallery = freshGalleryRes.data;
      if (freshGalleryRes.error) {
        preciseErrors.push(`Failed to refresh saved gallery records: ${freshGalleryRes.error}`);
      }

      const authoritativeDish = authoritativeDishRes.data;
      if (authoritativeDishRes.error) {
        preciseErrors.push(`Failed to reload dish from database: ${authoritativeDishRes.error}`);
      }

      // Sync photos state from authoritative database records only on successful save
      if (!coverSaveFailed && !anyUploadFailed && preciseErrors.length === 0) {
        if (freshGallery && freshGallery.length > 0) {
          const refreshedMap = new Map(freshGallery.map((fg) => [fg.id, fg]));
          const mergedPhotos = updatedPhotos.map((p) => {
            if (p.isCover) {
              return {
                ...p,
                isExisting: true,
                existingType: 'poster' as const,
                existingPath: authoritativeDish?.poster_path || resolvedPosterPath || p.existingPath,
                previewUrl: (authoritativeDish?.poster_path || resolvedPosterPath)
                  ? (getPosterUrl(authoritativeDish?.poster_path || resolvedPosterPath) || p.previewUrl)
                  : p.previewUrl,
                uploadStatus: 'success' as const,
                isDisplayBroken: false,
                displayError: undefined,
              };
            }
            const gid = p.existingGalleryId || p.uploadedGalleryId;
            const matched = gid ? refreshedMap.get(gid) : undefined;
            if (matched) {
              return {
                ...p,
                isExisting: true,
                uploadStatus: 'success' as const,
                existingType: 'gallery' as const,
                existingGalleryId: matched.id,
                existingPath: matched.storage_path,
                previewUrl: matched.signed_url || p.previewUrl,
                displayError: matched.load_error,
                isDisplayBroken: false,
              };
            }
            return p;
          });
          setPhotos(mergedPhotos);
        } else {
          setPhotos(updatedPhotos);
        }
      } else {
        // When any operation fails, preserve the user's selected cover and photo previews without stale overwrites
        setPhotos(updatedPhotos);
      }

      const finalSavedItem: OwnerMenuItem = authoritativeDish || {
        ...dishRecord,
        name: name.trim(),
        description: description.trim(),
        name_ur: nameUr,
        description_ur: descriptionUr,
        price: numPrice,
        category_id: categoryId,
        poster_path: resolvedPosterPath,
        photos: freshGallery || [],
      };
      if (freshGallery) {
        finalSavedItem.photos = freshGallery;
      }

      if (onDishSaved) {
        onDishSaved(finalSavedItem);
      }

      setIsSaving(false);
      setSavingStep(null);

      // STEP 4: Outcome Handling
      // Requirement: Prevent partial failures from silently closing the modal.
      if (anyUploadFailed || preciseErrors.length > 0) {
        setErrorMessage(
          `Dish details were saved, but some operations reported errors:\n• ${preciseErrors.join(
            '\n• '
          )}\n\nSuccessfully uploaded photos have been preserved. You can retry the failed files below.`
        );
      } else {
        onClose();
      }
    } catch (err: any) {
      setIsSaving(false);
      setSavingStep(null);
      setErrorMessage(err?.message || 'An unexpected error occurred while saving.');
    }
  };

  // Retry ONLY the failed photo uploads (Requirement: Allow safe retry without duplicate uploads)
  const handleRetryFailedUploads = async () => {
    if (isSaving || !savedItemId) return;

    const failedItems = photos.filter((p) => p.uploadStatus === 'failed');
    if (failedItems.length === 0) return;

    setIsSaving(true);
    setErrorMessage(null);

    const updatedPhotos = [...photos];
    const retryErrors: string[] = [];
    let stillFailing = false;

    for (const failedItem of failedItems) {
      const idx = updatedPhotos.findIndex((p) => p.id === failedItem.id);
      if (idx === -1) continue;

      setSavingStep(`Retrying upload for ${failedItem.fileName || 'photo'}...`);
      updatedPhotos[idx].uploadStatus = 'uploading';
      setPhotos([...updatedPhotos]);

      if (failedItem.isCover) {
        if (failedItem.file) {
          const { posterPath, error: coverErr } = await uploadDishPhoto(
            restaurantId,
            savedItemId,
            failedItem.file
          );

          if (coverErr || !posterPath) {
            stillFailing = true;
            const errDetail = coverErr || 'Upload failed on retry';
            retryErrors.push(`Cover photo: ${errDetail}`);
            updatedPhotos[idx].uploadStatus = 'failed';
            updatedPhotos[idx].uploadError = errDetail;
          } else {
            const { error: patchErr } = await updateDishPosterPath(savedItemId, restaurantId, posterPath);
            if (patchErr) {
              stillFailing = true;
              retryErrors.push(`Failed to link cover photo in database: ${patchErr}`);
              updatedPhotos[idx].uploadStatus = 'failed';
              updatedPhotos[idx].uploadError = patchErr;
            } else {
              updatedPhotos[idx].uploadStatus = 'success';
              updatedPhotos[idx].isExisting = true;
              updatedPhotos[idx].existingType = 'poster';
              updatedPhotos[idx].existingPath = posterPath;
              updatedPhotos[idx].uploadedPath = posterPath;
              updatedPhotos[idx].previewUrl = getPosterUrl(posterPath) || updatedPhotos[idx].previewUrl;
              updatedPhotos[idx].uploadError = undefined;
              updatedPhotos[idx].isDisplayBroken = false;
            }
          }
        } else if (failedItem.isExisting && failedItem.existingType === 'gallery' && failedItem.existingPath) {
          const { posterPath: copiedPath, error: copyErr } = await copyGalleryPhotoToPosters(
            restaurantId,
            savedItemId,
            failedItem.existingPath
          );
          if (copyErr || !copiedPath) {
            stillFailing = true;
            const errDetail = copyErr || 'Failed to copy to posters on retry';
            retryErrors.push(`Cover photo: ${errDetail}`);
            updatedPhotos[idx].uploadStatus = 'failed';
            updatedPhotos[idx].uploadError = errDetail;
          } else {
            const { error: patchErr } = await updateDishPosterPath(savedItemId, restaurantId, copiedPath);
            if (patchErr) {
              stillFailing = true;
              retryErrors.push(`Failed to update cover photo reference: ${patchErr}`);
              updatedPhotos[idx].uploadStatus = 'failed';
              updatedPhotos[idx].uploadError = patchErr;
            } else {
              updatedPhotos[idx].uploadStatus = 'success';
              updatedPhotos[idx].isExisting = true;
              updatedPhotos[idx].existingType = 'poster';
              updatedPhotos[idx].existingPath = copiedPath;
              updatedPhotos[idx].uploadedPath = copiedPath;
              updatedPhotos[idx].previewUrl = getPosterUrl(copiedPath) || updatedPhotos[idx].previewUrl;
              updatedPhotos[idx].uploadError = undefined;
              updatedPhotos[idx].isDisplayBroken = false;
            }
          }
        }
      } else {
        if (failedItem.file) {
          const { data: galleryRecord, error: galErr } = await uploadGalleryPhoto(
            restaurantId,
            savedItemId,
            failedItem.file,
            idx + 1
          );

          if (galErr || !galleryRecord) {
            stillFailing = true;
            const errDetail = galErr || 'Gallery retry failed';
            retryErrors.push(`Gallery photo "${failedItem.fileName || 'photo'}": ${errDetail}`);
            updatedPhotos[idx].uploadStatus = 'failed';
            updatedPhotos[idx].uploadError = errDetail;
          } else {
            updatedPhotos[idx].uploadStatus = 'success';
            updatedPhotos[idx].isExisting = true;
            updatedPhotos[idx].existingType = 'gallery';
            updatedPhotos[idx].existingPath = galleryRecord.storage_path;
            updatedPhotos[idx].existingGalleryId = galleryRecord.id;
            updatedPhotos[idx].uploadedPath = galleryRecord.storage_path;
            updatedPhotos[idx].uploadedGalleryId = galleryRecord.id;
            updatedPhotos[idx].uploadError = undefined;
            if (galleryRecord.signed_url) {
              updatedPhotos[idx].previewUrl = galleryRecord.signed_url;
            }
            updatedPhotos[idx].isDisplayBroken = false;
          }
        }
      }
    }

    // Persist unique sequential ordering after retry
    const allGalleryWithRecords = updatedPhotos
      .filter((p) => !p.isCover && (p.existingGalleryId || p.uploadedGalleryId))
      .map((p, gIdx) => ({
        id: (p.existingGalleryId || p.uploadedGalleryId)!,
        sort_order: gIdx + 1,
      }));

    if (allGalleryWithRecords.length > 0) {
      await updateGalleryPhotosOrder(restaurantId, allGalleryWithRecords);
    }

    // Refresh authoritative database state after retry
    const [freshGalleryRes, authoritativeDishRes] = await Promise.all([
      fetchDishGalleryPhotos(restaurantId, savedItemId),
      fetchOwnerMenuItemById(restaurantId, savedItemId),
    ]);

    const freshGallery = freshGalleryRes.data;
    const authoritativeDish = authoritativeDishRes.data;

    if (freshGallery && freshGallery.length > 0) {
      const refreshedMap = new Map(freshGallery.map((fg) => [fg.id, fg]));
      const mergedPhotos = updatedPhotos.map((p) => {
        if (p.isCover) return p;
        const gid = p.existingGalleryId || p.uploadedGalleryId;
        const matched = gid ? refreshedMap.get(gid) : undefined;
        if (matched) {
          return {
            ...p,
            isExisting: true,
            uploadStatus: 'success' as const,
            existingGalleryId: matched.id,
            existingPath: matched.storage_path,
            previewUrl: matched.signed_url || p.previewUrl,
            displayError: matched.load_error,
            isDisplayBroken: false,
          };
        }
        return p;
      });
      setPhotos(mergedPhotos);
    } else {
      setPhotos(updatedPhotos);
    }

    setIsSaving(false);
    setSavingStep(null);

    if (stillFailing) {
      setErrorMessage(
        `Some photos still failed to upload on retry:\n• ${retryErrors.join(
          '\n• '
        )}\n\nCheck network connection or image format.`
      );
    } else {
      if (onDishSaved && (authoritativeDish || initialItem)) {
        const itemToSave = authoritativeDish || {
          ...initialItem!,
          name: name.trim(),
          description: description.trim(),
          name_ur: nameUr,
          description_ur: descriptionUr,
          price: parseFloat(price) || initialItem!.price,
          category_id: categoryId,
          poster_path: updatedPhotos.find((p) => p.isCover)?.uploadedPath || initialItem!.poster_path,
          photos: freshGallery || [],
        };
        if (freshGallery) {
          itemToSave.photos = freshGallery;
        }
        onDishSaved(itemToSave);
      }
      onClose();
    }
  };

  const failedUploadCount = photos.filter((p) => p.uploadStatus === 'failed').length;

  return (
    <div className="dish-editor fixed inset-0 z-50 bg-night-base/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fade-in">
      <div className="animate-scale-up bg-paper-card dark:bg-night-panel dark:bg-night-panel text-ink dark:text-cream w-full max-w-2xl rounded-3xl border border-paper-border dark:border-night-border shadow-2xl overflow-hidden my-4 sm:my-8 max-h-[92vh] flex flex-col transition-colors">
        {/* Modal Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-paper-border dark:border-night-border flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-lg font-bold text-ink dark:text-cream font-heading">
              {initialItem ? 'Edit Dish & Media' : 'Add New Dish'}
            </h2>
            <p className="text-xs text-ink-muted dark:text-cream-muted">
              {initialItem
                ? 'Manage dish details, photography gallery, and 3D specifications'
                : 'Configure dish details, multiple food photos, and 3D preview'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="w-8 h-8 rounded-full flex items-center justify-center text-ink-muted hover:bg-paper-subtle dark:text-cream-muted dark:hover:bg-night-subtle cursor-pointer disabled:opacity-40"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body / Scrollable Content */}
        <form onSubmit={handleSubmit} className="overflow-y-auto flex-1 p-5 sm:p-6 space-y-5">
          {/* Main Error Banner */}
          {errorMessage && (
            <div className="bg-[#C8372D]/10 border border-[#C8372D]/30 rounded-2xl p-4 flex items-start gap-3 text-xs text-[#C8372D] dark:text-rose-300">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="flex-1 space-y-2 font-medium leading-relaxed">
                <OwnerMessage message={errorMessage} fallback="Some changes could not be saved. Review the support details before retrying, or contact support." />
                {failedUploadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleRetryFailedUploads}
                    disabled={isSaving}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#C8372D] hover:bg-[#B22E25] text-white font-bold rounded-lg cursor-pointer transition-colors shadow-xs"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Retry {failedUploadCount} failed {failedUploadCount === 1 ? 'upload' : 'uploads'}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Hidden native file input for multiple image selection */}
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
            onChange={(e) => handlePhotoFilesSelect(e.target.files)}
            className="hidden"
            id="dish-photo-input"
            disabled={isSaving}
          />

          {/* SECTION 1: DISH DETAILS */}
          <div className="space-y-4">
            <div>
              <label
                htmlFor="dish-name"
                className="block text-xs font-semibold text-[#1C2526] dark:text-cream mb-1"
              >
                Dish Name *
              </label>
              <input
                id="dish-name"
                type="text"
                required
                disabled={isSaving}
                placeholder="e.g. Truffle Angus Burger"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E3E6E3] dark:border-night-border bg-[#F6F7F5] dark:bg-night-subtle text-sm text-[#1C2526] dark:text-cream placeholder-[#6B7678] dark:placeholder-cream-muted focus:outline-none focus:border-[#1C2526] dark:focus:border-brass disabled:opacity-60"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="dish-category"
                  className="block text-xs font-semibold text-[#1C2526] dark:text-cream mb-1"
                >
                  Category *
                </label>
                <select
                  id="dish-category"
                  disabled={isSaving}
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E3E6E3] dark:border-night-border bg-[#F6F7F5] dark:bg-night-subtle text-sm text-[#1C2526] dark:text-cream focus:outline-none focus:border-[#1C2526] dark:focus:border-brass cursor-pointer disabled:opacity-60"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="dish-price"
                  className="block text-xs font-semibold text-[#1C2526] dark:text-cream mb-1"
                >
                  Price ({currency}) *
                </label>
                <input
                  id="dish-price"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  disabled={isSaving}
                  placeholder="18.50"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E3E6E3] dark:border-night-border bg-[#F6F7F5] dark:bg-night-subtle text-sm text-[#1C2526] dark:text-cream placeholder-[#6B7678] dark:placeholder-cream-muted focus:outline-none focus:border-[#1C2526] dark:focus:border-brass disabled:opacity-60"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="dish-description"
                className="block text-xs font-semibold text-[#1C2526] dark:text-cream mb-1"
              >
                Description
              </label>
              <textarea
                id="dish-description"
                rows={2}
                disabled={isSaving}
                placeholder="Fresh ingredients, dietary information, preparation notes..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full p-3 rounded-xl border border-[#E3E6E3] dark:border-night-border bg-[#F6F7F5] dark:bg-night-subtle text-sm text-[#1C2526] dark:text-cream placeholder-[#6B7678] dark:placeholder-cream-muted focus:outline-none focus:border-[#1C2526] dark:focus:border-brass resize-none disabled:opacity-60"
              />
            </div>

            <label className="block space-y-1 text-xs font-semibold" htmlFor="dish-name-ur">
              <span>Urdu dish name (optional)</span>
              <input
                id="dish-name-ur"
                lang="ur"
                dir="rtl"
                maxLength={120}
                disabled={isSaving}
                value={nameUr}
                onChange={(event) => setNameUr(event.target.value)}
                className="block w-full min-h-[44px] rounded-xl border border-paper-border bg-transparent px-3 py-2 text-sm dark:border-night-border"
              />
            </label>

            <label className="block space-y-1 text-xs font-semibold" htmlFor="dish-description-ur">
              <span>Urdu dish description (optional)</span>
              <textarea
                id="dish-description-ur"
                lang="ur"
                dir="rtl"
                maxLength={1000}
                disabled={isSaving}
                value={descriptionUr}
                onChange={(event) => setDescriptionUr(event.target.value)}
                className="block w-full min-h-[44px] rounded-xl border border-paper-border bg-transparent px-3 py-2 text-sm dark:border-night-border"
              />
            </label>

            {/* Stage 3 Dish Details: Portion Size & Prep Time */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="dish-portion-size"
                  className="block text-xs font-semibold text-[#1C2526] dark:text-cream mb-1"
                >
                  Portion Size (optional)
                </label>
                <input
                  id="dish-portion-size"
                  type="text"
                  disabled={isSaving}
                  placeholder="e.g. Single 220g, Serves 2, 12 oz"
                  value={portionSize}
                  onChange={(e) => setPortionSize(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E3E6E3] dark:border-night-border bg-[#F6F7F5] dark:bg-night-subtle text-sm text-[#1C2526] dark:text-cream placeholder-[#6B7678] dark:placeholder-cream-muted focus:outline-none focus:border-[#1C2526] dark:focus:border-brass disabled:opacity-60"
                />
              </div>

              <div>
                <label
                  htmlFor="dish-prep-time"
                  className="block text-xs font-semibold text-[#1C2526] dark:text-cream mb-1"
                >
                  Estimated Prep Time (mins, optional)
                </label>
                <input
                  id="dish-prep-time"
                  type="number"
                  min="0"
                  step="1"
                  disabled={isSaving}
                  placeholder="e.g. 15"
                  value={prepTime}
                  onChange={(e) => setPrepTime(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E3E6E3] dark:border-night-border bg-[#F6F7F5] dark:bg-night-subtle text-sm text-[#1C2526] dark:text-cream placeholder-[#6B7678] dark:placeholder-cream-muted focus:outline-none focus:border-[#1C2526] dark:focus:border-brass disabled:opacity-60"
                />
              </div>
            </div>

            <DishOptionsEditor
              groups={orderOptions}
              basePrice={Number(price) || 0}
              disabled={isSaving}
              onChange={setOrderOptions}
            />

            {/* Ingredients */}
            <div>
              <label
                htmlFor="dish-ingredients"
                className="block text-xs font-semibold text-[#1C2526] dark:text-cream mb-1"
              >
                Key Ingredients (optional)
              </label>
              <textarea
                id="dish-ingredients"
                rows={2}
                disabled={isSaving}
                placeholder="e.g. Prime Angus beef, aged gruyère, black truffle aioli, baby arugula"
                value={ingredients}
                onChange={(e) => setIngredients(e.target.value)}
                className="w-full p-3 rounded-xl border border-[#E3E6E3] dark:border-night-border bg-[#F6F7F5] dark:bg-night-subtle text-sm text-[#1C2526] dark:text-cream placeholder-[#6B7678] dark:placeholder-cream-muted focus:outline-none focus:border-[#1C2526] dark:focus:border-brass resize-none disabled:opacity-60"
              />
            </div>

            {/* Archive / Restore Switch */}
            <div className="pt-1">
              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-[#E3E6E3] dark:border-night-border bg-[#F6F7F5] dark:bg-night-subtle cursor-pointer hover:bg-[#EFF1EE] dark:hover:bg-night-border transition-colors">
                <input
                  type="checkbox"
                  checked={isArchived}
                  onChange={(e) => setIsArchived(e.target.checked)}
                  disabled={isSaving}
                  className="mt-0.5 rounded text-olive-deep focus:ring-brass"
                />
                <div>
                  <span className="text-xs font-bold text-[#1C2526] dark:text-cream block">
                    Archive this dish
                  </span>
                  <span className="text-[11px] text-[#6B7678] dark:text-cream-muted leading-tight block mt-0.5">
                    Hides this dish from customer menus while preserving all photos, 3D models, and historical data.
                  </span>
                </div>
              </label>
            </div>
          </div>

          {/* SECTION 2: FOOD PHOTOGRAPHY & MULTI-IMAGE GALLERY (Phase 2B) */}
          <div className="pt-3 border-t border-[#E3E6E3] dark:border-night-border space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-xs font-bold text-[#1C2526] dark:text-cream font-heading">
                    Food Photography & Gallery
                  </h3>
                  <span className="text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded-full">
                    Cover & Gallery
                  </span>
                </div>
                <p className="text-[11px] text-[#6B7678] dark:text-cream-muted mt-0.5">
                  Select multiple photos (JPG, PNG, WebP up to 5 MB each). Choose your cover photo, reorder, or remove before saving.
                </p>
              </div>

              <button
                type="button"
                disabled={isSaving}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[38px] px-3.5 bg-paper-card dark:bg-night-panel border border-[#E3E6E3] dark:border-night-border hover:border-[#1C2526] hover:bg-[#F6F7F5] dark:hover:bg-night-border text-[#1C2526] dark:text-cream text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-colors shrink-0"
              >
                <Camera className="w-3.5 h-3.5 text-[#C8372D] dark:text-rose-300" />
                <span>+ Add Photos</span>
              </button>
            </div>

            {/* Validation errors for files */}
            {fileErrors.length > 0 && (
              <div className="bg-[#C8372D]/10 border border-[#C8372D]/30 rounded-xl p-3 space-y-1 text-xs text-[#C8372D] dark:text-rose-300">
                {fileErrors.map((err, i) => (
                  <div key={i} className="flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{err}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Photos List / Grid */}
            {photos.length > 0 ? (
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {photos.map((item, index) => (
                    <div
                      key={item.id}
                      className={`relative rounded-2xl border p-2.5 bg-[#F6F7F5] flex flex-col gap-2 transition-all ${
                        item.isCover
                          ? 'border-[#C8372D] ring-2 ring-[#C8372D]/15 bg-paper-card'
                          : 'border-[#E3E6E3]'
                      }`}
                    >
                      {/* Photo Thumbnail */}
                      <div className="relative aspect-video rounded-xl overflow-hidden bg-[#1C2526]/5 border border-[#E3E6E3] dark:border-night-border flex items-center justify-center">
                        {item.isDisplayBroken || item.displayError || !item.previewUrl ? (
                          <div className="w-full h-full flex flex-col items-center justify-center bg-[#F6F7F5] dark:bg-night-subtle text-[#6B7678] dark:text-cream-muted p-3 text-center">
                            <ImageIcon className="w-6 h-6 text-[#6B7678]/50 mb-1" />
                            <span className="text-[11px] font-semibold text-[#1C2526] dark:text-cream">
                              {item.uploadStatus === 'success' || item.isExisting
                                ? 'Image Stored in Bucket'
                                : 'Preview Unavailable'}
                            </span>
                            <span className="text-[9px] text-[#6B7678] dark:text-cream-muted line-clamp-2 px-1">
                              {item.displayError ||
                                (item.isExisting
                                  ? 'Storage object recorded (private read pending)'
                                  : 'Unable to render image')}
                            </span>
                          </div>
                        ) : (
                          <img
                            src={item.previewUrl}
                            alt={item.fileName || 'Dish photo'}
                            onError={async () => {
                              if (item.existingPath) {
                                const signed = await createItemPhotoSignedUrl(item.existingPath).catch(() => null);
                                if (signed) {
                                  setPhotos((prev) =>
                                    prev.map((p) =>
                                      p.id === item.id
                                        ? { ...p, previewUrl: signed, isDisplayBroken: false, displayError: undefined }
                                        : p
                                    )
                                  );
                                  return;
                                }
                              }
                              setPhotos((prev) =>
                                prev.map((p) =>
                                  p.id === item.id ? { ...p, isDisplayBroken: true } : p
                                )
                              );
                            }}
                            className="w-full h-full object-cover"
                          />
                        )}

                        {/* Order & Status Badges */}
                        <div className="absolute top-2 left-2 flex items-center gap-1">
                          <span className="bg-[#1C2526]/80 text-white text-[10px] font-bold px-1.5 py-0.5 rounded backdrop-blur-xs">
                            #{index + 1}
                          </span>
                          {item.isCover && (
                            <span className="bg-[#C8372D] text-white text-[10px] font-bold px-2 py-0.5 rounded flex items-center gap-1 shadow-xs">
                              <Star className="w-3 h-3 fill-white" />
                              <span>Cover Photo</span>
                            </span>
                          )}
                        </div>

                        {/* Upload Status Badge */}
                        <div className="absolute bottom-2 left-2">
                          {item.uploadStatus === 'uploading' && (
                            <span className="bg-[#1C2526]/80 text-white text-[10px] font-semibold px-2 py-0.5 rounded backdrop-blur-xs flex items-center gap-1">
                              <div className="w-2.5 h-2.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                              <span>Uploading...</span>
                            </span>
                          )}
                          {item.uploadStatus === 'failed' && (
                            <span className="bg-[#C8372D] text-white text-[10px] font-semibold px-2 py-0.5 rounded flex items-center gap-1">
                              <AlertCircle className="w-3 h-3" />
                              <span>Upload Failed</span>
                            </span>
                          )}
                          {item.uploadStatus === 'success' && !item.isExisting && (
                            <span className="bg-emerald-600 text-white text-[10px] font-semibold px-2 py-0.5 rounded flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Uploaded</span>
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Photo Actions: Cover selector, Reorder, Remove */}
                      <div className="flex items-center justify-between gap-1 pt-1 text-xs">
                        {item.isCover ? (
                          <span className="text-[11px] font-semibold text-[#C8372D] dark:text-rose-300 flex items-center gap-1">
                            <Star className="w-3 h-3 fill-[#C8372D]" />
                            <span>Main Cover</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => handleSetCoverPhoto(item.id)}
                            className="text-[11px] font-semibold text-[#6B7678] dark:text-cream-muted hover:text-[#1C2526] hover:underline cursor-pointer"
                          >
                            Set as Cover
                          </button>
                        )}

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={isSaving || index === 0}
                            onClick={() => handleMovePhoto(index, -1)}
                            className="w-7 h-7 rounded-lg bg-paper-card dark:bg-night-panel border border-[#E3E6E3] dark:border-night-border text-[#1C2526] dark:text-cream hover:bg-[#F6F7F5] dark:hover:bg-night-border disabled:opacity-30 flex items-center justify-center cursor-pointer transition-colors"
                            title="Move left/up"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            disabled={isSaving || index === photos.length - 1}
                            onClick={() => handleMovePhoto(index, 1)}
                            className="w-7 h-7 rounded-lg bg-paper-card dark:bg-night-panel border border-[#E3E6E3] dark:border-night-border text-[#1C2526] dark:text-cream hover:bg-[#F6F7F5] dark:hover:bg-night-border disabled:opacity-30 flex items-center justify-center cursor-pointer transition-colors"
                            title="Move right/down"
                          >
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => handleRemovePhoto(item.id)}
                            className="w-7 h-7 rounded-lg bg-paper-card dark:bg-night-panel border border-[#E3E6E3] dark:border-night-border text-[#6B7678] dark:text-cream-muted hover:text-[#C8372D] hover:bg-[#C8372D]/10 flex items-center justify-center cursor-pointer transition-colors"
                            title="Remove photo"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Display per-file error if failed */}
                      {item.uploadError && (
                        <p className="text-[10px] text-[#C8372D] dark:text-rose-300 font-mono leading-tight truncate">
                          {item.uploadError}
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between text-[11px] text-[#6B7678] dark:text-cream-muted px-1">
                  <span>
                    {photos.length} {photos.length === 1 ? 'photo' : 'photos'} selected • 1 cover photo, {Math.max(0, photos.length - 1)} gallery
                  </span>
                  <span>Swipeable gallery on customer dish page</span>
                </div>
              </div>
            ) : (
              /* Empty dropzone state */
              <div
                onClick={() => {
                  if (!isSaving) fileInputRef.current?.click();
                }}
                className="border-2 border-dashed border-[#E3E6E3] dark:border-night-border hover:border-[#1C2526] hover:bg-[#F6F7F5]/80 bg-[#F6F7F5] dark:bg-night-subtle rounded-2xl p-6 text-center cursor-pointer transition-all group"
              >
                <div className="w-12 h-12 rounded-2xl bg-paper-card dark:bg-night-panel border border-[#E3E6E3] dark:border-night-border text-[#C8372D] dark:text-rose-300 flex items-center justify-center mx-auto mb-2.5 group-hover:scale-105 transition-transform shadow-xs">
                  <Camera className="w-6 h-6" />
                </div>
                <p className="text-xs font-bold text-[#1C2526] dark:text-cream">
                  Click to select food photography
                </p>
                <p className="text-[11px] text-[#6B7678] dark:text-cream-muted mt-0.5">
                  Choose multiple JPG, PNG, or WebP images (up to 5 MB each)
                </p>
                <div className="mt-2.5">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-paper-card dark:bg-night-panel border border-[#E3E6E3] dark:border-night-border text-[#1C2526] dark:text-cream text-xs font-semibold rounded-lg group-hover:bg-[#1C2526] group-hover:text-white transition-colors">
                    <Upload className="w-3 h-3 text-[#C8372D] dark:text-rose-300 group-hover:text-white" />
                    <span>Select Images</span>
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* SECTION 3: 3D & AR SECTION (Stage 3A: Manual 3D Model Uploads) */}
          <div className="pt-3 border-t border-[#E3E6E3] dark:border-night-border space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <Box className="w-4 h-4 text-[#C8372D] dark:text-rose-300" />
                  <h3 className="text-xs font-bold text-[#1C2526] dark:text-cream font-heading">
                    3D & Augmented Reality Models
                  </h3>
                  {activeModel?.glb_path ? (
                    <span className="text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded-full inline-flex items-center gap-1 shadow-2xs">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      Active 3D Model
                    </span>
                  ) : (
                    <span className="text-[10px] font-semibold bg-[#F6F7F5] dark:bg-night-subtle text-[#6B7678] dark:text-cream-muted border border-[#E3E6E3] dark:border-night-border px-2 py-0.5 rounded-full">
                      No 3D Model
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[#6B7678] dark:text-cream-muted mt-0.5">
                  Upload 3D assets (.glb required, .usdz optional, up to 50 MB) for desktop 3D view and smartphone AR.
                </p>
              </div>
            </div>

            {/* If dish does not exist yet in Supabase, show prerequisite notice (Requirement 3) */}
            {!savedItemId && !initialItem?.id && (
              <div className="bg-blue-50/80 dark:bg-sky-950/40 border border-blue-200 dark:border-sky-800 rounded-2xl p-3.5 space-y-1 text-xs text-blue-900 dark:text-sky-100">
                <div className="flex items-start gap-2.5">
                  <Info className="w-4 h-4 text-blue-700 dark:text-sky-300 shrink-0 mt-0.5" />
                  <div className="leading-relaxed">
                    <span className="font-bold block text-xs">
                      Save dish first to enable 3D uploads
                    </span>
                    <p className="text-[11px] text-blue-800 dark:text-sky-200 mt-0.5">
                      Save this dish, then reopen it to upload a 3D model. You can save its details and photos first.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Currently Active Model Display Card (Requirement 10) */}
            {activeModel?.glb_path && (
              <div className="bg-paper-card dark:bg-night-panel border border-emerald-200 dark:border-emerald-800 rounded-2xl p-3.5 space-y-2.5 shadow-2xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-emerald-100 dark:bg-emerald-950/40 flex items-center justify-center text-emerald-800 dark:text-emerald-200">
                      <Box className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                    </div>
                    <div>
                      <span className="text-xs font-bold text-[#1C2526] dark:text-cream block">
                        Published 3D Asset
                      </span>
                      <span className="text-[10px] text-[#6B7678] dark:text-cream-muted">
                        {activeModel.version ? `Version ${activeModel.version} • ` : ''}
                        Status: {activeModel.review_status || 'published'}
                      </span>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded-full">
                    Live in AR
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="bg-[#F6F7F5] dark:bg-night-subtle rounded-xl p-2.5 border border-[#E3E6E3] dark:border-night-border">
                    <span className="text-[10px] text-[#6B7678] dark:text-cream-muted block font-semibold mb-0.5">
                      GLB File (Android & Web):
                    </span>
                    <span
                      className="text-[11px] font-mono text-[#1C2526] dark:text-cream truncate block"
                      title={activeModel.glb_path}
                    >
                      {activeModel.glb_path.split('/').pop()}
                    </span>
                    {activeModel.glb_path && (
                      <button
                        type="button"
                        onClick={() => void inspectModel(activeModel.glb_path)}
                        className="text-[10px] text-[#C8372D] dark:text-rose-300 hover:underline inline-flex items-center gap-1 mt-1 font-semibold"
                      >
                        <span>Inspect GLB file</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </button>
                    )}
                  </div>

                  <div className="bg-[#F6F7F5] dark:bg-night-subtle rounded-xl p-2.5 border border-[#E3E6E3] dark:border-night-border">
                    <span className="text-[10px] text-[#6B7678] dark:text-cream-muted block font-semibold mb-0.5">
                      USDZ File (iOS Quick Look):
                    </span>
                    <span
                      className="text-[11px] font-mono text-[#1C2526] dark:text-cream truncate block"
                      title={activeModel.usdz_path || 'None'}
                    >
                      {activeModel.usdz_path
                        ? activeModel.usdz_path.split('/').pop()
                        : 'Not provided (Web & Android only)'}
                    </span>
                    {activeModel.usdz_path && (
                      <button
                        type="button"
                        onClick={() => void inspectModel(activeModel.usdz_path!)}
                        className="text-[10px] text-[#C8372D] dark:text-rose-300 hover:underline inline-flex items-center gap-1 mt-1 font-semibold"
                      >
                        <span>Inspect USDZ file</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Validation & Upload Alert Messages (Requirement 9) */}
            {modelFileErrors.length > 0 && (
              <div className="bg-red-50 dark:bg-rose-950/40 border border-red-200 dark:border-rose-800 rounded-xl p-3 text-xs text-[#C8372D] dark:text-rose-300 space-y-1">
                <div className="flex items-center gap-1.5 font-bold">
                  <AlertTriangle className="w-4 h-4" />
                  <span>3D Model File Validation Error:</span>
                </div>
                <ul className="list-disc list-inside space-y-0.5 pl-1 text-[11px]">
                  {modelFileErrors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            {modelUploadError && (
              <div className="bg-red-50 dark:bg-rose-950/40 border border-red-200 dark:border-rose-800 rounded-xl p-3.5 text-xs text-[#C8372D] dark:text-rose-300 space-y-2">
                <div className="flex items-center gap-1.5 font-bold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>3D Model Publication Failed:</span>
                </div>
                <OwnerMessage message={modelUploadError} fallback="The model could not be published. Review the support details or contact support, then try again." />

                {modelDiagnostic && (
                  <details>
                    <summary className="cursor-pointer font-semibold">Model support details</summary>
                  <div className="mt-2 ml-5 p-2.5 bg-white/70 dark:bg-night-panel border border-red-200 dark:border-rose-800 rounded-lg text-[11px] space-y-1 font-mono text-neutral-800 dark:text-cream">
                    <div className="font-semibold text-red-700 dark:text-rose-300">Diagnostic Breakdown:</div>
                    <div>
                      <span className="font-bold text-neutral-700 dark:text-cream-muted">Failing Operation: </span>
                      {modelDiagnostic.operationName}
                    </div>
                    {modelDiagnostic.bucket && (
                      <div>
                        <span className="font-bold text-neutral-700 dark:text-cream-muted">Storage Bucket: </span>
                        {modelDiagnostic.bucket}
                      </div>
                    )}
                    {modelDiagnostic.storagePath && (
                      <div className="break-all">
                        <span className="font-bold text-neutral-700 dark:text-cream-muted">Storage Path: </span>
                        {modelDiagnostic.storagePath}
                      </div>
                    )}
                    <div>
                      <span className="font-bold text-neutral-700 dark:text-cream-muted">Supabase Error Code: </span>
                      {modelDiagnostic.errorCode}
                    </div>
                    <div>
                      <span className="font-bold text-neutral-700 dark:text-cream-muted">Active Session: </span>
                      {modelDiagnostic.isAuthenticated
                        ? `Authenticated (User: ${modelDiagnostic.authenticatedUserId || 'unknown'})`
                        : 'No active authenticated session'}
                    </div>
                    <div>
                      <span className="font-bold text-neutral-700 dark:text-cream-muted">Restaurant Membership Role: </span>
                      {modelDiagnostic.membershipRole
                        ? `"${modelDiagnostic.membershipRole}"`
                        : 'None / Role not found'}
                    </div>
                  </div>
                  </details>
                )}
              </div>
            )}

            {modelUploadSuccess && (
              <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl p-3 text-xs text-emerald-800 dark:text-emerald-200 space-y-1">
                <div className="flex items-center gap-1.5 font-bold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Success:</span>
                </div>
                <p className="text-[11px] leading-relaxed pl-5">{modelUploadSuccess}</p>
              </div>
            )}

            {/* Hidden native inputs for GLB and USDZ */}
            <input
              ref={glbInputRef}
              type="file"
              accept=".glb,model/gltf-binary"
              onChange={(e) => {
                const files = e.target.files;
                handleGlbSelect(files && files[0] ? files[0] : null);
              }}
              className="hidden"
              id="dish-glb-input"
            />
            <input
              ref={usdzInputRef}
              type="file"
              accept=".usdz,model/vnd.usdz+zip"
              onChange={(e) => {
                const files = e.target.files;
                handleUsdzSelect(files && files[0] ? files[0] : null);
              }}
              className="hidden"
              id="dish-usdz-input"
            />

            {/* Working file selectors for GLB and USDZ (Requirement 2, 4) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* GLB Selector */}
              <div className="bg-[#F6F7F5] dark:bg-night-subtle border border-[#E3E6E3] dark:border-night-border rounded-2xl p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#1C2526] dark:text-cream">
                    GLB File (.glb) <span className="text-[#C8372D] dark:text-rose-300">*Required</span>
                  </span>
                  <span className="text-[10px] text-[#6B7678] dark:text-cream-muted">Android & Web</span>
                </div>
                {selectedGlb ? (
                  <div className="bg-paper-card dark:bg-night-panel border border-[#E3E6E3] dark:border-night-border rounded-xl p-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#1C2526] dark:text-cream truncate">
                        {selectedGlb.name}
                      </p>
                      <p className="text-[10px] text-[#6B7678] dark:text-cream-muted">
                        {(selectedGlb.size / (1024 * 1024)).toFixed(2)} MB
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isUploadingModel || isSaving}
                      onClick={() => handleGlbSelect(null)}
                      className="text-[#6B7678] dark:text-cream-muted hover:text-[#C8372D] p-1 cursor-pointer disabled:opacity-40"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={(!savedItemId && !initialItem?.id) || isUploadingModel || isSaving}
                    onClick={() => glbInputRef.current?.click()}
                    className="w-full min-h-[40px] px-3 bg-paper-card dark:bg-night-panel border border-[#E3E6E3] dark:border-night-border hover:bg-[#F6F7F5] dark:hover:bg-night-border disabled:opacity-40 text-[#1C2526] dark:text-cream text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Box className="w-3.5 h-3.5 text-[#C8372D] dark:text-rose-300" />
                    <span>{activeModel?.glb_path ? 'Select New GLB Model' : 'Select GLB Model (Required)'}</span>
                  </button>
                )}
                <p className="text-[10px] text-[#6B7678] dark:text-cream-muted">
                  Standard binary glTF format with embedded textures (max 50 MB).
                </p>
              </div>

              {/* USDZ Selector */}
              <div className="bg-[#F6F7F5] dark:bg-night-subtle border border-[#E3E6E3] dark:border-night-border rounded-2xl p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#1C2526] dark:text-cream">USDZ File (.usdz)</span>
                  <span className="text-[10px] text-[#6B7678] dark:text-cream-muted">iOS Quick Look</span>
                </div>
                {selectedUsdz ? (
                  <div className="bg-paper-card dark:bg-night-panel border border-[#E3E6E3] dark:border-night-border rounded-xl p-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#1C2526] dark:text-cream truncate">
                        {selectedUsdz.name}
                      </p>
                      <p className="text-[10px] text-[#6B7678] dark:text-cream-muted">
                        {(selectedUsdz.size / (1024 * 1024)).toFixed(2)} MB
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isUploadingModel || isSaving}
                      onClick={() => handleUsdzSelect(null)}
                      className="text-[#6B7678] dark:text-cream-muted hover:text-[#C8372D] p-1 cursor-pointer disabled:opacity-40"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={(!savedItemId && !initialItem?.id) || isUploadingModel || isSaving}
                    onClick={() => usdzInputRef.current?.click()}
                    className="w-full min-h-[40px] px-3 bg-paper-card dark:bg-night-panel border border-[#E3E6E3] dark:border-night-border hover:bg-[#F6F7F5] dark:hover:bg-night-border disabled:opacity-40 text-[#1C2526] dark:text-cream text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Box className="w-3.5 h-3.5 text-[#C8372D] dark:text-rose-300" />
                    <span>Select USDZ (Optional)</span>
                  </button>
                )}
                <p className="text-[10px] text-[#6B7678] dark:text-cream-muted">
                  Enables native iOS Quick Look AR projection for iPhone / iPad (max 50 MB).
                </p>
              </div>
            </div>

            {/* Standalone Upload & Publish Button for 3D model (Requirements 7, 8, 9) */}
            {(savedItemId || initialItem?.id) && selectedGlb && (
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={handleUploadAndPublishModel}
                  disabled={isUploadingModel || isSaving}
                  className="w-full min-h-[44px] bg-[#1C2526] hover:bg-[#2A3638] text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-sm disabled:opacity-50"
                >
                  {isUploadingModel ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>{modelUploadStep || 'Uploading 3D model...'}</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4 text-[#C8372D] dark:text-rose-300" />
                      <span>
                        {activeModel?.glb_path
                          ? 'Upload & Replace 3D Model Now'
                          : 'Upload & Publish 3D Model Now'}
                      </span>
                    </>
                  )}
                </button>
                <p className="text-[10px] text-center text-[#6B7678] dark:text-cream-muted">
                  Publishes a new private model copy for this dish. Previous files remain stored.
                </p>
              </div>
            )}
          </div>

          {/* Modal Actions (Requirement 10: Single Save Click) */}
          <div className="pt-3 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 border-t border-[#E3E6E3] dark:border-night-border shrink-0">
            <div className="text-xs text-[#6B7678] dark:text-cream-muted">
              {isSaving ? (
                <span className="flex items-center gap-2 font-medium text-[#1C2526] dark:text-cream">
                  <div className="w-3.5 h-3.5 border-2 border-[#C8372D] border-t-transparent rounded-full animate-spin" />
                  <span>{ownerProgress(savingStep)}</span>
                </span>
              ) : failedUploadCount > 0 ? (
                <span className="text-[#C8372D] dark:text-rose-300 font-semibold">
                  {failedUploadCount} {failedUploadCount === 1 ? 'photo upload needs' : 'photo uploads need'} attention
                </span>
              ) : (
                <span>Save your dish details and selected photos together</span>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={isSaving}
                className="min-h-[44px] px-4 rounded-xl text-xs font-semibold text-[#6B7678] dark:text-cream-muted hover:bg-[#F6F7F5] dark:hover:bg-night-border cursor-pointer disabled:opacity-40"
              >
                Cancel
              </button>

              {failedUploadCount > 0 ? (
                <button
                  type="button"
                  onClick={handleRetryFailedUploads}
                  disabled={isSaving}
                  className="min-h-[44px] px-5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl flex items-center gap-2 cursor-pointer transition-colors shadow-xs disabled:opacity-50"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry Failed ({failedUploadCount})</span>
                </button>
              ) : null}

              <button
                type="submit"
                disabled={isSaving}
                className="min-h-[44px] px-6 bg-olive-deep hover:bg-olive-rich dark:bg-brass dark:hover:bg-[#B88A3B] text-paper-base dark:text-night-base font-bold text-xs rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50 shadow-xs"
              >
                {isSaving ? (
                  <>
                    <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                    <span>{ownerProgress(savingStep)}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-brass dark:text-night-base" />
                    <span>{initialItem ? 'Save Changes' : 'Create Dish'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
