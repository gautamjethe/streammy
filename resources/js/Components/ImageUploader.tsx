import React, { useState, useRef } from 'react';
import { UploadCloud, CheckCircle2, AlertCircle, X, Image as ImageIcon, Link2 } from 'lucide-react';

interface ImageUploaderProps {
    label: string;
    value: string;
    onChange: (url: string) => void;
    type?: 'avatar' | 'banner' | 'thumbnail' | 'general';
    aspectRatio?: 'square' | 'video' | 'banner' | 'auto';
    helperText?: string;
    required?: boolean;
    // Show the "Paste Image URL" toggle (set false to allow file upload only)
    allowUrl?: boolean;
}

export default function ImageUploader({
    label,
    value,
    onChange,
    type = 'general',
    aspectRatio = 'auto',
    helperText,
    required = false,
    allowUrl = true,
}: ImageUploaderProps) {
    const [uploading, setUploading] = useState(false);
    const [progress, setProgress] = useState(0);
    const [statusMessage, setStatusMessage] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [showUrlInput, setShowUrlInput] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const getCsrfToken = () => {
        return document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
    };

    const handleFileSelect = (file: File) => {
        if (!file.type.startsWith('image/')) {
            setError('Please upload a valid image file (JPEG, PNG, WEBP, GIF).');
            return;
        }

        if (file.size > 10 * 1024 * 1024) {
            setError('Image size exceeds 10MB limit.');
            return;
        }

        setError(null);
        setUploading(true);
        setProgress(0);
        setStatusMessage('Starting upload...');

        const formData = new FormData();
        formData.append('image', file);
        formData.append('type', type);

        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/upload/image', true);
        xhr.setRequestHeader('X-CSRF-TOKEN', getCsrfToken());

        xhr.upload.onprogress = (event) => {
            if (event.lengthComputable) {
                const percent = Math.round((event.loaded / event.total) * 100);
                setProgress(percent);
                if (percent < 95) {
                    setStatusMessage(`Uploading... ${percent}%`);
                } else {
                    setStatusMessage('Optimizing & processing image...');
                }
            }
        };

        xhr.onload = () => {
            setUploading(false);
            if (xhr.status >= 200 && xhr.status < 300) {
                try {
                    const response = JSON.parse(xhr.responseText);
                    if (response.success && response.url) {
                        setProgress(100);
                        setStatusMessage('Upload complete!');
                        onChange(response.url);
                        setTimeout(() => {
                            setProgress(0);
                            setStatusMessage('');
                        }, 2500);
                    } else {
                        setError(response.message || 'Image upload failed. Please try again.');
                    }
                } catch {
                    setError('Unexpected server response.');
                }
            } else {
                try {
                    const errRes = JSON.parse(xhr.responseText);
                    setError(errRes.message || `Upload error (${xhr.status}).`);
                } catch {
                    setError(`Upload failed with status ${xhr.status}.`);
                }
            }
        };

        xhr.onerror = () => {
            setUploading(false);
            setError('Network error during image upload. Check connection.');
        };

        xhr.send(formData);
    };

    const onDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            handleFileSelect(e.dataTransfer.files[0]);
        }
    };

    const aspectClasses = {
        square: 'aspect-square max-w-[140px]',
        video: 'aspect-video max-w-sm',
        banner: 'aspect-[16/5] max-w-xl',
        auto: 'h-36 max-w-md',
    }[aspectRatio];

    return (
        <div className="space-y-2">
            <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-[#ECEEF3] uppercase">
                    {label} {required && <span className="text-[#F87171]">*</span>}
                </label>
                {allowUrl && (
                    <button
                        type="button"
                        onClick={() => setShowUrlInput(!showUrlInput)}
                        className="flex items-center gap-1 text-[11px] font-semibold text-[#A78BFA] hover:underline"
                    >
                        <Link2 className="w-3 h-3" />
                        <span>{showUrlInput ? 'Switch to File Upload' : 'Paste Image URL'}</span>
                    </button>
                )}
            </div>

            {/* Direct URL input fallback */}
            {allowUrl && showUrlInput ? (
                <div className="flex gap-2">
                    <input
                        type="url"
                        value={value}
                        onChange={(e) => onChange(e.target.value)}
                        placeholder="https://images.unsplash.com/..."
                        className="flex-1 px-3.5 py-2.5 text-xs bg-[#0D0F14] border border-[#232733] rounded-xl focus:ring-2 focus:ring-[#7C3AED]"
                    />
                    {value && (
                        <button
                            type="button"
                            onClick={() => onChange('')}
                            className="px-3 py-2 text-xs bg-[#181B23] border border-[#232733] rounded-xl text-[#9AA1B2] hover:text-[#F87171]"
                        >
                            Clear
                        </button>
                    )}
                </div>
            ) : (
                <div className="space-y-3">
                    {/* Drag & Drop Zone */}
                    <div
                        onDragOver={(e) => {
                            e.preventDefault();
                            setIsDragging(true);
                        }}
                        onDragLeave={() => setIsDragging(false)}
                        onDrop={onDrop}
                        onClick={() => fileInputRef.current?.click()}
                        className={`relative cursor-pointer border-2 border-dashed rounded-2xl p-4 text-center transition ${
                            isDragging
                                ? 'border-[#7C3AED] bg-[#2A2140]/50 scale-[0.99]'
                                : 'border-[#232733] hover:border-[#7C3AED] bg-[#0D0F14] hover:bg-[#181B23]'
                        }`}
                    >
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/png,image/jpeg,image/jpg,image/webp,image/gif"
                            className="hidden"
                            onChange={(e) => {
                                if (e.target.files && e.target.files[0]) {
                                    handleFileSelect(e.target.files[0]);
                                }
                            }}
                        />

                        <div className="flex flex-col items-center justify-center py-2 space-y-2">
                            <div className="w-10 h-10 rounded-xl bg-[#2A2140] text-[#A78BFA] flex items-center justify-center shadow-sm">
                                <UploadCloud className="w-5 h-5" />
                            </div>
                            <div className="text-xs">
                                <span className="font-bold text-[#A78BFA] hover:underline">Click to upload</span> or drag and drop
                            </div>
                            <p className="text-[11px] text-[#8A91A3]">
                                PNG, JPG, WEBP, or GIF (up to 10MB)
                            </p>
                        </div>
                    </div>

                    {/* Animated Progress Bar */}
                    {uploading && (
                        <div className="bg-[#12141A] border border-[#232733] rounded-2xl p-3 shadow-sm space-y-2 animate-in fade-in">
                            <div className="flex items-center justify-between text-xs">
                                <span className="font-semibold text-[#ECEEF3] flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-[#7C3AED] animate-ping" />
                                    {statusMessage}
                                </span>
                                <span className="font-mono font-bold text-[#A78BFA]">{progress}%</span>
                            </div>
                            <div className="w-full h-2.5 bg-[#181B23] rounded-full overflow-hidden p-0.5 border border-[#232733]">
                                <div
                                    className="h-full rounded-full transition-all duration-200 ease-out"
                                    style={{
                                        width: `${progress}%`,
                                        background: 'linear-gradient(135deg, #7C3AED 0%, #9333EA 50%, #C026D3 100%)',
                                    }}
                                />
                            </div>
                        </div>
                    )}

                    {/* Upload Success message */}
                    {!uploading && statusMessage === 'Upload complete!' && (
                        <div className="flex items-center gap-2 p-2 bg-[#16A34A]/10 border border-[#16A34A]/20 rounded-xl text-xs font-bold text-[#4ADE80] animate-in fade-in">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Image uploaded successfully!</span>
                        </div>
                    )}

                    {/* Error display */}
                    {error && (
                        <div className="flex items-center gap-2 p-2.5 bg-[#EF4444]/10 border border-[#EF4444]/20 rounded-xl text-xs font-semibold text-[#F87171] animate-in fade-in">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span className="flex-1">{error}</span>
                            <button
                                type="button"
                                onClick={() => setError(null)}
                                className="text-[#F87171] hover:text-[#F87171]"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    )}
                </div>
            )}

            {/* Current Image Preview */}
            {value && (
                <div className="relative inline-block mt-2">
                    <div className={`overflow-hidden rounded-2xl border-2 border-[#232733] shadow-sm bg-[#12141A] ${aspectClasses}`}>
                        <img
                            src={value}
                            alt="Upload preview"
                            className="w-full h-full object-cover"
                            onError={(e) => {
                                (e.target as HTMLElement).style.display = 'none';
                            }}
                        />
                    </div>
                    <button
                        type="button"
                        onClick={() => onChange('')}
                        title="Remove image"
                        className="absolute -top-2 -right-2 p-1.5 rounded-full bg-[#DC2626] text-white shadow-md hover:bg-[#B91C1C] transition"
                    >
                        <X className="w-3.5 h-3.5" />
                    </button>
                </div>
            )}

            {helperText && <p className="text-[11px] text-[#9AA1B2]">{helperText}</p>}
        </div>
    );
}
