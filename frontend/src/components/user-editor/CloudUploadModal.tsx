"use client";

import React, { useState } from "react";
import { 
  X, 
  Upload, 
  Cloud, 
  Download, 
  Smartphone, 
  Search,
  CheckCircle2,
  AlertCircle,
  Facebook,
  Instagram
} from "lucide-react";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogDescription 
} from "@/components/ui/dialog";

interface CloudUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpload: (dataUrl: string) => void;
}

export function CloudUploadModal({ isOpen, onClose, onUpload }: CloudUploadModalProps) {
  const [activeTab, setActiveTab] = useState<'upload' | 'google' | 'facebook' | 'instagram'>('upload');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const processFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError("Please select a valid image file.");
      return;
    }
    
    setLoading(true);
    const reader = new FileReader();
    reader.onload = (f) => {
      onUpload(f.target?.result as string);
      setLoading(false);
      onClose();
    };
    reader.onerror = () => {
      setError("Failed to read the file.");
      setLoading(false);
    };
    reader.readAsDataURL(file);
  };


  const openGooglePicker = () => {
    alert("Google Drive Integration (Frontend Design): This would initiate OAuth and open the Google Picker. In production, Cloudinary will fetch the selected file.");
  };

  const openFacebookPicker = () => {
    alert("Facebook Integration (Frontend Design): This would initiate Facebook OAuth and show your albums. Cloudinary will handle the secure ingestion.");
  };

  const openInstagramPicker = () => {
    alert("Instagram Integration (Frontend Design): This would initiate Instagram OAuth and show your recent posts.");
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[600px] p-0 overflow-hidden border-none shadow-2xl rounded-3xl">
        <DialogHeader className="sr-only">
          <DialogTitle>Upload Image</DialogTitle>
          <DialogDescription>
            Select a source to upload or import an image to your design.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col sm:flex-row h-auto sm:h-[450px]">
          {/* Sidebar - horizontal on mobile, vertical on desktop */}
          <div className="sm:w-1/3 bg-gray-50/50 border-b sm:border-b-0 sm:border-r border-gray-100 flex sm:flex-col p-2 sm:p-4 overflow-x-auto sm:overflow-visible gap-1 sm:gap-0">
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-0 sm:mb-6 px-2 hidden sm:block">Sources</h3>
            
            <button 
              onClick={() => setActiveTab('upload')}
              className={`flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-2 sm:py-3 rounded-xl text-xs sm:text-sm font-semibold transition-all mb-0 sm:mb-1 whitespace-nowrap ${activeTab === 'upload' ? 'bg-white text-blue-600 shadow-sm ring-1 ring-gray-200' : 'text-gray-500 hover:bg-white hover:text-gray-700'}`}
            >
              <Smartphone className="w-4 h-4" />
              Upload Local
            </button>

            <button 
              onClick={() => setActiveTab('google')}
              className={`flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-2 sm:py-3 rounded-xl text-xs sm:text-sm font-semibold transition-all mb-0 sm:mb-1 whitespace-nowrap ${activeTab === 'google' ? 'bg-white text-blue-600 shadow-sm ring-1 ring-gray-200' : 'text-gray-500 hover:bg-white hover:text-gray-700'}`}
            >
              <div className="w-4 h-4 flex items-center justify-center">
                <svg viewBox="0 0 24 24" className="w-4 h-4"><path fill="#4285F4" d="M21.35 11.1h-9.17v2.73h6.51c-.33 1.56-1.56 2.73-3.08 2.73-1.8 0-3.25-1.45-3.25-3.25s1.45-3.25 3.25-3.25c.81 0 1.53.29 2.1.78l2.03-2.03C18.66 5.89 16.74 5 14.58 5 10.39 5 7 8.39 7 12.58S10.39 20.16 14.58 20.16c4.07 0 6.64-2.86 6.64-6.64 0-.42-.04-.83-.11-1.24z"/><path fill="#34A853" d="M14.58 5c2.16 0 4.08.89 5.48 2.33l2.03-2.03C18.66 5.89 16.74 5 14.58 5z"/><path fill="#FBBC05" d="M7 12.58c0-1.12.24-2.18.67-3.13l-2.17-2.17C4.54 8.78 4 10.61 4 12.58s.54 3.8 1.5 5.3l2.17-2.17c-.43-.95-.67-2.01-.67-3.13z"/><path fill="#EA4335" d="M14.58 20.16c-2.31 0-4.34-1.01-5.71-2.61l-2.17 2.17C8.61 21.6 11.51 23 14.58 23c4.13 0 7.61-2.73 8.71-6.49l-2.32-.42c-.5 1.58-1.99 2.73-3.81 2.73z"/></svg>
              </div>
              Google Drive
            </button>

            <button 
              onClick={() => setActiveTab('facebook')}
              className={`flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-2 sm:py-3 rounded-xl text-xs sm:text-sm font-semibold transition-all mb-0 sm:mb-1 whitespace-nowrap ${activeTab === 'facebook' ? 'bg-white text-blue-600 shadow-sm ring-1 ring-gray-200' : 'text-gray-500 hover:bg-white hover:text-gray-700'}`}
            >
              <Facebook className="w-4 h-4 text-[#1877F2]" />
              Facebook
            </button>

            <button 
              onClick={() => setActiveTab('instagram')}
              className={`flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-2 sm:py-3 rounded-xl text-xs sm:text-sm font-semibold transition-all mb-0 sm:mb-1 whitespace-nowrap ${activeTab === 'instagram' ? 'bg-white text-blue-600 shadow-sm ring-1 ring-gray-200' : 'text-gray-500 hover:bg-white hover:text-gray-700'}`}
            >
              <Instagram className="w-4 h-4 text-[#E4405F]" />
              Instagram
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 bg-white p-4 sm:p-8 relative flex flex-col justify-center items-center min-h-[300px] sm:min-h-0">
            
            {activeTab === 'upload' && (
              <div className="w-full h-full flex flex-col justify-center items-center">
                <div className="w-20 h-20 bg-blue-50 rounded-3xl flex items-center justify-center mb-6 ring-4 ring-blue-50/50 animate-pulse">
                  <Upload className="w-8 h-8 text-blue-500" />
                </div>
                <h2 className="text-xl font-bold text-gray-800 mb-2">Upload from Device</h2>
                <p className="text-sm text-gray-400 text-center mb-8 max-w-[200px]">Drop your images here or click to browse</p>
                
                <label className="group relative cursor-pointer outline-none">
                  <input type="file" className="hidden" accept="image/*" onChange={handleFileChange} />
                  <div className="px-8 py-3 bg-blue-600 text-white rounded-2xl font-bold text-sm shadow-xl shadow-blue-200 hover:bg-blue-700 hover:shadow-blue-300 transition-all active:scale-95">
                    Browse Files
                  </div>
                </label>
              </div>
            )}

            {activeTab === 'google' && (
              <div className="w-full h-full flex flex-col justify-center items-center text-center">
                <div className="w-20 h-20 bg-green-50 rounded-3xl flex items-center justify-center mb-6">
                  <Download className="w-8 h-8 text-green-500" />
                </div>
                <h2 className="text-xl font-bold text-gray-800 mb-2">Google Drive</h2>
                <p className="text-sm text-gray-400 mb-8 max-w-[250px]">Choose photos from your Google account safely and securely.</p>
                
                <button 
                  onClick={openGooglePicker}
                  className="px-8 py-3 bg-gray-900 text-white rounded-2xl font-bold text-sm shadow-xl hover:bg-black transition-all active:scale-95"
                >
                  Connect Drive
                </button>
              </div>
            )}

            {activeTab === 'facebook' && (
              <div className="w-full h-full flex flex-col justify-center items-center text-center">
                <div className="w-20 h-20 bg-blue-50 rounded-3xl flex items-center justify-center mb-6">
                  <Facebook className="w-8 h-8 text-[#1877F2]" />
                </div>
                <h2 className="text-xl font-bold text-gray-800 mb-2">Facebook</h2>
                <p className="text-sm text-gray-400 mb-8 max-w-[250px]">Choose photos from your Facebook albums directly.</p>
                
                <button 
                  onClick={openFacebookPicker}
                  className="px-8 py-3 bg-[#1877F2] text-white rounded-2xl font-bold text-sm shadow-xl hover:bg-[#166fe5] transition-all active:scale-95"
                >
                  Connect Facebook
                </button>
              </div>
            )}

            {activeTab === 'instagram' && (
              <div className="w-full h-full flex flex-col justify-center items-center text-center">
                <div className="w-20 h-20 bg-pink-50 rounded-3xl flex items-center justify-center mb-6">
                  <Instagram className="w-8 h-8 text-[#E4405F]" />
                </div>
                <h2 className="text-xl font-bold text-gray-800 mb-2">Instagram</h2>
                <p className="text-sm text-gray-400 mb-8 max-w-[250px]">Access your Instagram library to add your latest posts.</p>
                
                <button 
                  onClick={openInstagramPicker}
                  className="px-8 py-3 bg-gradient-to-tr from-[#f9ce34] via-[#ee2a7b] to-[#6228d7] text-white rounded-2xl font-bold text-sm shadow-xl hover:opacity-90 transition-all active:scale-95"
                >
                  Connect Instagram
                </button>
              </div>
            )}


            {error && (
              <div className="absolute bottom-4 left-8 right-8 bg-red-50 text-red-600 px-4 py-3 rounded-xl text-xs flex items-center gap-3 animate-in fade-in slide-in-from-bottom-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                {error}
              </div>
            )}

            {loading && (
              <div className="absolute inset-0 bg-white/80 backdrop-blur-sm flex items-center justify-center rounded-r-3xl z-10 font-bold text-blue-600">
                Processing...
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
